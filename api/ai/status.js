import { handleStatusRequest } from '../ai-core.js';

function applyCors(req, res) {
  const allowed = (process.env.ALLOWED_ORIGIN || 'https://royal45778.github.io,http://localhost:5173')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const origin = String(req.headers?.origin || '').replace(/\/+$/, '');
  if (origin && (allowed.includes(origin) || allowed.includes('*'))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-AI-API-Key');
}

export default function handler(req, res) {
  applyCors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Use GET /api/ai/status.' } });
  }
  const result = handleStatusRequest(process.env, req.headers || {});
  return res.status(result.status).json(result.data);
}
