import { useEffect, useState } from 'react';
import { LIMITS } from './constants.js';

export function useSystemVoices() {
  const [voices, setVoices] = useState([]);
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const load = () => setVoices(window.speechSynthesis.getVoices() || []);
    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
  }, []);
  return voices;
}

export function speakText(text, voiceProfile, voices = [], onStart, onEnd) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) {
    onEnd?.();
    return;
  }
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(String(text).slice(0, 900));
  if (voiceProfile?.voiceName) {
    const match = voices.find((v) => v.name === voiceProfile.voiceName);
    if (match) u.voice = match;
  } else if (voiceProfile?.lang) {
    const match = voices.find((v) =>
      v.lang.toLowerCase().startsWith(voiceProfile.lang.slice(0, 2).toLowerCase())
    );
    if (match) u.voice = match;
  }
  u.pitch = Math.min(1.5, Math.max(0.5, Number(voiceProfile?.pitch) || 1.0));
  u.rate = Math.min(1.4, Math.max(0.7, Number(voiceProfile?.rate) || 1.0));
  u.onstart = () => onStart?.();
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  window.speechSynthesis.speak(u);
}

export async function fetchJsonWithTimeout(url, options, signal, timeoutMs = LIMITS.FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const text = await res.text();
    let parsed = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    if (!res.ok) {
      const apiMsg = parsed?.error?.message || parsed?.error || parsed?.detail;
      throw new Error(apiMsg ? `${apiMsg} (HTTP ${res.status})` : `HTTP ${res.status}`);
    }
    return parsed ?? {};
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}
