import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { handleAiProxyRequest } from './api/ai-core.js';

function royalAiProxyPlugin() {
  return {
    name: 'royal-ai-proxy',
    configureServer(server) {
      server.middlewares.use('/api/ai', async (req, res) => {
        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
          res.end();
          return;
        }
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 2 * 1024 * 1024) {
            res.statusCode = 413;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Payload too large (max 2 MB)' }));
            return;
          }
          chunks.push(chunk);
        }
        let body = {};
        try {
          body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
        } catch {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Invalid JSON body' }));
          return;
        }
        const result = await handleAiProxyRequest(body, process.env);
        res.statusCode = result.status;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(result.data));
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  if (env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY) {
    process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
  }
  return {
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
