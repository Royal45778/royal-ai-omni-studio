// Shared server-side proxy logic for Vite dev server, Vercel serverless, and standalone Node server.
// Keeps GEMINI_API_KEY strictly on the server (never bundled into client JS).

export async function handleAiProxyRequest(body = {}, env = process.env) {
  const apiKey = env.GEMINI_API_KEY || '';
  if (!apiKey) {
    return {
      status: 503,
      data: {
        error: 'GEMINI_API_KEY is not configured on the server proxy. Add it to .env (or switch to RAM-Only Key mode in Cloud & Colab Hub).',
      },
    };
  }

  const wantsImage = Boolean(
    body?.generationConfig?.responseModalities?.includes?.('IMAGE') ||
    body?.mode === 'image'
  );

  const requestedModel = typeof body?.model === 'string' && /^[a-zA-Z0-9._-]+$/.test(body.model)
    ? body.model
    : wantsImage
      ? (env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image')
      : (env.GEMINI_TEXT_MODEL || 'gemini-2.5-flash');

  // Strip wrapper-only keys before forwarding to Gemini REST API
  const payload = { ...body };
  delete payload.model;
  delete payload.mode;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(requestedModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const upstream = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const text = await upstream.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { error: text || 'Invalid upstream response' };
    }
    return { status: upstream.status, data: parsed };
  } catch (err) {
    return {
      status: err?.name === 'AbortError' ? 504 : 502,
      data: { error: err?.message || 'Upstream Gemini request failed.' },
    };
  } finally {
    clearTimeout(timeout);
  }
}
