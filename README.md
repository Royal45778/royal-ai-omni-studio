# ROYAL AI Character Hub v18.0 — Sovereign Omni-Studio

Converted from the single-file prototype into a production-ready **React 19 + Vite + Tailwind CSS v4 + PWA** web application with an integrated server-side **`/api/ai` Gemini proxy**.

## Quick Start

```bash
npm install
cp .env.example .env   # Optional: add GEMINI_API_KEY for live AI via /api/ai
npm run dev
```

## Production Build & Standalone Server

```bash
npm run build
npm run server         # Serves dist/ and POST /api/ai on PORT (default 8787)
```

For Vercel deployment, `api/ai.js` is ready out of the box—just set `GEMINI_API_KEY` in Vercel Environment Variables.

## What Was Upgraded From the Prototype

- **Real Modular Architecture**: Split the 3,045-line single file into `src/lib/*`, `src/components/*`, `src/modules/*`, `api/*`, and `server/*`.
- **Real `/api/ai` Backend Proxy**: Works inside Vite dev (`vite.config.js`), standalone Node (`npm run server`), and Vercel serverless (`api/ai.js`) so API keys never leak into the client bundle.
- **Bundled Visual Assets & PWA**: Added generated app icon (`public/icon-512.png`), 5 Donghua-style starter portraits (`public/avatars/*.jpg`), `manifest.webmanifest`, and offline-first `sw.js`.
- **Real Security & UX Fixes**:
  - Wired up the inactivity auto-lock timer (`autoLockMinutes`) and automatic RAM secret wipe (`sessionKey`, `colabToken`) on lock.
  - Added explicit proxy/API key validation via `resolveAiEndpoint` and surfaced real API error messages.
  - Fixed `groupIds` async initialization in `AIChatModule` when IndexedDB loads.
  - Expanded full vault backup Export/Import to cover `characters`, `starNodes`, `storyboards`, `gallery`, and `chatsMap`.
  - Added Storyboard frame reordering, Edit Portrait canvas button, custom realm deletion on Star Map, Voice Rate slider, and Speaking Style / 3D notes fields.
