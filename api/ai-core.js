// Shared server-side AI backend logic for standalone Node server, Vite dev middleware, and serverless functions.
// API keys remain strictly server-side (or RAM-only per request header when testing) and are never logged or echoed.

import {
  PROVIDER_CATALOG,
  getProviderMeta,
  invokeProviderAdapter,
  validateProviderBaseUrl,
} from './ai-providers.js';

const rateBuckets = new Map();
const MAX_MESSAGE_CHARS = 4000;
const MAX_HISTORY_ITEMS = 24;

function pruneRateBuckets(now) {
  if (rateBuckets.size < 500) return;
  for (const [k, entry] of rateBuckets.entries()) {
    if (now - entry.windowStart > 120_000) rateBuckets.delete(k);
  }
}

export function checkRateLimit(clientIp = 'unknown', limitPerMin = 30) {
  const limit = Math.max(5, Number(limitPerMin) || 30);
  const now = Date.now();
  pruneRateBuckets(now);
  const key = String(clientIp || 'unknown').slice(0, 80);
  const existing = rateBuckets.get(key);
  if (!existing || now - existing.windowStart >= 60_000) {
    rateBuckets.set(key, { windowStart: now, count: 1 });
    return { allowed: true, remaining: limit - 1 };
  }
  if (existing.count >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((60_000 - (now - existing.windowStart)) / 1000));
    return { allowed: false, remaining: 0, retryAfterSec };
  }
  existing.count += 1;
  return { allowed: true, remaining: limit - existing.count };
}

function getHeader(headers, name) {
  if (!headers) return '';
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) {
      return Array.isArray(v) ? String(v[0] || '').trim() : String(v || '').trim();
    }
  }
  return '';
}

function resolveEnvDefaults(env = process.env) {
  const explicit = String(env.AI_PROVIDER || '').trim().toLowerCase();
  const hasGenericKey = Boolean(String(env.AI_API_KEY || '').trim());
  const hasGeminiKey = Boolean(String(env.GEMINI_API_KEY || '').trim());

  let providerId = explicit || (hasGenericKey ? 'openai-compatible' : hasGeminiKey ? 'gemini' : 'gemini');
  if (!getProviderMeta(providerId)) providerId = 'gemini';

  const meta = getProviderMeta(providerId);
  const model =
    String(env.AI_MODEL || '').trim() ||
    (providerId === 'gemini' ? String(env.GEMINI_TEXT_MODEL || '').trim() : '') ||
    meta.defaultModel;
  const baseUrl = String(env.AI_BASE_URL || '').trim();
  const keyConfigured = hasGenericKey || (providerId === 'gemini' && hasGeminiKey);

  return { providerId, model, baseUrl, keyConfigured, hasGenericKey, hasGeminiKey };
}

function resolveApiKey(providerId, env, headers) {
  // Optional per-request RAM-only key (for testing/BYOK without storing in browser storage or DB)
  const reqKey = getHeader(headers, 'x-ai-api-key');
  if (reqKey) return { key: reqKey.slice(0, 300), source: 'request-header' };

  const generic = String(env.AI_API_KEY || '').trim();
  const gemini = String(env.GEMINI_API_KEY || '').trim();
  if (providerId === 'gemini') {
    if (gemini) return { key: gemini, source: 'server-env' };
    if (generic && (!env.AI_PROVIDER || env.AI_PROVIDER === 'gemini')) {
      return { key: generic, source: 'server-env' };
    }
  } else if (generic) {
    return { key: generic, source: 'server-env' };
  }
  return { key: '', source: 'none' };
}

function checkBackendAuth(env, headers) {
  const required = String(env.BACKEND_ACCESS_TOKEN || '').trim();
  if (!required) return true;
  const auth = getHeader(headers, 'authorization');
  return auth === `Bearer ${required}`;
}

function errorResponse(status, code, message, provider = '', retryable = false) {
  return {
    status,
    data: {
      ok: false,
      status: 'CONNECTION ERROR',
      error: {
        code,
        message: String(message || 'Request failed.'),
        provider: provider || undefined,
        retryable: Boolean(retryable),
      },
      timestamp: new Date().toISOString(),
    },
  };
}

function normalizeMessages(body = {}) {
  const out = [];
  if (Array.isArray(body.messages)) {
    for (const m of body.messages.slice(-MAX_HISTORY_ITEMS)) {
      if (!m || typeof m !== 'object') continue;
      const role = m.role === 'user' ? 'user' : m.role === 'assistant' || m.role === 'model' ? 'assistant' : null;
      const content = String(m.content ?? m.text ?? '').trim().slice(0, MAX_MESSAGE_CHARS);
      if (role && content) out.push({ role, content });
    }
  } else if (Array.isArray(body.contents)) {
    for (const c of body.contents.slice(-MAX_HISTORY_ITEMS)) {
      const role = c?.role === 'user' ? 'user' : 'assistant';
      const content = (c?.parts || [])
        .map((p) => (typeof p?.text === 'string' ? p.text : ''))
        .join('')
        .trim()
        .slice(0, MAX_MESSAGE_CHARS);
      if (content) out.push({ role, content });
    }
  }
  const prompt = String(body.prompt || '').trim().slice(0, MAX_MESSAGE_CHARS);
  if (prompt) {
    const last = out[out.length - 1];
    if (!last || last.role !== 'user' || last.content !== prompt) {
      out.push({ role: 'user', content: prompt });
    }
  }
  return out;
}

function sanitizeModel(raw, fallback) {
  const s = String(raw || '').trim();
  if (!s) return fallback;
  if (!/^[a-zA-Z0-9._:/-]+$/.test(s) || s.length > 120) return null;
  return s;
}

export function handleStatusRequest(env = process.env, headers = {}) {
  const defaults = resolveEnvDefaults(env);
  const authRequired = Boolean(String(env.BACKEND_ACCESS_TOKEN || '').trim());
  const authorized = checkBackendAuth(env, headers);
  const hasReqKey = Boolean(getHeader(headers, 'x-ai-api-key'));

  return {
    status: 200,
    data: {
      ok: true,
      service: 'ROYAL AI Omni-Studio Backend',
      version: '18.0.0',
      configured: Boolean(defaults.keyConfigured || hasReqKey),
      status: defaults.keyConfigured ? 'configured' : 'unconfigured',
      provider: defaults.providerId,
      model: defaults.model,
      customBaseUrlSet: Boolean(defaults.baseUrl),
      authRequired,
      authorized,
      providers: PROVIDER_CATALOG.map((p) => ({
        id: p.id,
        label: p.label,
        defaultModel: p.defaultModel,
        models: p.models,
        defaultBaseUrl: p.defaultBaseUrl,
        supportsCustomBaseUrl: p.supportsCustomBaseUrl,
      })),
      timestamp: new Date().toISOString(),
    },
  };
}

export async function handleChatRequest(body = {}, env = process.env, headers = {}, clientIp = 'unknown') {
  if (!checkBackendAuth(env, headers)) {
    return errorResponse(401, 'BACKEND_UNAUTHORIZED', 'Missing or invalid backend access token.');
  }

  const rl = checkRateLimit(clientIp, env.AI_RATE_LIMIT_PER_MIN);
  if (!rl.allowed) {
    return errorResponse(
      429,
      'RATE_LIMITED',
      `Too many requests. Please wait ${rl.retryAfterSec}s before retrying.`,
      '',
      true
    );
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return errorResponse(400, 'INVALID_BODY', 'Request body must be a JSON object.');
  }

  const defaults = resolveEnvDefaults(env);
  const providerId = String(body.provider || defaults.providerId).trim().toLowerCase();
  const meta = getProviderMeta(providerId);
  if (!meta) {
    return errorResponse(400, 'UNSUPPORTED_PROVIDER', `Provider "${providerId}" is not supported.`);
  }

  const { key: apiKey, source: keySource } = resolveApiKey(providerId, env, headers);
  if (!apiKey) {
    return errorResponse(
      503,
      'MISSING_API_KEY',
      `No API key configured for ${meta.label}. Set AI_API_KEY (or GEMINI_API_KEY) on the Node.js backend, or pass a RAM-only test key in ROYAL AI Provider Center.`,
      providerId,
      false
    );
  }

  const model = sanitizeModel(body.model, providerId === defaults.providerId ? defaults.model : meta.defaultModel);
  if (!model) {
    return errorResponse(400, 'INVALID_MODEL', 'Model name contains invalid characters.', providerId);
  }

  const allowLocalUpstream = process.env.NODE_ENV !== 'production' && env.ALLOW_LOCAL_AI_UPSTREAM === '1';
  const rawBaseUrl = String(body.baseUrl || (providerId === defaults.providerId ? defaults.baseUrl : '')).trim();
  const baseCheck = validateProviderBaseUrl(rawBaseUrl, allowLocalUpstream);
  if (!baseCheck.valid) {
    return errorResponse(400, 'INVALID_BASE_URL', baseCheck.reason, providerId);
  }

  const messages = normalizeMessages(body);
  if (!messages.length) {
    return errorResponse(400, 'EMPTY_PROMPT', 'Please provide a non-empty prompt or messages array.', providerId);
  }

  const tempRaw = Number(body.temperature);
  const temperature = Number.isFinite(tempRaw) ? Math.min(2, Math.max(0, tempRaw)) : 0.7;
  const maxTokRaw = Number(body.maxTokens);
  const maxTokens = Number.isFinite(maxTokRaw) ? Math.min(4096, Math.max(32, Math.round(maxTokRaw))) : 512;
  const systemInstruction = String(body.systemInstruction || '').trim().slice(0, 1200);
  const timeoutMs = Math.min(60_000, Math.max(4000, Number(env.AI_TIMEOUT_MS) || 25_000));

  const t0 = Date.now();
  try {
    const result = await invokeProviderAdapter({
      providerId,
      apiKey,
      model,
      baseUrl: baseCheck.url || meta.defaultBaseUrl,
      messages,
      systemInstruction,
      temperature,
      maxTokens,
      timeoutMs,
    });
    const latencyMs = Date.now() - t0;

    if (!result.ok) {
      return errorResponse(
        result.status || 502,
        result.error?.code || 'PROVIDER_ERROR',
        result.error?.message || 'Upstream AI provider failed.',
        providerId,
        result.error?.retryable
      );
    }

    return {
      status: 200,
      data: {
        ok: true,
        status: 'ONLINE AI',
        provider: providerId,
        model,
        keySource,
        text: result.text,
        usage: result.usage || null,
        latencyMs,
        timestamp: new Date().toISOString(),
      },
    };
  } catch (err) {
    const isTimeout = err?.name === 'AbortError';
    return errorResponse(
      isTimeout ? 504 : 502,
      isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
      isTimeout
        ? `Request to ${meta.label} timed out after ${Math.round(timeoutMs / 1000)}s.`
        : `Failed to reach ${meta.label}: ${err?.message || 'Network error'}`,
      providerId,
      true
    );
  }
}

// Legacy / Image Studio endpoint (POST /api/ai)
export async function handleAiProxyRequest(body = {}, env = process.env, headers = {}, clientIp = 'unknown') {
  if (!checkBackendAuth(env, headers)) {
    return errorResponse(401, 'BACKEND_UNAUTHORIZED', 'Missing or invalid backend access token.');
  }
  const rl = checkRateLimit(clientIp, env.AI_RATE_LIMIT_PER_MIN);
  if (!rl.allowed) {
    return errorResponse(429, 'RATE_LIMITED', `Rate limit exceeded. Retry in ${rl.retryAfterSec}s.`, '', true);
  }

  const wantsImage = Boolean(
    body?.generationConfig?.responseModalities?.includes?.('IMAGE') || body?.mode === 'image'
  );

  // For standard text calls hitting legacy /api/ai, route through the modular chat handler
  if (!wantsImage) {
    const chatRes = await handleChatRequest(body, env, headers, clientIp);
    if (!chatRes.data?.ok) return chatRes;
    return {
      status: 200,
      data: {
        ...chatRes.data,
        candidates: [{ content: { parts: [{ text: chatRes.data.text }] } }],
      },
    };
  }

  const { key: apiKey } = resolveApiKey('gemini', env, headers);
  if (!apiKey) {
    return errorResponse(
      503,
      'MISSING_API_KEY',
      'GEMINI_API_KEY is not configured on the backend server for image generation.',
      'gemini'
    );
  }
  const model = sanitizeModel(body?.model, env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image');
  if (!model) return errorResponse(400, 'INVALID_MODEL', 'Invalid image model name.', 'gemini');

  const timeoutMs = Math.min(60_000, Math.max(5000, Number(env.AI_TIMEOUT_MS) || 30_000));
  try {
    const res = await invokeProviderAdapter({
      providerId: 'gemini',
      apiKey,
      model,
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      rawBody: body,
      timeoutMs,
    });
    if (!res.ok) {
      return errorResponse(
        res.status || 502,
        res.error?.code || 'PROVIDER_ERROR',
        res.error?.message || 'Image generation failed.',
        'gemini',
        res.error?.retryable
      );
    }
    return { status: 200, data: res.raw };
  } catch (err) {
    return errorResponse(
      err?.name === 'AbortError' ? 504 : 502,
      err?.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK_ERROR',
      err?.message || 'Image request failed.',
      'gemini',
      true
    );
  }
}
