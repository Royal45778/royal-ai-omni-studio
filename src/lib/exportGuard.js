// Export & Leak Protection Guard:
// - Scrubs API keys, Bearer tokens, query-string keys, and PIN hashes from logs & exports.
// - Encrypts JSON/text exports with Web Crypto AES-GCM 256-bit + PBKDF2-SHA256.
// - Provides clean Blob downloads with delayed object-URL revocation.

const SENSITIVE_KEYS = new Set([
  'apiKeys',
  'geminiKey',
  'groqKey',
  'openrouterKey',
  'openaiKey',
  'hfToken',
  'colabToken',
  'sessionKey',
  'pinHash',
  'pinSalt',
  'secretPinHash',
  'secretPinSalt',
  'colabUrl',
  'proxyUrl',
  'firebaseConfig',
]);

const SECRET_PATTERNS = [
  [/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_GEMINI_KEY]'],
  [/sk-or-v1-[0-9A-Za-z\-_]{16,}/g, '[REDACTED_OPENROUTER_KEY]'],
  [/sk-[0-9A-Za-z\-_]{16,}/g, '[REDACTED_API_KEY]'],
  [/gsk_[0-9A-Za-z\-_]{16,}/g, '[REDACTED_GROQ_KEY]'],
  [/hf_[0-9A-Za-z\-_]{16,}/g, '[REDACTED_HF_TOKEN]'],
  [/Bearer\s+[A-Za-z0-9._\-+/=]{8,}/gi, 'Bearer [REDACTED]'],
  [/([?&]key=)[^&\s"'<>]+/gi, '$1[REDACTED]'],
  [/https?:\/\/[a-z0-9-]+\.trycloudflare\.com/gi, '[REDACTED_COLAB_URL]'],
];

export function redactInlineSecrets(input) {
  let out = String(input ?? '');
  for (const [rx, replacement] of SECRET_PATTERNS) {
    out = out.replace(rx, replacement);
  }
  return out;
}

export function redactObject(value) {
  if (value == null) return value;
  if (typeof value === 'string') return redactInlineSecrets(value);
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => redactObject(item));
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    if (SENSITIVE_KEYS.has(k)) {
      out[k] = '[REDACTED]';
    } else {
      out[k] = redactObject(v);
    }
  }
  return out;
}

function bytesToB64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deriveKey(passphrase, saltBytes) {
  const enc = new TextEncoder();
  const baseKey = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return globalThis.crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBytes, iterations: 120000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptExportPayload(payload, passphrase) {
  const pw = String(passphrase || '').trim();
  if (pw.length < 4) {
    throw new Error('Export password must be at least 4 characters.');
  }
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pw, salt);
  const rawStr = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const ciphertext = new Uint8Array(
    await globalThis.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      new TextEncoder().encode(rawStr)
    )
  );
  return {
    royal_encrypted: true,
    version: 1,
    alg: 'AES-GCM-256/PBKDF2-SHA256',
    salt: bytesToB64(salt),
    iv: bytesToB64(iv),
    ciphertext: bytesToB64(ciphertext),
    createdAt: Date.now(),
  };
}

export async function decryptExportPayload(envelope, passphrase) {
  const pw = String(passphrase || '').trim();
  if (!pw) throw new Error('Password required to decrypt backup.');
  if (!envelope?.royal_encrypted || !envelope.salt || !envelope.iv || !envelope.ciphertext) {
    throw new Error('Invalid encrypted backup file.');
  }
  const key = await deriveKey(pw, b64ToBytes(envelope.salt));
  try {
    const plain = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: b64ToBytes(envelope.iv) },
      key,
      b64ToBytes(envelope.ciphertext)
    );
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    throw new Error('Wrong backup password or corrupted file.');
  }
}

export function triggerSafeDownload(filename, content, mimeType = 'application/octet-stream') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.rel = 'noopener noreferrer';
  a.download = String(filename || 'royal-export').replace(/[^a-zA-Z0-9._-]/g, '_');
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function dataUrlToBlob(dataUrl) {
  const [meta, b64] = String(dataUrl || '').split(',');
  const mime = /data:([^;]+)/.exec(meta || '')?.[1] || 'image/png';
  const bytes = b64ToBytes(b64 || '');
  return new Blob([bytes], { type: mime });
}
