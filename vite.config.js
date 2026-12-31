import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {
  handleAiProxyRequest,
  handleChatRequest,
  handleStatusRequest,
} from './api/ai-core.js';

function royalAiProxyPlugin() {
  return {
    name: 'royal-ai-proxy',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const urlPath = (req.url || '/').split('?')[0];
        if (!urlPath.startsWith('/api/')) return next();

        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-AI-API-Key');

        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }

        if (urlPath === '/api/health') {
          res.statusCode = 200;
          res.end(JSON.stringify({ ok: true, service: 'ROYAL AI Dev Middleware' }));
          return;
        }

        if (urlPath === '/api/ai/status') {
          if (req.method !== 'GET') {
            res.statusCode = 405;
            res.end(JSON.stringify({ ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Use GET.' } }));
            return;
          }
          const result = handleStatusRequest(process.env, req.headers);
          res.statusCode = result.status;
          res.end(JSON.stringify(result.data));
          return;
        }

        if (urlPath === '/api/ai/chat' || urlPath === '/api/ai') {
          if (req.method !== 'POST') {
            res.statusCode = 405;
            res.end(JSON.stringify({ ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Use POST.' } }));
            return;
          }
          const chunks = [];
          let size = 0;
          for await (const chunk of req) {
            size += chunk.length;
            if (size > 2 * 1024 * 1024) {
              res.statusCode = 413;
              res.end(JSON.stringify({ ok: false, error: { code: 'PAYLOAD_TOO_LARGE', message: 'Max 2 MB.' } }));
              return;
            }
            chunks.push(chunk);
          }
          let body = {};
          try {
            body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
          } catch {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: { code: 'INVALID_JSON', message: 'Invalid JSON body.' } }));
            return;
          }
          const ip = req.socket?.remoteAddress || 'dev';
          const result =
            urlPath === '/api/ai/chat'
              ? await handleChatRequest(body, process.env, req.headers, ip)
              : await handleAiProxyRequest(body, process.env, req.headers, ip);
          res.statusCode = result.status;
          res.end(JSON.stringify(result.data));
          return;
        }

        next();
      });
    },
  };
}

const SERVER_ONLY_KEYS = [
  'AI_PROVIDER',
  'AI_API_KEY',
  'AI_MODEL',
  'AI_BASE_URL',
  'GEMINI_API_KEY',
  'GEMINI_TEXT_MODEL',
  'GEMINI_IMAGE_MODEL',
  'BACKEND_ACCESS_TOKEN',
  'AI_RATE_LIMIT_PER_MIN',
  'AI_TIMEOUT_MS',
  'ALLOW_LOCAL_AI_UPSTREAM',
];

export default defineConfig(({ mode }) => {
  // Load server-only env vars into Node process.env only (NEVER exposed via import.meta.env)
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of SERVER_ONLY_KEYS) {
    if (env[key] && !process.env[key]) process.env[key] = env[key];
  }

  const base =
    process.env.VITE_BASE_PATH ||
    (process.env.GITHUB_PAGES === '1' ? '/royal-ai-omni-studio/' : '/');

  return {
    base,
    plugins: [react(), tailwindcss(), royalAiProxyPlugin()],
    server: {
      port: 5173,
      strictPort: false,
    },
    build: {
      outDir: process.env.ROYAL_SINGLE ? 'dist-single' : 'dist',
      sourcemap: false,
      rollupOptions: {
        output: process.env.ROYAL_SINGLE
          ? { inlineDynamicImports: true }
          : {
              manualChunks: {
                'vendor-react': ['react', 'react-dom'],
                'vendor-firebase': ['firebase/app', 'firebase/auth', 'firebase/firestore'],
                'vendor-icons': ['lucide-react'],
              },
            },
      },
    },
  };
});
