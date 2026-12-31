import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import {
  handleAiProxyRequest,
  handleChatRequest,
  handleStatusRequest,
} from '../api/ai-core.js';

const envPath = resolve(process.cwd(), '.env');
if (existsSync(envPath)) {
  const lines = readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!(key in process.env)) process.env[key] = val;
  }
}

const PORT = Number(process.env.PORT || 8787);
const DEFAULT_ORIGINS = [
  'https://royal45778.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
];
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGIN || '')
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const ORIGIN_SET = new Set(ALLOWED_ORIGINS.length ? ALLOWED_ORIGINS : DEFAULT_ORIGINS);
const DIST_DIR = resolve(process.cwd(), 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Cache-Control': 'no-store',
};

function applyCors(req, res) {
  const origin = String(req.headers.origin || '').replace(/\/+$/, '');
  if (origin && (ORIGIN_SET.has(origin) || ORIGIN_SET.has('*'))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-AI-API-Key');
  res.setHeader('Access-Control-Max-Age', '600');
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

async function readJsonBody(req, maxBytes = 2 * 1024 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      return { errorStatus: 413, error: 'Payload too large (max 2 MB).' };
    }
    chunks.push(chunk);
  }
  try {
    return { body: JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') };
  } catch {
    return { errorStatus: 400, error: 'Invalid JSON request body.' };
  }
}

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

const server = http.createServer(async (req, res) => {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    if (k !== 'Cache-Control') res.setHeader(k, v);
  }

  let urlPath = '/';
  try {
    urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  } catch {
    return sendJson(res, 400, { ok: false, error: { code: 'BAD_URL', message: 'Malformed URL.' } });
  }

  if (urlPath.startsWith('/api/')) {
    applyCors(req, res);
    const origin = String(req.headers.origin || '').replace(/\/+$/, '');
    if (origin && !ORIGIN_SET.has(origin) && !ORIGIN_SET.has('*')) {
      return sendJson(res, 403, {
        ok: false,
        error: { code: 'CORS_FORBIDDEN', message: `Origin ${origin} is not allowed by ALLOWED_ORIGIN.` },
      });
    }
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    if (urlPath === '/api/health') {
      return sendJson(res, 200, { ok: true, service: 'ROYAL AI v18.0 Backend', timestamp: new Date().toISOString() });
    }

    if (urlPath === '/api/ai/status') {
      if (req.method !== 'GET') {
        return sendJson(res, 405, { ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Use GET /api/ai/status.' } });
      }
      const result = handleStatusRequest(process.env, req.headers);
      return sendJson(res, result.status, result.data);
    }

    if (urlPath === '/api/ai/chat' || urlPath === '/api/ai') {
      if (req.method !== 'POST') {
        return sendJson(res, 405, { ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: `Use POST ${urlPath}.` } });
      }
      const parsed = await readJsonBody(req);
      if (parsed.error) {
        return sendJson(res, parsed.errorStatus, {
          ok: false,
          error: { code: 'INVALID_REQUEST', message: parsed.error },
        });
      }
      const ip = getClientIp(req);
      const result =
        urlPath === '/api/ai/chat'
          ? await handleChatRequest(parsed.body, process.env, req.headers, ip)
          : await handleAiProxyRequest(parsed.body, process.env, req.headers, ip);
      return sendJson(res, result.status, result.data);
    }

    return sendJson(res, 404, { ok: false, error: { code: 'NOT_FOUND', message: `Unknown API route: ${urlPath}` } });
  }

  if (existsSync(DIST_DIR)) {
    const safePath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
    const candidate = resolve(DIST_DIR, safePath);
    const insideDist = candidate === DIST_DIR || candidate.startsWith(DIST_DIR + sep);
    if (insideDist && existsSync(candidate) && statSync(candidate).isFile() && extname(candidate)) {
      res.statusCode = 200;
      res.setHeader('Content-Type', MIME[extname(candidate)] || 'application/octet-stream');
      res.end(readFileSync(candidate));
      return;
    }
    const fallback = resolve(DIST_DIR, 'index.html');
    if (existsSync(fallback)) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(readFileSync(fallback));
      return;
    }
  }

  return sendJson(res, 200, {
    ok: true,
    service: 'ROYAL AI Omni-Studio v18.0 Backend',
    endpoints: ['GET /api/ai/status', 'POST /api/ai/chat', 'POST /api/ai', 'GET /api/health'],
  });
});

const bindPublic = Boolean(
  process.env.HOST === '0.0.0.0' ||
    process.env.K_SERVICE ||
    process.env.RENDER ||
    process.env.RAILWAY_ENVIRONMENT ||
    process.env.FLY_APP_NAME
);
const host = process.env.HOST || (bindPublic ? '0.0.0.0' : '127.0.0.1');
server.listen(PORT, host, () => {
  const hasKey = Boolean(process.env.AI_API_KEY || process.env.GEMINI_API_KEY);
  console.log(`ROYAL AI v18.0 backend listening on http://${host}:${PORT}`);
  console.log(`Routes: GET /api/ai/status | POST /api/ai/chat | POST /api/ai`);
  console.log(`Allowed origins: ${Array.from(ORIGIN_SET).join(', ')}`);
  console.log(`Server AI key configured: ${hasKey ? 'YES' : 'NO'}`);
});
