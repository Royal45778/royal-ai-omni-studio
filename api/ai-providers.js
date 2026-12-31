// Modular server-side AI provider adapters.
// Only real, implemented providers are registered here.

export const PROVIDER_CATALOG = [
  {
    id: 'gemini',
    label: 'Google Gemini API',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    imageModels: ['gemini-2.5-flash-image', 'gemini-2.0-flash-exp-image-generation'],
    supportsCustomBaseUrl: true,
    apiKeyEnv: 'GEMINI_API_KEY',
  },
  {
    id: 'openai-compatible',
    label: 'OpenAI-Compatible API',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'deepseek-chat'],
    imageModels: [],
    supportsCustomBaseUrl: true,
    apiKeyEnv: 'AI_API_KEY',
  },
  {
    id: 'groq',
    label: 'Groq Cloud (OpenAI-Compatible)',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'mixtral-8x7b-32768'],
    imageModels: [],
    supportsCustomBaseUrl: true,
    apiKeyEnv: 'AI_API_KEY',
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
    imageModels: [],
    supportsCustomBaseUrl: true,
    apiKeyEnv: 'AI_API_KEY',
  },
];

export function getProviderMeta(id) {
  return PROVIDER_CATALOG.find((p) => p.id === id) || null;
}

export function validateProviderBaseUrl(rawUrl, allowLocal = false) {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return { valid: true, url: '' };
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'Invalid AI_BASE_URL format.' };
  }
  const host = parsed.hostname.toLowerCase();
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  if (parsed.protocol !== 'https:' && !(allowLocal && isLocal && parsed.protocol === 'http:')) {
    return { valid: false, reason: 'Custom base URL must use HTTPS.' };
  }
  const blocked = [
    /^169\.254\./,
    /^10\./,
    /^192\.168\./,
    /^172\.(1[6-9]|2\d|3[0-1])\./,
    /^0\./,
  ];
  if (!isLocal && blocked.some((rx) => rx.test(host))) {
    return { valid: false, reason: 'Private/metadata host blocked (SSRF protection).' };
  }
  if (isLocal && !allowLocal) {
    return { valid: false, reason: 'Localhost upstream URL is disabled in production.' };
  }
  return { valid: true, url: parsed.toString().replace(/\/+$/, '') };
}

function classifyHttpError(status, providerId, message) {
  if (status === 401 || status === 403) {
    return {
      code: 'AUTH_ERROR',
      message: message || `Authentication failed for ${providerId}. Verify your API key.`,
      retryable: false,
    };
  }
  if (status === 404) {
    return {
      code: 'MODEL_OR_ENDPOINT_NOT_FOUND',
      message: message || `Model or endpoint not found on ${providerId}.`,
      retryable: false,
    };
  }
  if (status === 429) {
    return {
      code: 'RATE_LIMITED',
      message: message || `${providerId} rate limit exceeded. Please wait and retry.`,
      retryable: true,
    };
  }
  if (status >= 500) {
    return {
      code: 'PROVIDER_UNAVAILABLE',
      message: message || `${providerId} service is temporarily unavailable (HTTP ${status}).`,
      retryable: true,
    };
  }
  return {
    code: 'PROVIDER_ERROR',
    message: message || `${providerId} returned HTTP ${status}.`,
    retryable: false,
  };
}

function safeExtractErrorMessage(parsed, rawText) {
  const msg =
    parsed?.error?.message ||
    (typeof parsed?.error === 'string' ? parsed.error : '') ||
    parsed?.message ||
    parsed?.detail ||
    '';
  if (msg) return String(msg).slice(0, 400);
  if (rawText) return String(rawText).replace(/<[^>]+>/g, ' ').trim().slice(0, 260);
  return '';
}

async function fetchUpstream(url, init, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const rawText = await res.text();
    let parsed = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = null;
    }
    return { ok: res.ok, status: res.status, parsed, rawText };
  } finally {
    clearTimeout(timer);
  }
}

export async function callGeminiAdapter({
  apiKey,
  model,
  baseUrl,
  messages,
  systemInstruction,
  temperature,
  maxTokens,
  timeoutMs,
  rawBody,
}) {
  const root = (baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
  const endpoint = `${root}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const payload = rawBody
    ? { ...rawBody }
    : {
        contents: messages.map((m) => ({
          role: m.role === 'user' ? 'user' : 'model',
          parts: [{ text: m.content }],
        })),
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
        },
        ...(systemInstruction
          ? { systemInstruction: { parts: [{ text: systemInstruction }] } }
          : {}),
      };
  delete payload.model;
  delete payload.mode;
  delete payload.provider;
  delete payload.baseUrl;
  delete payload.temperature;
  delete payload.maxTokens;

  const res = await fetchUpstream(
    endpoint,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    timeoutMs
  );

  if (!res.ok) {
    const errMsg = safeExtractErrorMessage(res.parsed, res.rawText);
    return {
      ok: false,
      status: res.status,
      error: classifyHttpError(res.status, 'gemini', errMsg),
    };
  }

  if (rawBody) {
    return { ok: true, status: res.status, raw: res.parsed || {} };
  }

  const text =
    res.parsed?.candidates?.[0]?.content?.parts
      ?.map((p) => (typeof p?.text === 'string' ? p.text : ''))
      .join('')
      .trim() || '';

  if (!text) {
    const blockReason =
      res.parsed?.promptFeedback?.blockReason ||
      res.parsed?.candidates?.[0]?.finishReason ||
      'Empty response';
    return {
      ok: false,
      status: 502,
      error: {
        code: 'EMPTY_RESPONSE',
        message: `Gemini returned no text (${blockReason}).`,
        retryable: false,
      },
    };
  }

  return {
    ok: true,
    status: 200,
    text,
    usage: res.parsed?.usageMetadata || null,
  };
}

export async function callOpenAICompatibleAdapter({
  providerId,
  apiKey,
  model,
  baseUrl,
  defaultBaseUrl,
  messages,
  systemInstruction,
  temperature,
  maxTokens,
  timeoutMs,
}) {
  const root = (baseUrl || defaultBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const endpoint = root.endsWith('/chat/completions') ? root : `${root}/chat/completions`;

  const formattedMessages = [];
  if (systemInstruction) {
    formattedMessages.push({ role: 'system', content: systemInstruction });
  }
  for (const m of messages) {
    formattedMessages.push({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: m.content,
    });
  }

  const res = await fetchUpstream(
    endpoint,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: formattedMessages,
        temperature,
        max_tokens: maxTokens,
      }),
    },
    timeoutMs
  );

  if (!res.ok) {
    const errMsg = safeExtractErrorMessage(res.parsed, res.rawText);
    return {
      ok: false,
      status: res.status,
      error: classifyHttpError(res.status, providerId, errMsg),
    };
  }

  const content = res.parsed?.choices?.[0]?.message?.content;
  const text = Array.isArray(content)
    ? content.map((part) => (typeof part?.text === 'string' ? part.text : '')).join('').trim()
    : String(content || '').trim();

  if (!text) {
    return {
      ok: false,
      status: 502,
      error: {
        code: 'EMPTY_RESPONSE',
        message: `${providerId} returned an empty response.`,
        retryable: false,
      },
    };
  }

  return {
    ok: true,
    status: 200,
    text,
    usage: res.parsed?.usage || null,
  };
}

export async function invokeProviderAdapter(opts) {
  const meta = getProviderMeta(opts.providerId);
  if (!meta) {
    return {
      ok: false,
      status: 400,
      error: {
        code: 'UNSUPPORTED_PROVIDER',
        message: `Provider "${opts.providerId}" is not implemented.`,
        retryable: false,
      },
    };
  }

  if (meta.id === 'gemini') {
    return callGeminiAdapter(opts);
  }

  return callOpenAICompatibleAdapter({
    ...opts,
    defaultBaseUrl: meta.defaultBaseUrl,
  });
}
