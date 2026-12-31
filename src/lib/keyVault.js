// Per-user Cloud API Key Vault helper (Web Crypto AES-GCM 256-bit + PBKDF2-SHA256).
// Allows online AI tool keys & Colab tunnel URLs to automatically reconnect on Google Login
// via owner-only Firestore document `users/{uid}/royal_vault/api_keys`.

export const EMPTY_API_KEYS = {
  geminiKey: '',
  groqKey: '',
  openrouterKey: '',
  openaiKey: '',
  hfToken: '',
  colabUrl: '',
  colabToken: '',
  proxyUrl: '',
};

export const API_KEY_PROVIDERS = [
  {
    field: 'geminiKey',
    label: 'Google AI Studio (Gemini)',
    placeholder: 'AIza...',
    helpUrl: 'https://aistudio.google.com/app/apikey',
    badge: 'Free Tier',
  },
  {
    field: 'groqKey',
    label: 'Groq Cloud (Llama 3 / Mixtral)',
    placeholder: 'gsk_...',
    helpUrl: 'https://console.groq.com/keys',
    badge: 'Fast Free',
  },
  {
    field: 'openrouterKey',
    label: 'OpenRouter (100+ Models)',
    placeholder: 'sk-or-v1-...',
    helpUrl: 'https://openrouter.ai/keys',
    badge: 'Multi-Model',
  },
  {
    field: 'openaiKey',
    label: 'OpenAI (GPT / Image)',
    placeholder: 'sk-...',
    helpUrl: 'https://platform.openai.com/api-keys',
    badge: 'Optional',
  },
  {
    field: 'hfToken',
    label: 'HuggingFace Token',
    placeholder: 'hf_...',
    helpUrl: 'https://huggingface.co/settings/tokens',
    badge: 'Models',
  },
  {
    field: 'colabUrl',
    label: 'Google Colab Tunnel URL',
    placeholder: 'https://xxxx.trycloudflare.com',
    helpUrl: 'https://colab.research.google.com/',
    badge: 'GPU Images',
    isUrl: true,
  },
  {
    field: 'colabToken',
    label: 'Colab Bearer Token',
    placeholder: 'Optional secret token',
    helpUrl: '',
    badge: 'Auth',
  },
  {
    field: 'proxyUrl',
    label: 'Custom Proxy URL',
    placeholder: '/api/ai or https://...',
    helpUrl: '',
    badge: 'Backend',
    isUrl: true,
  },
];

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

async function deriveAesKey(secret, saltBytes) {
  const enc = new TextEncoder();
  const baseKey = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return globalThis.crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export function sanitizeApiKeys(raw = {}) {
  const out = { ...EMPTY_API_KEYS };
  for (const k of Object.keys(EMPTY_API_KEYS)) {
    const val = typeof raw?.[k] === 'string' ? raw[k].trim().slice(0, 400) : '';
    out[k] = val;
  }
  return out;
}

export function countConfiguredKeys(keys = {}) {
  return Object.values(sanitizeApiKeys(keys)).filter(Boolean).length;
}

// Note on security:
// - Passphrase mode uses the user's own secret passphrase -> true zero-knowledge E2E encryption.
// - Instant mode derives the envelope from the user's Firebase UID so keys auto-load immediately
//   after Google Login without prompting, protected by owner-only Firestore security rules.
export async function encryptApiKeysEnvelope(keys, uid, passphrase = '') {
  const clean = sanitizeApiKeys(keys);
  const usePass = Boolean(String(passphrase || '').trim());
  const secret = usePass ? `pass:${passphrase.trim()}` : `uid:${uid}`;
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const aesKey = await deriveAesKey(secret, salt);
  const plaintext = new TextEncoder().encode(JSON.stringify(clean));
  const cipher = new Uint8Array(
    await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, plaintext)
  );
  return {
    version: 1,
    mode: usePass ? 'passphrase' : 'instant',
    salt: bytesToB64(salt),
    iv: bytesToB64(iv),
    ciphertext: bytesToB64(cipher),
    keyCount: countConfiguredKeys(clean),
    updatedAt: Date.now(),
  };
}

export async function decryptApiKeysEnvelope(docData, uid, passphrase = '') {
  if (!docData || typeof docData.ciphertext !== 'string' || typeof docData.salt !== 'string' || typeof docData.iv !== 'string') {
    throw new Error('Invalid API vault payload.');
  }
  const mode = docData.mode === 'passphrase' ? 'passphrase' : 'instant';
  if (mode === 'passphrase' && !String(passphrase || '').trim()) {
    const err = new Error('Passphrase required to unlock your encrypted API keys.');
    err.code = 'PASSPHRASE_REQUIRED';
    throw err;
  }
  const secret = mode === 'passphrase' ? `pass:${passphrase.trim()}` : `uid:${uid}`;
  const aesKey = await deriveAesKey(secret, b64ToBytes(docData.salt));
  try {
    const plain = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: b64ToBytes(docData.iv) },
      aesKey,
      b64ToBytes(docData.ciphertext)
    );
    return sanitizeApiKeys(JSON.parse(new TextDecoder().decode(plain)));
  } catch {
    throw new Error(mode === 'passphrase' ? 'Wrong vault passphrase.' : 'Could not decrypt saved keys.');
  }
}

export function maskSecret(value = '') {
  const s = String(value || '');
  if (!s) return '';
  if (s.length <= 8) return '••••••';
  return `${s.slice(0, 4)}••••${s.slice(-4)}`;
}
