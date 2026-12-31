import { handleAiProxyRequest } from './ai-core.js';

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
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-AI-API-Key');
}

// Vercel / Serverless Function entry point: POST /api/ai
export default async function handler(req, res) {
  applyCors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Use POST /api/ai.' } });
  }
  const ip = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim() || 'serverless';
  const result = await handleAiProxyRequest(req.body || {}, process.env, req.headers || {}, ip);
  return res.status(result.status).json(result.data);
}
