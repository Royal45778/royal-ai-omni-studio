import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageSquare, Layers, Compass, Shield, Settings,
  Search, Lock, Unlock, X, Home, Cloud, ChevronRight, ChevronLeft, Menu,
  Sliders, EyeOff,
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';
import {
  COLAB_PYTHON_SCRIPT, DEFAULT_COLAB_NODES, DEFAULT_SETTINGS, DEFAULT_STAR_NODES,
  LIMITS, SECRET_THEMES, STORAGE_KEYS,
} from './lib/constants.js';
import { firebaseAuth, firebaseDb, handleAuthRedirectResult } from './lib/firebase.js';
import {
  estimateBytes, idbClearAll, idbDelete, idbGetAll, idbPut, loadLS, saveLS,
} from './lib/db.js';
import {
  EMPTY_API_KEYS, countConfiguredKeys, decryptApiKeysEnvelope,
  encryptApiKeysEnvelope, sanitizeApiKeys,
} from './lib/keyVault.js';
import { decryptExportPayload, redactInlineSecrets } from './lib/exportGuard.js';
import { generateOfflineReply } from './lib/offlineEngine.js';
import { isSafeImgSrc, resolveAiEndpoint, stripDangerousKeys } from './lib/security.js';
import { fetchJsonWithTimeout, useSystemVoices } from './lib/voice.js';
import { HardenedLockGate } from './components/HardenedLockGate.jsx';
import { GoogleAuthModal, GoogleLogo } from './components/GoogleAuthModal.jsx';
import { SecureExportModal } from './components/SecureExportModal.jsx';
import { DashboardModule } from './modules/DashboardModule.jsx';
import { AIChatModule } from './modules/AIChatModule.jsx';
import { DonghuaStudioModule } from './modules/DonghuaStudioModule.jsx';
import { StarMapModule } from './modules/StarMapModule.jsx';
import { GameTurboShieldModule } from './modules/GameTurboShieldModule.jsx';
import { CloudHubModule } from './modules/CloudHubModule.jsx';
import { GalleryVaultModule } from './modules/GalleryVaultModule.jsx';
import { SettingsModule } from './modules/SettingsModule.jsx';

const NAV_GROUPS = [
  {
    group: 'WORKSPACE',
    items: [
      { id: 'home', label: 'Dashboard', icon: Home },
      { id: 'chat', label: 'AI Assistant', icon: MessageSquare },
    ],
  },
  {
    group: 'CREATIVE',
    items: [
      { id: 'studio', label: 'Visual 3D Studio', icon: Layers },
      { id: 'starmap', label: 'Quantum Star Map', icon: Compass },
    ],
  },
  {
    group: 'SYSTEM',
    items: [
      { id: 'settings', label: 'Settings (Secret & Dev)', icon: Sliders },
      { id: 'cloud', label: 'Cloud & Colab Hub', icon: Cloud },
      { id: 'shield', label: 'Turbo & Shield', icon: Shield },
      { id: 'vault', label: 'Gallery & Vault', icon: Settings },
    ],
  },
];

const ALL_NAV = NAV_GROUPS.flatMap((g) => g.items);

export default function App() {
  const voices = useSystemVoices();
  const [activeTab, setActiveTab] = useState('home');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawer, setMobileDrawer] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [colabScriptOpen, setColabScriptOpen] = useState(false);
  const [wipeOpen, setWipeOpen] = useState(false);
  const [wipeConfirmText, setWipeConfirmText] = useState('');
  const [exportReq, setExportReq] = useState(null);
  const [toast, setToast] = useState(null);
  const [devLogs, setDevLogs] = useState([]);

  const [sessionKey, setSessionKey] = useState('');
  const [colabToken, setColabToken] = useState('');
  const [apiKeys, setApiKeys] = useState(EMPTY_API_KEYS);
  const [vaultMeta, setVaultMeta] = useState({ mode: 'instant', keyCount: 0, locked: false, synced: false, updatedAt: null });
  const rawVaultDocRef = useRef(null);

  const [chatsMap, setChatsMap] = useState({});
  const [gallery, setGallery] = useState([]);
  const [storyboards, setStoryboards] = useState([]);
  const [starNodes, setStarNodes] = useState(DEFAULT_STAR_NODES);
  const [settings, setSettings] = useState(() => {
    const saved = loadLS(STORAGE_KEYS.SETTINGS, {});
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      featureFlags: { ...DEFAULT_SETTINGS.featureFlags, ...(saved?.featureFlags || {}) },
    };
  });
  const [nodes, setNodes] = useState(() => loadLS(STORAGE_KEYS.NODES, DEFAULT_COLAB_NODES));
  const [lastSync, setLastSync] = useState(() => loadLS(STORAGE_KEYS.LAST_SYNC, null));
  const [cloudUser, setCloudUser] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authTick, setAuthTick] = useState(0);
  const [guestBypass, setGuestBypass] = useState(false);
  const [recentMoments, setRecentMoments] = useState(() => loadLS('royal_ai_v18_moments', []));

  const [locked, setLocked] = useState(() => Boolean(settings.lockEnabled && settings.pinHash));
  const [pinSetupOpen, setPinSetupOpen] = useState(false);

  const lastAiCall = useRef(0);
  const quotaWindowStart = useRef(Date.now());
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [textQuotaUsed, setTextQuotaUsed] = useState(0);
  const [imgQuotaUsed, setImgQuotaUsed] = useState(0);
  const [debugFps, setDebugFps] = useState(60);

  const logMoment = useCallback((text, color = '#F472B6') => {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      text,
      color,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setRecentMoments((prev) => {
      const next = [entry, ...prev].slice(0, 10);
      saveLS('royal_ai_v18_moments', next);
      return next;
    });
  }, []);

  const logDev = useCallback((tag, msg, level = 'info') => {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      time: new Date().toLocaleTimeString(),
      tag,
      msg: redactInlineSecrets(msg),
      level,
    };
    setDevLogs((prev) => [entry, ...prev.slice(0, 79)]);
  }, []);

  const addToast = useCallback(
    (message, type = 'info') => {
      setToast({ id: Date.now(), message, type });
      logDev('UI', message, type === 'error' ? 'error' : 'info');
    },
    [logDev]
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Apply live Theme & 100-Settings CSS variables
  useEffect(() => {
    const theme = SECRET_THEMES.find((t) => t.id === settings.secretTheme) || SECRET_THEMES[0];
    const root = document.documentElement;
    root.style.setProperty('--bg-obsidian', theme.bg);
    root.style.setProperty('--bg-panel', theme.panel);
    root.style.setProperty('--bg-card', theme.card);
    root.style.setProperty('--accent-gold', settings.customAccentColor || theme.accent);
    root.style.fontSize = `${Number(settings.uiFontScale || 100)}%`;
    root.style.letterSpacing = `${Number(settings.uiLetterSpacing || 0)}px`;
    const fonts = {
      sans: 'Inter, system-ui, sans-serif',
      mono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      serif: 'Georgia, Cambria, serif',
      system: 'system-ui, -apple-system, sans-serif',
    };
    root.style.fontFamily = fonts[settings.uiFontFamily] || fonts.sans;
    const filters = [];
    if (settings.uiGrayscale) filters.push('grayscale(1)');
    if (settings.uiSepia) filters.push('sepia(0.35)');
    if (settings.uiHighContrast) filters.push('contrast(1.22)');
    if (settings.uiBrightness && settings.uiBrightness !== 100) filters.push(`brightness(${settings.uiBrightness}%)`);
    root.style.filter = filters.join(' ') || 'none';
  }, [
    settings.secretTheme, settings.customAccentColor, settings.uiFontScale,
    settings.uiLetterSpacing, settings.uiFontFamily, settings.uiGrayscale,
    settings.uiSepia, settings.uiHighContrast, settings.uiBrightness,
  ]);

  // Stealth / Disguise browser tab title
  useEffect(() => {
    document.title = (settings.stealthMode || settings.disguiseTabTitle)
      ? 'Notes — Workspace'
      : 'ROYAL AI Omni-Studio v18.0';
  }, [settings.stealthMode, settings.disguiseTabTitle]);

  // Debug FPS overlay loop
  useEffect(() => {
    if (!settings.showDebugOverlay) return;
    let raf = 0;
    let frames = 0;
    let last = performance.now();
    const tick = (now) => {
      frames++;
      if (now - last >= 1000) {
        setDebugFps(Math.min(144, Math.round((frames * 1000) / (now - last))));
        frames = 0;
        last = now;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [settings.showDebugOverlay]);

  const applyHydratedKeys = useCallback((raw) => {
    const clean = sanitizeApiKeys(raw);
    setApiKeys(clean);
    if (clean.geminiKey) setSessionKey(clean.geminiKey);
    if (clean.colabToken) setColabToken(clean.colabToken);
    setSettings((prev) => {
      const next = { ...prev };
      if (clean.colabUrl) next.colabUrl = clean.colabUrl;
      if (clean.proxyUrl) next.proxyUrl = clean.proxyUrl;
      if (clean.geminiKey && prev.apiMode === 'proxy') next.apiMode = 'direct';
      return next;
    });
    return countConfiguredKeys(clean);
  }, []);

  const clearAllRamSecrets = useCallback(() => {
    setSessionKey('');
    setColabToken('');
    setApiKeys(EMPTY_API_KEYS);
    rawVaultDocRef.current = null;
    setVaultMeta({ mode: 'instant', keyCount: 0, locked: false, synced: false, updatedAt: null });
  }, []);

  const lockVaultNow = useCallback(() => {
    clearAllRamSecrets();
    setLocked(true);
    logDev('SEC', 'Vault locked and RAM secrets cleared.');
  }, [clearAllRamSecrets, logDev]);

  useEffect(() => {
    if (!settings.pinHash || !settings.autoLockMinutes || locked) return;
    let timer;
    const ms = settings.autoLockMinutes * 60 * 1000;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(lockVaultNow, ms);
    };
    const events = ['pointerdown', 'keydown', 'mousemove', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [settings.pinHash, settings.autoLockMinutes, locked, lockVaultNow]);

  const autoLoadCloudApiKeys = useCallback(async (user) => {
    if (!user || !firebaseDb) return;
    try {
      const snap = await getDoc(doc(firebaseDb, 'users', user.uid, 'royal_vault', 'api_keys'));
      if (!snap.exists()) {
        rawVaultDocRef.current = null;
        setVaultMeta({ mode: 'instant', keyCount: 0, locked: false, synced: false, updatedAt: null });
        return;
      }
      const data = snap.data();
      rawVaultDocRef.current = data;
      if (data.mode === 'passphrase') {
        setVaultMeta({
          mode: 'passphrase',
          keyCount: data.keyCount || 0,
          locked: true,
          synced: true,
          updatedAt: data.updatedAt || null,
        });
        logDev('KEYS', 'Encrypted Cloud API Vault detected (passphrase unlock needed).');
        return;
      }
      const decoded = await decryptApiKeysEnvelope(data, user.uid);
      const count = applyHydratedKeys(decoded);
      setVaultMeta({
        mode: 'instant',
        keyCount: count,
        locked: false,
        synced: true,
        updatedAt: data.updatedAt || null,
      });
      if (count > 0) {
        addToast(`Auto-connected ${count} API key${count === 1 ? '' : 's'} from your Google Cloud Vault!`);
        logDev('KEYS', `Auto-connected ${count} key(s) on login.`);
      }
    } catch (err) {
      logDev('KEYS', `API Vault load skipped: ${err.message}`, 'warn');
    }
  }, [applyHydratedKeys, addToast, logDev]);

  const handleSaveCloudApiKeys = useCallback(async (nextRaw, passphrase = '') => {
    const clean = sanitizeApiKeys(nextRaw);
    const count = applyHydratedKeys(clean);
    if (!cloudUser || !firebaseDb) {
      setVaultMeta({ mode: 'instant', keyCount: count, locked: false, synced: false, updatedAt: Date.now() });
      addToast(`Loaded ${count} key(s) in RAM. Sign in with Google to auto-sync across devices!`);
      return;
    }
    try {
      const env = await encryptApiKeysEnvelope(clean, cloudUser.uid, passphrase);
      await setDoc(doc(firebaseDb, 'users', cloudUser.uid, 'royal_vault', 'api_keys'), env);
      rawVaultDocRef.current = env;
      setVaultMeta({
        mode: env.mode,
        keyCount: env.keyCount,
        locked: false,
        synced: true,
        updatedAt: env.updatedAt,
      });
      addToast(
        env.mode === 'passphrase'
          ? `Encrypted & synced ${env.keyCount} key(s) with passphrase!`
          : `Saved & synced ${env.keyCount} key(s) — will auto-connect on Google Login!`
      );
    } catch (err) {
      addToast(err.message, 'error');
    }
  }, [cloudUser, applyHydratedKeys, addToast]);

  const handleUnlockCloudApiKeys = useCallback(async (passphrase) => {
    if (!cloudUser || !rawVaultDocRef.current) return;
    const decoded = await decryptApiKeysEnvelope(rawVaultDocRef.current, cloudUser.uid, passphrase);
    const count = applyHydratedKeys(decoded);
    setVaultMeta((prev) => ({ ...prev, keyCount: count, locked: false }));
    addToast(`Unlocked & connected ${count} API key(s)!`);
  }, [cloudUser, applyHydratedKeys, addToast]);

  const handleDeleteCloudApiKeys = useCallback(async () => {
    clearAllRamSecrets();
    if (cloudUser && firebaseDb) {
      try {
        await deleteDoc(doc(firebaseDb, 'users', cloudUser.uid, 'royal_vault', 'api_keys'));
      } catch (err) {
        addToast(err.message, 'error');
        return;
      }
    }
    addToast('Cleared saved Cloud API keys.');
  }, [cloudUser, clearAllRamSecrets, addToast]);

  useEffect(() => {
    if (!firebaseAuth) {
      setCloudUser(null);
      return;
    }
    handleAuthRedirectResult()
      .then((user) => {
        if (user) {
          setCloudUser(user);
          addToast(`Signed in as ${user.displayName || user.email || 'Google User'}!`);
        }
      })
      .catch((err) => addToast(err.message, 'error'));
    return onAuthStateChanged(firebaseAuth, (u) => {
      setCloudUser(u || null);
      if (u) {
        setGuestBypass(false);
        autoLoadCloudApiKeys(u);
      } else {
        clearAllRamSecrets();
      }
    });
  }, [authTick, addToast, autoLoadCloudApiKeys, clearAllRamSecrets]);

  // Load IndexedDB workspace data (chats, gallery, storyboards, star map)
  useEffect(() => {
    (async () => {
      const chatRecords = await idbGetAll('chats');
      const cm = {};
      chatRecords.forEach((r) => {
        cm[r.key] = r.messages || [];
      });
      setChatsMap(cm);

      setGallery(await idbGetAll('gallery'));
      setStoryboards((await idbGetAll('storyboards')).sort((a, b) => (a.order || 0) - (b.order || 0)));

      const sn = await idbGetAll('starNodes');
      if (sn.length) {
        setStarNodes(sn);
      } else {
        for (const n of DEFAULT_STAR_NODES) await idbPut('starNodes', n);
        setStarNodes(DEFAULT_STAR_NODES);
      }
    })();
  }, []);

  useEffect(() => saveLS(STORAGE_KEYS.SETTINGS, settings), [settings]);
  useEffect(() => saveLS(STORAGE_KEYS.NODES, nodes), [nodes]);

  useEffect(() => {
    if (cooldownLeft <= 0) return;
    const t = setInterval(() => setCooldownLeft((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldownLeft]);

  // Keyboard shortcuts: Cmd/Ctrl+K Palette, Shift+Esc Stealth panic toggle, Esc close modals
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((o) => !o);
      }
      if (e.shiftKey && e.key === 'Escape') {
        e.preventDefault();
        setSettings((p) => ({ ...p, stealthMode: !p.stealthMode }));
        return;
      }
      if (e.key === 'Escape') {
        setCmdOpen(false);
        setPrivacyOpen(false);
        setColabScriptOpen(false);
        setWipeOpen(false);
        setAuthOpen(false);
        setExportReq(null);
        setMobileDrawer(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const dbUsageMB = useMemo(
    () =>
      (
        (estimateBytes(chatsMap) +
          estimateBytes(gallery) +
          estimateBytes(storyboards)) /
        (1024 * 1024)
      ).toFixed(2),
    [chatsMap, gallery, storyboards]
  );
  const totalMessages = useMemo(
    () => Object.values(chatsMap).reduce((sum, arr) => sum + (arr?.length || 0), 0),
    [chatsMap]
  );
  const activeColabOnline = nodes.some((n) => n.status === 'online');

  const runTextAI = useCallback(
    async ({
      prompt,
      systemInstruction,
      history = [],
      signal,
      userMessageText,
    }) => {
      const cooldownSec = Math.max(0, Number(settings.cooldownSeconds ?? 2));
      const now = Date.now();
      if (now - quotaWindowStart.current >= 60 * 60 * 1000) {
        quotaWindowStart.current = now;
        setTextQuotaUsed(0);
        setImgQuotaUsed(0);
      } else if (textQuotaUsed >= settings.textQuotaCap) {
        throw new Error('Hourly text quota reached.');
      }
      if (cooldownSec > 0 && now - lastAiCall.current < cooldownSec * 1000) {
        throw new Error(`Please wait ${cooldownSec}s cooldown.`);
      }
      lastAiCall.current = now;
      if (cooldownSec > 0) setCooldownLeft(cooldownSec);
      setTextQuotaUsed((q) => q + 1);

      const payload = {
        model: settings.apiMode === 'proxy' ? settings.geminiModel : undefined,
        contents: [
          ...history.map((m) => ({
            role: m.role === 'user' ? 'user' : 'model',
            parts: [{ text: String(m.text || '').slice(0, LIMITS.CHAT_MAX_CHARS) }],
          })),
          { role: 'user', parts: [{ text: String(prompt || '').slice(0, LIMITS.CHAT_MAX_CHARS) }] },
        ],
        generationConfig: {
          temperature: Number(settings.temperature ?? 0.85),
          maxOutputTokens: Number(settings.maxTokens ?? 512),
        },
        systemInstruction: { parts: [{ text: systemInstruction || 'You are ROYAL AI Omni-Studio.' }] },
      };

      const oaMsgs = [
        { role: 'system', content: systemInstruction || 'You are ROYAL AI Omni-Studio.' },
        ...history.map((m) => ({
          role: m.role === 'user' ? 'user' : 'assistant',
          content: String(m.text || '').slice(0, LIMITS.CHAT_MAX_CHARS),
        })),
        { role: 'user', content: String(prompt || '').slice(0, LIMITS.CHAT_MAX_CHARS) },
      ];
      const oaBody = (model) => JSON.stringify({
        model,
        messages: oaMsgs,
        temperature: Number(settings.temperature ?? 0.85),
        max_tokens: Number(settings.maxTokens ?? 512),
      });

      const activeGemini = (apiKeys.geminiKey || sessionKey || '').trim();
      const attempts = [];
      if (activeGemini) {
        attempts.push({
          label: `Gemini (${settings.geminiModel || 'gemini-2.5-flash'})`,
          run: async () => {
            const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(settings.geminiModel || 'gemini-2.5-flash')}:generateContent?key=${encodeURIComponent(activeGemini)}`;
            const data = await fetchJsonWithTimeout(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }, signal);
            return data?.candidates?.[0]?.content?.parts?.[0]?.text || data?.text || '';
          },
        });
      }
      if (apiKeys.groqKey) {
        attempts.push({
          label: 'Groq (llama-3.3-70b)',
          run: async () => {
            const data = await fetchJsonWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKeys.groqKey}` },
              body: oaBody('llama-3.3-70b-versatile'),
            }, signal);
            return data?.choices?.[0]?.message?.content || '';
          },
        });
      }
      if (apiKeys.openrouterKey) {
        attempts.push({
          label: 'OpenRouter',
          run: async () => {
            const data = await fetchJsonWithTimeout('https://openrouter.ai/api/v1/chat/completions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKeys.openrouterKey}` },
              body: oaBody('meta-llama/llama-3.3-70b-instruct:free'),
            }, signal);
            return data?.choices?.[0]?.message?.content || '';
          },
        });
      }
      if (apiKeys.openaiKey) {
        attempts.push({
          label: 'OpenAI (gpt-4o-mini)',
          run: async () => {
            const data = await fetchJsonWithTimeout('https://api.openai.com/v1/chat/completions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKeys.openaiKey}` },
              body: oaBody('gpt-4o-mini'),
            }, signal);
            return data?.choices?.[0]?.message?.content || '';
          },
        });
      }
      if (settings.apiMode === 'proxy' || !attempts.length) {
        attempts.push({
          label: `Proxy (${settings.geminiModel})`,
          run: async () => {
            const endpoint = resolveAiEndpoint(settings, sessionKey, { wantsImage: false });
            const data = await fetchJsonWithTimeout(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }, signal);
            return data?.candidates?.[0]?.content?.parts?.[0]?.text || data?.text || '';
          },
        });
      }

      let lastErr = null;
      for (const att of attempts) {
        try {
          const text = await att.run();
          if (!text) throw new Error('Empty AI response.');
          logDev('AI', `Live reply via ${att.label} (${text.length} chars)`);
          return { text, engine: att.label };
        } catch (err) {
          if (err?.name === 'AbortError') throw err;
          lastErr = err;
          logDev('AI', `${att.label} failed: ${err.message}`, 'warn');
        }
      }

      if (settings.enableOfflineDemoAI !== false) {
        const fallbackText = generateOfflineReply({
          userMessage: userMessageText || prompt,
          settings,
        });
        return { text: fallbackText, engine: 'Offline Assistant' };
      }
      throw lastErr || new Error('All AI providers failed.');
    },
    [settings, sessionKey, apiKeys, textQuotaUsed, logDev]
  );

  const runImageAI = useCallback(
    async ({ prompt, aspectRatio = '1:1' }) => {
      const now = Date.now();
      if (now - quotaWindowStart.current >= 60 * 60 * 1000) {
        quotaWindowStart.current = now;
        setTextQuotaUsed(0);
        setImgQuotaUsed(0);
      } else if (imgQuotaUsed >= settings.imageQuotaCap) {
        throw new Error('Hourly image quota reached.');
      }
      setImgQuotaUsed((q) => q + 1);
      const payload = {
        mode: 'image',
        model: settings.apiMode === 'proxy' ? settings.imageModel : undefined,
        contents: [
          { role: 'user', parts: [{ text: String(prompt || '').slice(0, LIMITS.IMAGE_MAX_CHARS) }] },
        ],
        generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio } },
      };
      const endpoint = resolveAiEndpoint(settings, sessionKey, { wantsImage: true });
      const data = await fetchJsonWithTimeout(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const part = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
      if (!part?.inlineData?.data) throw new Error('No image returned.');
      return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
    },
    [settings, sessionKey, imgQuotaUsed]
  );

  const handleClearChatsOnly = async () => {
    setChatsMap({});
    const existing = await idbGetAll('chats');
    for (const r of existing) await idbDelete('chats', r.key);
    addToast('Chat cache cleared.');
  };

  const handleReorderStoryboard = async (fromIdx, toIdx) => {
    if (toIdx < 0 || toIdx >= storyboards.length) return;
    const copy = [...storyboards];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    const reindexed = copy.map((f, i) => ({ ...f, order: i }));
    setStoryboards(reindexed);
    for (const f of reindexed) await idbPut('storyboards', f);
  };

  const handlePushCloud = async () => {
    if (!cloudUser || !firebaseDb) return;
    try {
      await setDoc(doc(firebaseDb, 'users', cloudUser.uid, 'royal_vault', 'snapshot'), {
        starNodes,
        updatedAt: Date.now(),
      });
      const ts = Date.now();
      setLastSync(ts);
      saveLS(STORAGE_KEYS.LAST_SYNC, ts);
      addToast('Vault pushed to Firestore!');
    } catch (e) {
      addToast(e.message, 'error');
    }
  };

  const handlePullCloud = async () => {
    if (!cloudUser || !firebaseDb) return;
    try {
      const snap = await getDoc(doc(firebaseDb, 'users', cloudUser.uid, 'royal_vault', 'snapshot'));
      if (!snap.exists()) return addToast('No cloud backup found yet.');
      const d = snap.data();
      if (Array.isArray(d.starNodes)) {
        for (const n of d.starNodes) await idbPut('starNodes', n);
        setStarNodes(d.starNodes);
      }
      addToast('Vault restored from cloud!');
    } catch (e) {
      addToast(e.message, 'error');
    }
  };

  const handleExportBackup = () => {
    const payload = {
      version: '18.0',
      starNodes,
      storyboards,
      gallery,
      chatsMap,
      exportedAt: Date.now(),
    };
    setExportReq({
      kind: 'data',
      title: 'Full Vault Backup',
      filename: 'royal-ai-v18-backup.json',
      mimeType: 'application/json',
      data: payload,
    });
  };

  const handleImportBackup = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.json') || file.size > LIMITS.BACKUP_MAX_BYTES) {
      return addToast('Must be .json <= 2 MB', 'error');
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        let parsed = JSON.parse(String(reader.result || ''));
        if (parsed?.royal_encrypted) {
          const pw = window.prompt('Enter password to decrypt this backup:');
          if (!pw) return addToast('Decryption canceled.', 'error');
          parsed = await decryptExportPayload(parsed, pw);
        }
        const safe = stripDangerousKeys(parsed);
        if (Array.isArray(safe.starNodes)) {
          const cleanNodes = safe.starNodes.slice(0, 50).filter((n) => n?.id && n?.name);
          for (const n of cleanNodes) await idbPut('starNodes', n);
          if (cleanNodes.length) setStarNodes(cleanNodes);
        }
        if (Array.isArray(safe.storyboards)) {
          const cleanSb = safe.storyboards
            .slice(0, 60)
            .filter((f) => f?.id && isSafeImgSrc(f?.image));
          for (const f of cleanSb) await idbPut('storyboards', f);
          setStoryboards(cleanSb);
        }
        if (Array.isArray(safe.gallery)) {
          const cleanGal = safe.gallery
            .slice(0, 80)
            .filter((g) => g?.id && isSafeImgSrc(g?.url));
          for (const g of cleanGal) await idbPut('gallery', g);
          setGallery(cleanGal);
        }
        if (safe.chatsMap && typeof safe.chatsMap === 'object') {
          const nextCm = {};
          for (const [k, msgs] of Object.entries(safe.chatsMap)) {
            if (Array.isArray(msgs)) {
              nextCm[k] = msgs;
              await idbPut('chats', { key: k, messages: msgs });
            }
          }
          setChatsMap(nextCm);
        }
        addToast('Safe backup imported (Lock Gate untouched).');
      } catch {
        addToast('Invalid backup JSON.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleWipeAll = async () => {
    if (wipeConfirmText !== 'WIPE') return addToast('Type WIPE to confirm.', 'error');
    await idbClearAll();
    localStorage.clear();
    setChatsMap({});
    setGallery([]);
    setStoryboards([]);
    setStarNodes(DEFAULT_STAR_NODES);
    clearAllRamSecrets();
    setSettings(DEFAULT_SETTINGS);
    setDevLogs([]);
    setRecentMoments([]);
    setGuestBypass(false);
    setAuthTick((t) => t + 1);
    setLocked(false);
    setPinSetupOpen(false);
    setWipeOpen(false);
    setWipeConfirmText('');
    addToast('All local data wiped.');
  };

  const currentTitle = ALL_NAV.find((i) => i.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen studio-shell-bg text-zinc-100 flex flex-col lg:flex-row font-sans antialiased overflow-x-hidden">
      <aside
        className={`hidden lg:flex lg:sticky lg:top-0 lg:h-screen flex-col border-r border-white/[0.08] shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[70px]' : 'w-[244px]'
        }`}
        style={{ backgroundColor: 'color-mix(in srgb, var(--bg-panel) 94%, transparent)' }}
      >
        <div className="h-14 px-4 flex items-center justify-between border-b border-white/[0.08]">
          {!collapsed && (
            <div className="flex items-center gap-2.5">
              <img
                src="/icon-512.png"
                alt="ROYAL AI"
                className="w-7 h-7 rounded-lg object-cover border border-[#D4AF37]/40 shadow"
              />
              <div>
                <div className="text-xs font-bold tracking-wide font-display">ROYAL AI</div>
                <div className="text-[9px] font-mono text-zinc-500">PRO OMNI-STUDIO v18</div>
              </div>
            </div>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-1.5 rounded hover:bg-white/[0.06] text-zinc-400 mx-auto"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>
        <nav className="flex-1 p-3 space-y-4 overflow-y-auto">
          {NAV_GROUPS.map((g) => (
            <div key={g.group} className="space-y-1">
              {!collapsed && (
                <div className="px-2.5 text-[9px] font-mono tracking-[0.18em] text-zinc-500">
                  {g.group}
                </div>
              )}
              {g.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`relative w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition ${
                      active
                        ? 'bg-[#161B2A] border border-white/[0.09] shadow-sm'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.03]'
                    }`}
                    style={active ? { color: 'var(--accent-gold)' } : undefined}
                  >
                    {active && (
                      <span
                        className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r"
                        style={{ backgroundColor: 'var(--accent-gold)' }}
                      />
                    )}
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {!collapsed && (
          <div className="p-3 border-t border-white/[0.08] space-y-2 text-[10px] font-mono">
            <div className="p-2.5 rounded-xl bg-[#0D101B] border border-white/[0.07] space-y-1.5">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {activeColabOnline ? 'Colab GPU' : 'Studio Ready'}
                </span>
                <span className="text-sky-400">{dbUsageMB} MB</span>
              </div>
              <div className="flex items-center justify-between text-zinc-500">
                <span>Quota</span>
                <span className="text-zinc-300 tabular-nums">
                  {settings.textQuotaCap - textQuotaUsed}T · {settings.imageQuotaCap - imgQuotaUsed}I
                </span>
              </div>
            </div>
          </div>
        )}
      </aside>

      {mobileDrawer && (
        <div
          onClick={() => setMobileDrawer(false)}
          className="fixed inset-0 z-50 bg-black/75 lg:hidden"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-64 h-full bg-[#0B0D14] border-r border-white/[0.1] p-4 space-y-4 overflow-y-auto"
          >
            <div className="flex justify-between items-center pb-2 border-b border-white/[0.08]">
              <div className="flex items-center gap-2">
                <img src="/icon-512.png" alt="ROYAL AI" className="w-6 h-6 rounded" />
                <span className="text-sm font-bold text-[#D4AF37] font-display">ROYAL AI v18</span>
              </div>
              <button onClick={() => setMobileDrawer(false)}>
                <X className="w-4 h-4 text-zinc-400" />
              </button>
            </div>
            {NAV_GROUPS.map((g) => (
              <div key={g.group} className="space-y-1">
                <div className="px-2 text-[9px] font-mono text-zinc-500">{g.group}</div>
                {g.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileDrawer(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs ${
                        activeTab === item.id ? 'bg-[#161B2A] text-[#D4AF37]' : 'text-zinc-400'
                      }`}
                    >
                      <Icon className="w-4 h-4" /> {item.label}
                    </button>
                  );
                })}
              </div>
            ))}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 pb-16 lg:pb-0">
        <header
          className="h-14 px-3 sm:px-5 backdrop-blur border-b border-white/[0.08] sticky top-0 z-30 flex items-center justify-between gap-2"
          style={{ backgroundColor: 'color-mix(in srgb, var(--bg-panel) 90%, transparent)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => setMobileDrawer(true)}
              className="lg:hidden p-1.5 rounded-lg bg-[#161B2A]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-sm font-semibold truncate font-display">{currentTitle}</h1>
            {settings.stealthMode && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-pink-500/15 border border-pink-500/30 text-[10px] font-mono text-pink-300">
                <EyeOff className="w-3 h-3" /> Stealth
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setSettings((p) => ({ ...p, stealthMode: !p.stealthMode }))}
              title="Toggle Stealth Blur (Shift+Esc)"
              className={`p-2 rounded-lg border transition ${
                settings.stealthMode
                  ? 'bg-pink-500/20 border-pink-500/40 text-pink-300'
                  : 'bg-[#10131E] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setCmdOpen(true)}
              className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#10131E] border border-white/[0.08] text-[10px] font-mono text-zinc-400 hover:text-zinc-200"
            >
              <Search className="w-3 h-3" /> ⌘K
            </button>
            <button
              onClick={() => setAuthOpen(true)}
              title={cloudUser ? cloudUser.email || 'Google Account' : 'Sign in with Google'}
              className={`flex items-center gap-1.5 rounded-full border transition text-[11px] font-medium ${
                cloudUser
                  ? 'pl-1 pr-2.5 py-1 bg-emerald-500/10 border-emerald-500/35 text-emerald-200 hover:bg-emerald-500/20'
                  : 'px-2.5 py-1.5 bg-white hover:bg-zinc-100 border-white/20 text-zinc-900 font-semibold'
              }`}
            >
              {cloudUser ? (
                <>
                  {cloudUser.photoURL && isSafeImgSrc(cloudUser.photoURL) ? (
                    <img
                      src={cloudUser.photoURL}
                      alt={cloudUser.displayName || 'User'}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover"
                    />
                  ) : (
                    <GoogleLogo className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline max-w-[84px] truncate">
                    {(cloudUser.displayName || cloudUser.email || 'Account').split(' ')[0]}
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                </>
              ) : (
                <>
                  <GoogleLogo className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign in</span>
                </>
              )}
            </button>
            <button
              onClick={() => (settings.pinHash ? lockVaultNow() : setPinSetupOpen(true))}
              className="p-2 rounded-lg bg-[#10131E] border border-white/[0.08]"
              style={{ color: 'var(--accent-gold)' }}
              title="Lock Vault"
            >
              {settings.pinHash ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-5 max-w-[1440px] w-full mx-auto">
          {activeTab === 'home' && (
            <DashboardModule
              chats={chatsMap}
              gallery={gallery}
              storyboards={storyboards}
              starNodes={starNodes}
              storageMB={dbUsageMB}
              settings={{ ...settings, recentMoments }}
              authUser={cloudUser}
              onNavigate={setActiveTab}
              onOpenAuth={() => setAuthOpen(true)}
              onExportBackup={handleExportBackup}
              onOpenPrivacy={() => setPrivacyOpen(true)}
            />
          )}

          {activeTab === 'chat' && (
            <AIChatModule
              chats={chatsMap}
              settings={settings}
              voices={voices}
              onSaveThread={async (key, msgs) => {
                setChatsMap((p) => ({ ...p, [key]: msgs }));
                if (!settings.incognitoChat) {
                  await idbPut('chats', { key, messages: msgs });
                }
                const lastMsg = msgs[msgs.length - 1];
                if (lastMsg?.role === 'model' && !settings.incognitoChat) {
                  logMoment('AI replied in chat', '#38BDF8');
                }
              }}
              onToggleStealth={() =>
                setSettings((p) => ({ ...p, stealthMode: !p.stealthMode }))
              }
              runTextAI={runTextAI}
              addToast={addToast}
            />
          )}

          {activeTab === 'studio' && (
            <DonghuaStudioModule
              storyboards={storyboards}
              settings={settings}
              colabToken={colabToken}
              onRequestExport={setExportReq}
              onSaveStoryboard={async (f) => {
                await idbPut('storyboards', f);
                setStoryboards((p) => [...p, f]);
                logMoment('Saved storyboard frame', '#6366F1');
              }}
              onUpdateStoryboard={async (f) => {
                await idbPut('storyboards', f);
                setStoryboards((p) => p.map((x) => (x.id === f.id ? f : x)));
              }}
              onReorderStoryboard={handleReorderStoryboard}
              onDeleteStoryboard={async (id) => {
                await idbDelete('storyboards', id);
                setStoryboards((p) => p.filter((x) => x.id !== id));
              }}
              onSaveGallery={async (g) => {
                await idbPut('gallery', g);
                setGallery((p) => [g, ...p]);
                logMoment('Saved render to Gallery', '#D4AF37');
              }}
              runTextAI={runTextAI}
              runImageAI={runImageAI}
              addToast={addToast}
            />
          )}

          {activeTab === 'starmap' && (
            <StarMapModule
              starNodes={starNodes}
              onSaveNode={async (n) => {
                await idbPut('starNodes', n);
                setStarNodes((p) => [...p, n]);
              }}
              onDeleteNode={async (id) => {
                await idbDelete('starNodes', id);
                setStarNodes((p) => p.filter((x) => x.id !== id));
              }}
              addToast={addToast}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsModule
              activeTab={activeTab}
              settings={settings}
              setSettings={setSettings}
              chatsMap={chatsMap}
              gallery={gallery}
              storyboards={storyboards}
              dbUsageMB={dbUsageMB}
              devLogs={devLogs}
              onClearDevLogs={() => setDevLogs([])}
              onPinSetup={() => setPinSetupOpen(true)}
              onLockVault={lockVaultNow}
              onClearChatsOnly={handleClearChatsOnly}
              onClearRamSecrets={() => {
                clearAllRamSecrets();
                addToast('RAM API keys & Colab tokens wiped.');
              }}
              onRequestExport={setExportReq}
              onOpenWipe={() => setWipeOpen(true)}
              onOpenPrivacy={() => setPrivacyOpen(true)}
              addToast={addToast}
            />
          )}

          {activeTab === 'cloud' && (
            <CloudHubModule
              settings={settings}
              setSettings={setSettings}
              sessionKey={sessionKey}
              setSessionKey={setSessionKey}
              colabToken={colabToken}
              setColabToken={setColabToken}
              apiKeys={apiKeys}
              vaultMeta={vaultMeta}
              onSaveApiKeys={handleSaveCloudApiKeys}
              onUnlockApiKeys={handleUnlockCloudApiKeys}
              onDeleteApiKeys={handleDeleteCloudApiKeys}
              nodes={nodes}
              setNodes={setNodes}
              cloudUser={cloudUser}
              lastSync={lastSync}
              onPushCloud={handlePushCloud}
              onPullCloud={handlePullCloud}
              onOpenAuth={() => setAuthOpen(true)}
              onShowScript={() => setColabScriptOpen(true)}
              addToast={addToast}
            />
          )}

          {activeTab === 'shield' && (
            <GameTurboShieldModule settings={settings} sessionKey={sessionKey} />
          )}

          {activeTab === 'vault' && (
            <GalleryVaultModule
              gallery={gallery}
              onDeleteGallery={async (id) => {
                await idbDelete('gallery', id);
                setGallery((p) => p.filter((x) => x.id !== id));
              }}
              settings={settings}
              setSettings={setSettings}
              dbUsageMB={dbUsageMB}
              onPinSetup={() => setPinSetupOpen(true)}
              onLock={lockVaultNow}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onOpenWipe={() => setWipeOpen(true)}
              onOpenPrivacy={() => setPrivacyOpen(true)}
              addToast={addToast}
            />
          )}
        </main>
      </div>

      {/* Floating Developer Debug Overlay */}
      {settings.showDebugOverlay && (
        <div className="fixed top-16 right-4 z-40 px-3 py-1.5 rounded-lg bg-black/85 border border-sky-500/40 font-mono text-[10px] text-sky-300 pointer-events-none space-x-2 shadow-xl">
          <span>FPS:{debugFps}</span>
          <span>TAB:{activeTab}</span>
          <span>MSGS:{totalMessages}</span>
          <span>DB:{dbUsageMB}MB</span>
        </div>
      )}

      <nav className="safe-bottom-nav lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0B0D14]/95 backdrop-blur border-t border-white/[0.08] px-1 py-1.5 flex justify-around">
        {[
          { id: 'home', label: 'Home', icon: Home },
          { id: 'chat', label: 'Chat', icon: MessageSquare },
          { id: 'studio', label: 'Studio', icon: Layers },
          { id: 'settings', label: 'Settings', icon: Sliders },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] ${
                activeTab === item.id ? 'text-[#D4AF37]' : 'text-zinc-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          onClick={() => setMobileDrawer(true)}
          className="flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] text-zinc-500"
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>

      {(locked || pinSetupOpen) && (
        <HardenedLockGate
          mode={pinSetupOpen ? 'setup' : 'verify'}
          pinHash={settings.pinHash}
          pinSalt={settings.pinSalt}
          onUnlock={() => setLocked(false)}
          onCreatePin={(h, s) => {
            setSettings((p) => ({ ...p, pinHash: h, pinSalt: s, lockEnabled: true }));
            setPinSetupOpen(false);
            setLocked(false);
            addToast('6-Digit PIN Enabled.');
          }}
          onRemovePin={() => {
            setSettings((p) => ({ ...p, pinHash: null, pinSalt: null, lockEnabled: false }));
            setPinSetupOpen(false);
            addToast('Vault PIN removed.');
          }}
          onCancel={() => setPinSetupOpen(false)}
        />
      )}

      {colabScriptOpen && (
        <div
          onClick={() => setColabScriptOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-2xl rounded-2xl bg-[#10131E] border border-white/[0.1] overflow-hidden"
          >
            <div className="px-4 py-3 bg-[#0B0D14] flex justify-between items-center border-b border-white/[0.08]">
              <span className="text-xs font-semibold text-[#D4AF37]">
                Colab FastAPI + Cloudflare Tunnel Script
              </span>
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(COLAB_PYTHON_SCRIPT);
                  addToast('Copied Python script!');
                }}
                className="px-3 py-1 rounded bg-[#D4AF37] text-[#05060A] text-xs font-semibold"
              >
                Copy
              </button>
            </div>
            <pre className="p-4 text-[11px] font-mono text-zinc-300 overflow-auto max-h-[60vh]">
              {COLAB_PYTHON_SCRIPT}
            </pre>
          </div>
        </div>
      )}

      {wipeOpen && (
        <div
          onClick={() => setWipeOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-sm rounded-2xl bg-[#10131E] border border-rose-500/30 p-5 space-y-3 text-xs"
          >
            <div className="text-sm font-semibold text-rose-400">Confirm Total Data Wipe</div>
            <p className="text-zinc-400">
              Type <span className="font-mono text-zinc-100">WIPE</span> below to permanently delete
              all IndexedDB stores, local settings, and RAM secrets.
            </p>
            <input
              value={wipeConfirmText}
              onChange={(e) => setWipeConfirmText(e.target.value)}
              placeholder="Type WIPE"
              className="w-full bg-[#0B0D14] border border-white/[0.1] rounded-lg px-3 py-2 font-mono"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setWipeOpen(false)}
                className="px-3 py-1.5 rounded bg-[#161B2A]"
              >
                Cancel
              </button>
              <button
                onClick={handleWipeAll}
                className="px-3 py-1.5 rounded bg-rose-600 text-white font-semibold"
              >
                Wipe Everything
              </button>
            </div>
          </div>
        </div>
      )}

      {privacyOpen && (
        <div
          onClick={() => setPrivacyOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-md rounded-2xl bg-[#10131E] border border-white/[0.1] p-5 space-y-3 text-xs text-zinc-300"
          >
            <h3 className="text-sm font-semibold text-zinc-100">Privacy Policy &amp; Terms</h3>
            <p>
              All chats, gallery renders, and storyboards are stored locally in IndexedDB
              (<code>royal_ai_hub_v18</code>). Session API keys and Colab tokens remain strictly in
              RAM and clear automatically on refresh or vault lock. Passcodes use salted SHA-256 via
              Web Crypto API.
            </p>
            <button
              onClick={() => setPrivacyOpen(false)}
              className="px-4 py-1.5 rounded bg-[#D4AF37] text-[#05060A] font-semibold"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {cmdOpen && (
        <div
          onClick={() => {
            setCmdOpen(false);
            setCmdQuery('');
          }}
          className="fixed inset-0 z-50 bg-black/75 flex items-start justify-center pt-16 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-md rounded-2xl bg-[#10131E] border border-white/[0.1] overflow-hidden shadow-2xl"
          >
            <div className="px-3.5 py-2.5 border-b border-white/[0.08] flex items-center gap-2">
              <Search className="w-4 h-4 text-zinc-500" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Search tabs or actions..."
                className="flex-1 bg-transparent text-xs text-zinc-100 focus:outline-none focus:ring-0"
              />
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {ALL_NAV.filter(
                (item) =>
                  !cmdQuery.trim() ||
                  item.label.toLowerCase().includes(cmdQuery.trim().toLowerCase())
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setCmdOpen(false);
                      setCmdQuery('');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[#161B2A] text-xs"
                  >
                    <Icon className="w-4 h-4 text-[#D4AF37]" /> {item.label}
                  </button>
                );
              })}
              <button
                onClick={() => {
                  setAuthOpen(true);
                  setCmdOpen(false);
                  setCmdQuery('');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[#161B2A] text-xs text-sky-300"
              >
                <GoogleLogo className="w-4 h-4" /> Google Account &amp; Cloud Sync
              </button>
              <button
                onClick={() => {
                  setSettings((p) => ({ ...p, stealthMode: !p.stealthMode }));
                  setCmdOpen(false);
                  setCmdQuery('');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[#161B2A] text-xs text-pink-300"
              >
                <EyeOff className="w-4 h-4" /> Toggle Stealth Blur ({settings.stealthMode ? 'ON' : 'OFF'})
              </button>
            </div>
          </div>
        </div>
      )}

      <SecureExportModal
        request={exportReq}
        settings={settings}
        onClose={() => setExportReq(null)}
        addToast={addToast}
      />

      {(authOpen || (settings.requireGoogleLogin && !cloudUser && !guestBypass)) && (
        <GoogleAuthModal
          cloudUser={cloudUser}
          onAuthChanged={(user, nextMeta) => {
            if (nextMeta) setAuthTick((t) => t + 1);
            setCloudUser(user || null);
            if (user) setGuestBypass(false);
          }}
          lastSync={lastSync}
          settings={settings}
          setSettings={setSettings}
          onPushCloud={handlePushCloud}
          onPullCloud={handlePullCloud}
          onClose={() => {
            setAuthOpen(false);
            if (settings.requireGoogleLogin && !cloudUser) setGuestBypass(true);
          }}
          addToast={addToast}
          isGate={Boolean(settings.requireGoogleLogin && !cloudUser && !guestBypass && !authOpen)}
        />
      )}

      {toast && (
        <div
          className={`animate-toast-in fixed bottom-20 lg:bottom-5 right-4 z-50 px-3.5 py-2 rounded-lg border text-xs shadow-xl ${
            toast.type === 'error'
              ? 'bg-rose-950 border-rose-500/40 text-rose-200'
              : 'bg-[#10131E] border-white/[0.12] text-zinc-100'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
