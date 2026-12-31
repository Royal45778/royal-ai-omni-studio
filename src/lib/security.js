import { LIMITS, MOOD_COLORS, REF_ANGLES } from './constants.js';

export function generateSaltHex(len = 16) {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPin(pin, salt) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function validateSafeUrl(raw, { allowRelativeProxy = false } = {}) {
  const trimmed = String(raw || '').trim().replace(/\/+$/, '');
  if (!trimmed || trimmed.length > LIMITS.URL_MAX_CHARS) return { valid: false, reason: 'URL empty or too long.' };
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return { valid: false, reason: 'Unsafe protocol blocked.' };
  if (allowRelativeProxy && /^\/[a-zA-Z0-9/_-]+$/.test(trimmed) && !trimmed.startsWith('//')) {
    return { valid: true, url: trimmed };
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'Malformed URL.' };
  }
  if (parsed.protocol !== 'https:') return { valid: false, reason: 'HTTPS required (http:// blocked).' };
  const host = parsed.hostname.toLowerCase();
  const privateHosts = [
    /^localhost$/,
    /^127\./,
    /^10\./,
    /^192\.168\./,
    /^169\.254\./,
    /^0\./,
    /^172\.(1[6-9]|2\d|3[0-1])\./,
    /^\[?::1\]?$/,
  ];
  if (privateHosts.some((rx) => rx.test(host))) {
    return { valid: false, reason: 'Private/internal host blocked (SSRF guard).' };
  }
  return { valid: true, url: parsed.toString().replace(/\/+$/, '') };
}

export function resolveAiEndpoint(settings, sessionKey, { wantsImage = false } = {}) {
  if (settings.apiMode === 'proxy') {
    const chk = validateSafeUrl(settings.proxyUrl, { allowRelativeProxy: true });
    if (!chk.valid) throw new Error(`Invalid proxy URL: ${chk.reason}`);
    return chk.url;
  }
  if (!sessionKey?.trim()) {
    throw new Error('No API key loaded in RAM. Add your Gemini key in Cloud & Colab Hub or switch to Backend Proxy.');
  }
  const model = wantsImage
    ? (settings.imageModel || 'gemini-2.5-flash-image')
    : (settings.geminiModel || 'gemini-2.5-flash');
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(sessionKey.trim())}`;
}

export function stripDangerousKeys(obj) {
  if (Array.isArray(obj)) return obj.map(stripDangerousKeys);
  if (obj && typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      out[k] = stripDangerousKeys(v);
    }
    return out;
  }
  return obj;
}

export function isSafeImgSrc(src) {
  if (typeof src !== 'string') return false;
  if (/^data:image\/(png|jpeg|webp|gif);base64,/.test(src)) return true;
  if (/^\/avatars\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/.test(src)) return true;
  return validateSafeUrl(src).valid;
}

export async function compressImageFile(file, maxDim = 640, quality = 0.85) {
  if (!file) throw new Error('No file selected.');
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
    throw new Error('Blocked: only JPEG, PNG, WebP, GIF allowed (SVG/HTML blocked).');
  }
  if (file.size > LIMITS.IMAGE_UPLOAD_MAX_BYTES) throw new Error('Image exceeds 5 MB limit.');
  if (file.type === 'image/gif') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('File read error.'));
      reader.onload = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(file);
    });
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('File read error.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid or corrupted image.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const r = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * r);
          height = Math.round(height * r);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/webp', quality));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function normalizeCharacter(raw, fallbackId) {
  const c = stripDangerousKeys(raw || {});
  const name = String(c.name || 'Unnamed').trim().slice(0, LIMITS.NAME_MAX_CHARS) || 'Unnamed';
  const stats = c.stats || {};
  const validMotions = ['idle', 'walk', 'wave', 'dance', 'sleep'];
  return {
    id: String(c.id || fallbackId || `char-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`).slice(0, 64),
    name,
    title: String(c.title || 'Sovereign GF Companion').slice(0, LIMITS.FIELD_MAX_CHARS),
    series: String(c.series || c.universe || 'Original').slice(0, 80),
    realm: String(c.realm || 'Earth').slice(0, 64),
    gender: c.gender === 'male' ? 'male' : 'female',
    defaultMotion: validMotions.includes(c.defaultMotion) ? c.defaultMotion : 'idle',
    color: /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : '#D4AF37',
    avatar: isSafeImgSrc(c.avatar) ? c.avatar : '',
    referenceSheet: Array.isArray(c.referenceSheet)
      ? c.referenceSheet
          .slice(0, LIMITS.MAX_REF_IMAGES)
          .filter((r) => isSafeImgSrc(r?.url))
          .map((r, i) => ({
            id: String(r.id || `ref-${Date.now()}-${i}`).slice(0, 64),
            label: String(r.label || REF_ANGLES[i] || 'Ref').slice(0, 24),
            url: r.url,
          }))
      : [],
    model3dUrl: validateSafeUrl(c.model3dUrl).valid ? c.model3dUrl : '',
    model3dNotes: String(c.model3dNotes || '').slice(0, 200),
    bio: String(c.bio || c.appearance || '').slice(0, 600),
    personality: String(c.personality || '').slice(0, 400),
    speakingStyle: String(c.speakingStyle || 'Natural sweet Hinglish').slice(0, 200),
    greeting: String(c.greeting || `Hey! Main ${name} hoon. Aaj kaisa raha tumhara din?`).slice(0, 400),
    quotes:
      Array.isArray(c.quotes) && c.quotes.length
        ? c.quotes.slice(0, 6).map((q) => String(q).slice(0, 180)).filter(Boolean)
        : [`Main ${name} hoon.`],
    tags: Array.isArray(c.tags)
      ? c.tags.slice(0, 8).map((t) => String(t).trim().slice(0, 24)).filter(Boolean)
      : ['Female GF'],
    stats: {
      Combat: Math.min(100, Math.max(1, Number(stats.Combat) || 75)),
      Spirit: Math.min(100, Math.max(1, Number(stats.Spirit) || 75)),
      Speed: Math.min(100, Math.max(1, Number(stats.Speed) || 75)),
      Wisdom: Math.min(100, Math.max(1, Number(stats.Wisdom) || 75)),
      Affinity: Math.min(100, Math.max(1, Number(stats.Affinity) || 90)),
    },
    bondXP: Math.min(1000, Math.max(0, Number(c.bondXP) || 20)),
    mood: MOOD_COLORS[c.mood] ? c.mood : 'Sweet',
    voiceProfile: {
      lang: String(c.voiceProfile?.lang || 'en-IN').slice(0, 12),
      voiceName: String(c.voiceProfile?.voiceName || '').slice(0, 120),
      pitch: Math.min(1.5, Math.max(0.5, Number(c.voiceProfile?.pitch) || 1.12)),
      rate: Math.min(1.4, Math.max(0.7, Number(c.voiceProfile?.rate) || 0.98)),
    },
    lorebook: Array.isArray(c.lorebook)
      ? c.lorebook
          .slice(0, 30)
          .map((l, i) => ({
            id: String(l?.id || `lore-${i}`).slice(0, 64),
            keywords: String(l?.keywords || '').slice(0, 140),
            content: String(l?.content || '').slice(0, LIMITS.LORE_MAX_CHARS),
          }))
          .filter((l) => l.keywords.trim() && l.content.trim())
      : [],
    createdAt: Number(c.createdAt) || Date.now(),
  };
}

export function getInitials(name) {
  return String(name || 'AI')
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'AI';
}

export function matchLorebook(character, text) {
  if (!character?.lorebook?.length || !text) return [];
  const lower = text.toLowerCase();
  return character.lorebook.filter((entry) =>
    entry.keywords
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean)
      .some((kw) => lower.includes(kw))
  );
}

export function detectMood(text) {
  const t = String(text || '').toLowerCase();
  if (/love|heart|miss|pyaar|cute|sweet|hug|kiss|blush|jaan/.test(t)) return 'Sweet';
  if (/battle|fight|attack|flame|power|strike|destroy|war|yudh|aag/.test(t)) return 'Fierce';
  if (/happy|smile|joy|laugh|friend|welcome|shabash|chai/.test(t)) return 'Joy';
  if (/warn|danger|alert|careful|enemy|trap|khatra|dushman/.test(t)) return 'Alert';
  if (/strategy|plan|wisdom|think|secret|universe|truth|salah|gyaan/.test(t)) return 'Wise';
  if (/spirit|divine|cosmic|immortal|soul|realm|nebula|aura/.test(t)) return 'Mystic';
  return 'Calm';
}

export function exportCharacterV2Json(char) {
  const payload = {
    spec: 'chara_card_v2',
    spec_version: '2.0',
    data: {
      name: char.name,
      description: char.bio || char.title,
      personality: char.personality || char.tags.join(', '),
      scenario: `${char.series} — ${char.realm}`,
      first_mes: char.greeting,
      system_prompt: `You are ${char.name} (${char.title}) from ${char.series}. ${char.personality}. Speaking style: ${char.speakingStyle}`,
      tags: char.tags,
      character_book: {
        name: `${char.name} Lorebook`,
        entries: (char.lorebook || []).map((l, i) => ({
          id: i + 1,
          keys: l.keywords.split(',').map((k) => k.trim()),
          content: l.content,
          enabled: true,
        })),
      },
    },
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${char.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-v2-card.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function parseV2Card(raw) {
  const safe = stripDangerousKeys(typeof raw === 'string' ? JSON.parse(raw) : raw);
  if (safe?.spec === 'chara_card_v2' && safe.data) {
    const d = safe.data;
    return normalizeCharacter({
      name: d.name,
      title: String(d.creator_notes || 'V2 Card Persona').slice(0, 80),
      series: String(d.scenario || 'Imported Universe').slice(0, 60),
      bio: d.description || '',
      personality: d.personality || '',
      greeting: d.first_mes || '',
      tags: Array.isArray(d.tags) ? d.tags : ['V2 Import'],
      lorebook: Array.isArray(d.character_book?.entries)
        ? d.character_book.entries.map((e, i) => ({
            id: `v2-${i}`,
            keywords: Array.isArray(e.keys) ? e.keys.join(', ') : String(e.keys || ''),
            content: String(e.content || ''),
          }))
        : [],
    });
  }
  return normalizeCharacter(safe);
}
