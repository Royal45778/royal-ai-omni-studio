// Client helper for communicating strictly with the Node.js AI backend (/api/ai/status & /api/ai/chat).
// Provider API keys are NEVER stored in localStorage or Firestore; optional test keys live in RAM only.

export const CLIENT_PROVIDERS = [
  {
    id: 'gemini',
    label: 'Google Gemini API',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    supportsCustomBaseUrl: true,
    keyPlaceholder: 'AIza... (optional if set on server .env)',
    docsUrl: 'https://aistudio.google.com/app/apikey',
  },
  {
    id: 'openai-compatible',
    label: 'OpenAI-Compatible API',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'deepseek-chat'],
    supportsCustomBaseUrl: true,
    keyPlaceholder: 'sk-... (optional if set on server .env)',
    docsUrl: 'https://platform.openai.com/api-keys',
  },
  {
    id: 'groq',
    label: 'Groq Cloud (OpenAI-Compatible)',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'mixtral-8x7b-32768'],
    supportsCustomBaseUrl: true,
    keyPlaceholder: 'gsk_... (optional if set on server .env)',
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
    keyPlaceholder: 'sk-or-v1-... (optional if set on server .env)',
    docsUrl: 'https://openrouter.ai/keys',
  },
];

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

export function buildBackendEndpoint(base, path) {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (!base) {
    if (isStaticGithubPagesHost()) {
      return {
        valid: false,
        reason:
          'No backend URL configured. GitHub Pages is static hosting and cannot run Node.js /api/ai/chat. Deploy the Node.js backend separately and set its HTTPS URL in ROYAL AI Provider Center (or VITE_API_BASE_URL).',
      };
    }
    return { valid: true, url: cleanPath };
  }
  let parsed;
  try {
    parsed = new URL(base);
  } catch {
    return { valid: false, reason: 'Backend API URL is malformed (expected https://your-backend.example).' };
  }
  const host = parsed.hostname.toLowerCase();
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  if (parsed.protocol !== 'https:' && !(isLocal && parsed.protocol === 'http:')) {
    return { valid: false, reason: 'Backend API URL must use HTTPS (http:// allowed only on localhost).' };
  }
  return { valid: true, url: `${parsed.toString().replace(/\/+$/, '')}${cleanPath}` };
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
          ? 'Backend endpoint /api/ai/status not found (HTTP 404). Make sure the Node.js backend is running.'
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
      const msg =
        json?.error?.message ||
        (res.status === 404
          ? 'Backend endpoint /api/ai/chat not found (HTTP 404). GitHub Pages cannot run the Node.js backend.'
          : rawText && !rawText.trim().startsWith('<')
            ? rawText.slice(0, 240)
            : `Provider request failed (HTTP ${res.status}).`);
      const err = new Error(msg);
      err.code = json?.error?.code || 'API_ERROR';
      err.httpStatus = res.status;
      err.provider = json?.error?.provider || provider;
      throw err;
    }
    return json;
  } catch (err) {
    if (signal?.aborted) {
      const aErr = new Error('Generation stopped by user.');
      aErr.name = 'AbortError';
      aErr.code = 'ABORTED';
      throw aErr;
    }
    if (err?.name === 'AbortError') {
      const tErr = new Error(`Backend AI request timed out after ${Math.round(timeoutMs / 1000)}s.`);
      tErr.code = 'TIMEOUT';
      throw tErr;
    }
    if (err instanceof TypeError) {
      const nErr = new Error(
        `Unable to connect to AI backend (${target.url}). Verify server status and CORS settings.`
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
