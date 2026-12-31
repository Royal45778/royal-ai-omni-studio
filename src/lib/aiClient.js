// Client-side & optional backend AI client for ROYAL AI Omni-Studio v18.0.
// - When Backend API Base URL is BLANK -> calls the selected provider's HTTPS API directly from the browser (100% GitHub Pages compatible).
// - When Backend API Base URL IS set -> routes requests through {backendUrl}/api/ai/chat and /api/ai/status.
// - Provider API keys stay strictly in RAM (never stored in localStorage, sessionStorage, or Firestore).

export const CLIENT_PROVIDERS = [
  {
    id: 'gemini',
    label: 'Google Gemini API',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    supportsCustomBaseUrl: true,
    keyPlaceholder: 'Paste your Gemini API key (AIza... — RAM-only)',
    docsUrl: 'https://aistudio.google.com/app/apikey',
  },
  {
    id: 'openai-compatible',
    label: 'OpenAI-Compatible API',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'deepseek-chat'],
    supportsCustomBaseUrl: true,
    keyPlaceholder: 'Paste your OpenAI-compatible key (sk-... — RAM-only)',
    docsUrl: 'https://platform.openai.com/api-keys',
  },
  {
    id: 'groq',
    label: 'Groq Cloud (OpenAI-Compatible)',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'mixtral-8x7b-32768'],
    supportsCustomBaseUrl: true,
    keyPlaceholder: 'Paste your Groq API key (gsk_... — RAM-only)',
    docsUrl: 'https://console.groq.com/keys',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter (OpenAI-Compatible)',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
    models: [
      'meta-llama/llama-3.3-70b-instruct:free',
      'google/gemini-2.0-flash-exp:free',
      'openai/gpt-4o-mini',
    ],
    supportsCustomBaseUrl: true,
    keyPlaceholder: 'Paste your OpenRouter key (sk-or-v1-... — RAM-only)',
    docsUrl: 'https://openrouter.ai/keys',
  },
];

export const GEMINI_IMAGE_MODELS = [
  { id: 'gemini-3.1-flash-image', label: 'Gemini 3.1 Flash Image (Recommended)' },
  { id: 'gemini-2.5-flash-image', label: 'Gemini 2.5 Flash Image (Fast)' },
  { id: 'gemini-3-pro-image', label: 'Gemini 3 Pro Image (Pro Quality)' },
];

// Auto-detects the right AI provider from the pasted key prefix so the user doesn't have to pick manually.
export function detectProviderFromKey(rawKey = '') {
  const k = String(rawKey || '').trim();
  if (!k) return null;
  if (/^AIza[0-9A-Za-z_-]{10,}/.test(k)) return 'gemini';
  if (/^gsk_[0-9A-Za-z_-]{10,}/.test(k)) return 'groq';
  if (/^sk-or-v1-[0-9A-Za-z_-]{10,}/.test(k)) return 'openrouter';
  if (/^sk-[0-9A-Za-z_-]{10,}/.test(k)) return 'openai-compatible';
  return null;
}

// Detects natural English/Hinglish image generation requests inside AI Chat.
export function extractImagePromptFromChat(rawText = '') {
  const text = String(rawText || '').trim();
  if (!text) return null;
  const patterns = [
    /^\/(?:image|img|draw|pic)\s+(.+)/i,
    /^(?:generate|create|make|draw|render|design)\s+(?:an?\s+)?(?:image|picture|photo|art|wallpaper|logo|poster|illustration)\s*(?:of|showing|for|:)?\s+(.+)/i,
    /^(?:image|photo|pic|picture|wallpaper|poster|logo)\s+(?:banao|banado|bana do|generate karo|create karo|nikalo)\s*(?:of|ka|ki|ke|:)?\s+(.+)/i,
    /^(?:ek\s+)?(?:image|photo|pic|picture|wallpaper|poster|logo)\s+(?:banao|banado|bana do)\s+(.+)/i,
  ];
  for (const rx of patterns) {
    const m = text.match(rx);
    if (m && m[1]?.trim()) return m[1].trim();
  }
  return null;
}

export function getClientProvider(id) {
  return CLIENT_PROVIDERS.find((p) => p.id === id) || CLIENT_PROVIDERS[0];
}

export function isStaticGithubPagesHost() {
  if (typeof window === 'undefined') return false;
  return /\.github\.io$/i.test(window.location.hostname || '');
}

export function resolveBackendBase(settings = {}) {
  const override = String(settings.backendUrl || '').trim().replace(/\/+$/, '');
  if (override) return override;
  const envBase = String(import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (envBase) return envBase;
  return '';
}

function validateHttpsEndpoint(rawUrl, label = 'URL') {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: `${label} is malformed.` };
  }
  const host = parsed.hostname.toLowerCase();
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  if (parsed.protocol !== 'https:' && !(isLocal && parsed.protocol === 'http:')) {
    return { valid: false, reason: `${label} must use HTTPS (http:// allowed only on localhost).` };
  }
  return { valid: true, url: parsed.toString().replace(/\/+$/, '') };
}

export function buildBackendEndpoint(base, path) {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (!base) return { valid: false, reason: 'No Backend API Base URL configured.' };
  const chk = validateHttpsEndpoint(base, 'Backend API URL');
  if (!chk.valid) return chk;
  return { valid: true, url: `${chk.url}${cleanPath}` };
}

async function parseJsonResponse(res) {
  const rawText = await res.text();
  let json = null;
  try {
    json = rawText ? JSON.parse(rawText) : null;
  } catch {
    json = null;
  }
  return { json, rawText };
}

function extractApiError(json, rawText, status) {
  const msg =
    json?.error?.message ||
    (typeof json?.error === 'string' ? json.error : '') ||
    json?.message ||
    json?.detail ||
    '';
  if (msg) return String(msg).slice(0, 450);
  if (rawText && !rawText.trim().startsWith('<')) return rawText.trim().slice(0, 300);
  return `Provider request failed (HTTP ${status}).`;
}

function classifyClientErrorCode(status, message = '') {
  const lower = String(message || '').toLowerCase();
  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api key not valid') ||
    lower.includes('api_key_invalid') ||
    lower.includes('invalid api key')
  ) {
    return 'AUTH_ERROR';
  }
  if (status === 429 || lower.includes('quota') || lower.includes('rate limit')) {
    return 'RATE_LIMITED';
  }
  if (status === 404) return 'NOT_FOUND';
  if (status >= 500) return 'PROVIDER_UNAVAILABLE';
  return 'API_ERROR';
}

function makeDirectFetchError(err, providerLabel, endpointDisplay, signal, timeoutMs) {
  if (signal?.aborted) {
    const aErr = new Error('Generation stopped by user.');
    aErr.name = 'AbortError';
    aErr.code = 'ABORTED';
    return aErr;
  }
  if (err?.name === 'AbortError') {
    const tErr = new Error(`${providerLabel} request timed out after ${Math.round(timeoutMs / 1000)}s.`);
    tErr.code = 'TIMEOUT';
    return tErr;
  }
  if (err instanceof TypeError) {
    const cErr = new Error(
      `Network or CORS block calling ${providerLabel} (${endpointDisplay}). Check your internet connection, API base URL, or browser CORS policy.`
    );
    cErr.code = 'CORS_OR_NETWORK';
    return cErr;
  }
  return err;
}

export async function sendDirectProviderChat({
  provider = 'gemini',
  apiKey = '',
  model = '',
  baseUrl = '',
  temperature = 0.7,
  maxTokens = 512,
  messages = [],
  prompt = '',
  systemInstruction = '',
  signal,
  timeoutMs = 30000,
}) {
  const meta = getClientProvider(provider);
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    const err = new Error(
      `No API key entered for ${meta.label}. Paste your key in Settings → AI Providers (RAM-only) to call ${meta.label} directly from the browser.`
    );
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  const finalModel = String(model || meta.defaultModel).trim();
  if (!finalModel) {
    const err = new Error('Please select or enter a model ID.');
    err.code = 'INVALID_MODEL';
    throw err;
  }

  const rawBase = String(baseUrl || '').trim().replace(/\/+$/, '') || meta.defaultBaseUrl;
  const baseCheck = validateHttpsEndpoint(rawBase, 'Custom API Base URL');
  if (!baseCheck.valid) {
    const err = new Error(baseCheck.reason);
    err.code = 'INVALID_BASE_URL';
    throw err;
  }

  const safeTemp = Math.min(2, Math.max(0, Number.isFinite(Number(temperature)) ? Number(temperature) : 0.7));
  const safeMaxTokens = Math.min(4096, Math.max(32, Math.round(Number(maxTokens) || 512)));

  const normalizedHistory = (Array.isArray(messages) ? messages : [])
    .filter((m) => m && String(m.content ?? m.text ?? '').trim())
    .map((m) => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: String(m.content ?? m.text ?? '').trim(),
    }));

  const cleanPrompt = String(prompt || '').trim();
  if (cleanPrompt) {
    const last = normalizedHistory[normalizedHistory.length - 1];
    if (!last || last.role !== 'user' || last.content !== cleanPrompt) {
      normalizedHistory.push({ role: 'user', content: cleanPrompt });
    }
  }
  if (!normalizedHistory.length) {
    const err = new Error('Please enter a non-empty prompt.');
    err.code = 'EMPTY_PROMPT';
    throw err;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  const t0 = Date.now();
  const endpointDisplay =
    meta.id === 'gemini'
      ? `${baseCheck.url}/models/${encodeURIComponent(finalModel)}:generateContent`
      : baseCheck.url.endsWith('/chat/completions')
        ? baseCheck.url
        : `${baseCheck.url}/chat/completions`;

  try {
    let res;
    if (meta.id === 'gemini') {
      const url = `${endpointDisplay}?key=${encodeURIComponent(cleanKey)}`;
      const payload = {
        contents: normalizedHistory.map((m) => ({
          role: m.role === 'user' ? 'user' : 'model',
          parts: [{ text: m.content }],
        })),
        generationConfig: {
          temperature: safeTemp,
          maxOutputTokens: safeMaxTokens,
        },
        ...(systemInstruction
          ? { systemInstruction: { parts: [{ text: String(systemInstruction).slice(0, 1200) }] } }
          : {}),
      };
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } else {
      const formattedMsgs = [];
      if (systemInstruction) {
        formattedMsgs.push({ role: 'system', content: String(systemInstruction).slice(0, 1200) });
      }
      for (const m of normalizedHistory) formattedMsgs.push(m);

      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cleanKey}`,
      };
      res = await fetch(endpointDisplay, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: finalModel,
          messages: formattedMsgs,
          temperature: safeTemp,
          max_tokens: safeMaxTokens,
        }),
        signal: controller.signal,
      });
    }

    const { json, rawText } = await parseJsonResponse(res);
    if (!res.ok) {
      const apiMsg = extractApiError(json, rawText, res.status);
      const err = new Error(`${apiMsg} (HTTP ${res.status})`);
      err.code = classifyClientErrorCode(res.status, apiMsg);
      err.httpStatus = res.status;
      err.provider = meta.id;
      throw err;
    }

    let text = '';
    if (meta.id === 'gemini') {
      const parts = json?.candidates?.[0]?.content?.parts;
      if (Array.isArray(parts)) {
        text = parts.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('').trim();
      }
      if (!text) {
        const reason =
          json?.promptFeedback?.blockReason ||
          json?.candidates?.[0]?.finishReason ||
          'Empty response';
        const err = new Error(`Gemini returned no text (${reason}).`);
        err.code = 'EMPTY_RESPONSE';
        throw err;
      }
    } else {
      const content = json?.choices?.[0]?.message?.content;
      text = Array.isArray(content)
        ? content.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('').trim()
        : String(content || '').trim();
      if (!text) {
        const err = new Error(`${meta.label} returned an empty response.`);
        err.code = 'EMPTY_RESPONSE';
        throw err;
      }
    }

    return {
      ok: true,
      status: 'ONLINE AI',
      mode: 'direct',
      provider: meta.id,
      model: finalModel,
      text,
      usage: json?.usageMetadata || json?.usage || null,
      latencyMs: Date.now() - t0,
      timestamp: new Date().toISOString(),
    };
  } catch (err) {
    throw makeDirectFetchError(err, meta.label, endpointDisplay, signal, timeoutMs);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export async function checkBackendStatus({ backendUrl = '', accessToken = '', signal } = {}) {
  const target = buildBackendEndpoint(backendUrl, '/api/ai/status');
  if (!target.valid) {
    const err = new Error(target.reason);
    err.code = 'NO_BACKEND_URL';
    throw err;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  try {
    const headers = {};
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    const res = await fetch(target.url, { method: 'GET', headers, signal: controller.signal });
    const { json } = await parseJsonResponse(res);
    if (!res.ok || !json?.ok) {
      const msg =
        json?.error?.message ||
        (res.status === 404
          ? 'Backend endpoint /api/ai/status not found (HTTP 404).'
          : `Backend status check failed (HTTP ${res.status}).`);
      const err = new Error(msg);
      err.code = json?.error?.code || 'STATUS_ERROR';
      err.httpStatus = res.status;
      throw err;
    }
    return json;
  } catch (err) {
    if (err?.name === 'AbortError' && !signal?.aborted) {
      const tErr = new Error('Backend status check timed out (10s).');
      tErr.code = 'TIMEOUT';
      throw tErr;
    }
    if (err instanceof TypeError) {
      const nErr = new Error(
        `Cannot reach backend (${target.url}). Check that the server is running and CORS allows ${window.location.origin}.`
      );
      nErr.code = 'NETWORK_ERROR';
      throw nErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export async function sendChatViaBackend({
  backendUrl = '',
  apiKey = '',
  accessToken = '',
  provider,
  model,
  baseUrl,
  temperature,
  maxTokens,
  messages = [],
  prompt = '',
  systemInstruction = '',
  signal,
  timeoutMs = 30000,
}) {
  const target = buildBackendEndpoint(backendUrl, '/api/ai/chat');
  if (!target.valid) {
    const err = new Error(target.reason);
    err.code = 'NO_BACKEND_URL';
    throw err;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  const headers = { 'Content-Type': 'application/json' };
  if (apiKey && apiKey.trim()) headers['X-AI-API-Key'] = apiKey.trim();
  if (accessToken && accessToken.trim()) headers.Authorization = `Bearer ${accessToken.trim()}`;

  try {
    const res = await fetch(target.url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        provider,
        model,
        baseUrl: baseUrl || undefined,
        temperature,
        maxTokens,
        systemInstruction,
        messages,
        prompt,
      }),
      signal: controller.signal,
    });
    const { json, rawText } = await parseJsonResponse(res);
    if (!res.ok || !json?.ok) {
      const msg = extractApiError(json, rawText, res.status);
      const err = new Error(msg);
      err.code = json?.error?.code || classifyClientErrorCode(res.status, msg);
      err.httpStatus = res.status;
      err.provider = json?.error?.provider || provider;
      throw err;
    }
    return { ...json, mode: 'proxy' };
  } catch (err) {
    throw makeDirectFetchError(err, 'AI Backend Proxy', target.url, signal, timeoutMs);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

// Unified entry point:
// - Empty Backend API Base URL -> 100% direct client-side fetch() to the selected provider.
// - Non-empty Backend API Base URL -> routes through {backendUrl}/api/ai/chat proxy.
export async function sendAiChatRequest(options = {}) {
  const cleanBackend = String(options.backendUrl || '').trim().replace(/\/+$/, '');
  if (cleanBackend) {
    return sendChatViaBackend({ ...options, backendUrl: cleanBackend });
  }
  return sendDirectProviderChat(options);
}

function parseDataUrlParts(dataUrl = '') {
  const m = String(dataUrl || '').match(/^data:(image\/(?:png|jpeg|webp|gif));base64,(.+)$/i);
  if (!m) return null;
  return { mimeType: m[1], data: m[2] };
}

// Direct Gemini image generation & editing with automatic model fallback on 404/retired model IDs.
// Works 100% client-side from GitHub Pages when backendUrl is blank.
export async function generateGeminiImage({
  apiKey = '',
  backendUrl = '',
  baseUrl = '',
  prompt = '',
  model = 'gemini-3.1-flash-image',
  aspectRatio = '1:1',
  referenceImageDataUrl = '',
  signal,
  timeoutMs = 45000,
} = {}) {
  const cleanPrompt = String(prompt || '').trim();
  if (!cleanPrompt) {
    const err = new Error('Please enter an image prompt.');
    err.code = 'EMPTY_PROMPT';
    throw err;
  }

  const cleanBackend = String(backendUrl || '').trim().replace(/\/+$/, '');
  const cleanKey = String(apiKey || '').trim();
  if (!cleanBackend && !cleanKey) {
    const err = new Error(
      'Paste your Gemini API key (AIza...) in Settings → AI Providers or the Quick Key bar to generate images directly in your browser.'
    );
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  const allowedAspect = ['1:1', '3:2', '2:3', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];
  const safeAspect = allowedAspect.includes(aspectRatio) ? aspectRatio : '1:1';

  const parts = [{ text: cleanPrompt }];
  const ref = parseDataUrlParts(referenceImageDataUrl);
  if (ref) {
    parts.push({ inlineData: { mimeType: ref.mimeType, data: ref.data } });
  }

  const candidates = Array.from(
    new Set([model, ...GEMINI_IMAGE_MODELS.map((m) => m.id)].filter(Boolean))
  );

  const rootBase =
    String(baseUrl || '').trim().replace(/\/+$/, '') ||
    'https://generativelanguage.googleapis.com/v1beta';

  if (!cleanBackend) {
    const chk = validateHttpsEndpoint(rootBase, 'Custom API Base URL');
    if (!chk.valid) {
      const err = new Error(chk.reason);
      err.code = 'INVALID_BASE_URL';
      throw err;
    }
  }

  let lastErr = null;
  for (const modelId of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const onAbort = () => controller.abort();
    signal?.addEventListener('abort', onAbort);
    const t0 = Date.now();

    const payload = {
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseModalities: ['TEXT', 'IMAGE'],
        imageConfig: { aspectRatio: safeAspect },
      },
    };

    const target = cleanBackend
      ? buildBackendEndpoint(cleanBackend, '/api/ai')
      : {
          valid: true,
          url: `${rootBase}/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(cleanKey)}`,
        };
    if (!target.valid) {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      const err = new Error(target.reason);
      err.code = 'INVALID_BASE_URL';
      throw err;
    }

    const endpointDisplay = cleanBackend
      ? `${cleanBackend}/api/ai`
      : `${rootBase}/models/${encodeURIComponent(modelId)}:generateContent`;

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (cleanBackend) {
        payload.mode = 'image';
        payload.model = modelId;
        if (cleanKey) headers['X-AI-API-Key'] = cleanKey;
      }

      const res = await fetch(target.url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const { json, rawText } = await parseJsonResponse(res);
      if (!res.ok) {
        const apiMsg = extractApiError(json, rawText, res.status);
        const code = classifyClientErrorCode(res.status, apiMsg);
        const err = new Error(`${apiMsg} (HTTP ${res.status})`);
        err.code = code;
        err.httpStatus = res.status;
        err.model = modelId;
        // Auto-fallback to next active Gemini image model only if this model ID wasn't found / unsupported
        const lower = apiMsg.toLowerCase();
        if (res.status === 404 || lower.includes('not found') || lower.includes('is not supported')) {
          lastErr = err;
          continue;
        }
        throw err;
      }

      const outParts = json?.candidates?.[0]?.content?.parts || [];
      const imgPart = outParts.find((p) => p?.inlineData?.data);
      const caption = outParts
        .map((p) => (typeof p?.text === 'string' ? p.text : ''))
        .join(' ')
        .trim();

      if (!imgPart?.inlineData?.data) {
        const reason =
          json?.promptFeedback?.blockReason ||
          json?.candidates?.[0]?.finishReason ||
          'No image data returned';
        const err = new Error(`Gemini did not return an image (${reason}).`);
        err.code = 'EMPTY_IMAGE';
        throw err;
      }

      const mimeType = imgPart.inlineData.mimeType || 'image/png';
      return {
        ok: true,
        status: 'ONLINE AI',
        mode: cleanBackend ? 'proxy' : 'direct',
        provider: 'gemini',
        model: modelId,
        dataUrl: `data:${mimeType};base64,${imgPart.inlineData.data}`,
        mimeType,
        caption,
        latencyMs: Date.now() - t0,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      if (signal?.aborted) throw makeDirectFetchError(err, 'Gemini Image API', endpointDisplay, signal, timeoutMs);
      if (err?.code === 'AUTH_ERROR' || err?.code === 'RATE_LIMITED' || err?.code === 'EMPTY_IMAGE') {
        throw err;
      }
      lastErr = makeDirectFetchError(err, 'Gemini Image API', endpointDisplay, signal, timeoutMs);
      // Do not loop across models on network/CORS/timeout failure
      if (lastErr.code === 'CORS_OR_NETWORK' || lastErr.code === 'TIMEOUT') throw lastErr;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
  }

  throw lastErr || new Error('All Gemini image models failed.');
}

