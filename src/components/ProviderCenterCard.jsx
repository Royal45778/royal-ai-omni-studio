import React, { useMemo, useState } from 'react';
import {
  Cpu, Eye, EyeOff, Save, Zap, CheckCircle2, XCircle, AlertTriangle,
  ExternalLink, Server, Sparkles, Clock,
} from 'lucide-react';
import {
  CLIENT_PROVIDERS, GEMINI_IMAGE_MODELS, detectProviderFromKey, getClientProvider, resolveBackendBase,
} from '../lib/aiClient.js';

export function ProviderCenterCard({
  settings,
  setSettings,
  ramApiKey,
  setRamApiKey,
  aiStatus,
  onTestConnection,
  addToast,
}) {
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [customModel, setCustomModel] = useState('');
  const [lastTestReply, setLastTestReply] = useState(null);

  const [draft, setDraft] = useState(() => ({
    aiProvider: settings.aiProvider || 'gemini',
    aiModel: settings.aiModel || settings.geminiModel || 'gemini-2.5-flash',
    imageModel: settings.imageModel || 'gemini-3.1-flash-image',
    aiBaseUrl: settings.aiBaseUrl || '',
    backendUrl: settings.backendUrl || '',
    temperature: Number(settings.temperature ?? 0.7),
    maxTokens: Number(settings.maxTokens ?? 512),
    enableOfflineDemoAI: settings.enableOfflineDemoAI !== false,
    autoDetectImageIntent: settings.autoDetectImageIntent !== false,
    studioAutoSaveGallery: settings.studioAutoSaveGallery !== false,
  }));

  const providerMeta = useMemo(() => getClientProvider(draft.aiProvider), [draft.aiProvider]);
  const isCustomModel = !providerMeta.models.includes(draft.aiModel);
  const effectiveBackend = resolveBackendBase({ backendUrl: draft.backendUrl });
  const isDirectMode = !effectiveBackend;
  const hasRamKey = Boolean(String(ramApiKey || '').trim());

  const handleProviderChange = (nextId) => {
    const nextMeta = getClientProvider(nextId);
    setDraft((prev) => ({
      ...prev,
      aiProvider: nextMeta.id,
      aiModel: nextMeta.defaultModel,
      aiBaseUrl: '',
    }));
    setCustomModel('');
  };

  const handleKeyInput = (val) => {
    setRamApiKey(val);
    const detected = detectProviderFromKey(val);
    if (detected && detected !== draft.aiProvider) {
      const nextMeta = getClientProvider(detected);
      setDraft((prev) => ({
        ...prev,
        aiProvider: nextMeta.id,
        aiModel: nextMeta.defaultModel,
        aiBaseUrl: '',
      }));
      setCustomModel('');
      addToast?.(`Auto-selected ${nextMeta.label} from key prefix!`);
    }
  };

  const handleSave = () => {
    const finalModel =
      (isCustomModel ? customModel || draft.aiModel : draft.aiModel).trim() || providerMeta.defaultModel;
    const cleanBackend = draft.backendUrl.trim().replace(/\/+$/, '');
    const cleanBase = draft.aiBaseUrl.trim().replace(/\/+$/, '');
    const temp = Math.min(2, Math.max(0, Number(draft.temperature) || 0.7));
    const maxTok = Math.min(4096, Math.max(32, Math.round(Number(draft.maxTokens) || 512)));

    setSettings((prev) => ({
      ...prev,
      aiProvider: draft.aiProvider,
      aiModel: finalModel,
      geminiModel: draft.aiProvider === 'gemini' ? finalModel : prev.geminiModel,
      imageModel: draft.imageModel,
      aiBaseUrl: cleanBase,
      backendUrl: cleanBackend,
      temperature: temp,
      maxTokens: maxTok,
      enableOfflineDemoAI: draft.enableOfflineDemoAI,
      autoDetectImageIntent: draft.autoDetectImageIntent,
      studioAutoSaveGallery: draft.studioAutoSaveGallery,
    }));
    setDraft((prev) => ({
      ...prev,
      aiModel: finalModel,
      backendUrl: cleanBackend,
      aiBaseUrl: cleanBase,
      temperature: temp,
      maxTokens: maxTok,
    }));
    addToast?.(
      cleanBackend
        ? 'Saved! Using custom Backend Proxy mode.'
        : 'Saved! Using Direct Browser mode (API key stays RAM-only).'
    );
  };

  const handleTest = async () => {
    handleSave();
    setTesting(true);
    setLastTestReply(null);
    try {
      const res = await onTestConnection?.({
        provider: draft.aiProvider,
        model: (isCustomModel ? customModel || draft.aiModel : draft.aiModel).trim() || providerMeta.defaultModel,
        baseUrl: draft.aiBaseUrl.trim(),
        backendUrl: draft.backendUrl.trim().replace(/\/+$/, ''),
        temperature: Number(draft.temperature ?? 0.7),
        maxTokens: Number(draft.maxTokens ?? 512),
      });
      if (res) setLastTestReply(res);
    } finally {
      setTesting(false);
    }
  };

  const statusTone =
    aiStatus?.state === 'online'
      ? { label: 'ONLINE AI', cls: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300', Icon: CheckCircle2 }
      : aiStatus?.state === 'error'
        ? { label: 'CONNECTION ERROR', cls: 'bg-rose-500/15 border-rose-400/40 text-rose-300', Icon: XCircle }
        : aiStatus?.state === 'checking'
          ? { label: 'CHECKING…', cls: 'bg-sky-500/15 border-sky-400/40 text-sky-300', Icon: Zap }
          : isDirectMode && hasRamKey
            ? { label: 'DIRECT READY', cls: 'bg-[#D4AF37]/15 border-[#D4AF37]/40 text-[#D4AF37]', Icon: Sparkles }
            : { label: 'OFFLINE / KEY NEEDED', cls: 'bg-amber-500/15 border-amber-400/40 text-amber-300', Icon: AlertTriangle };

  const StatusIcon = statusTone.Icon;
  const showErrorBox =
    aiStatus?.state === 'error' &&
    !(isDirectMode && hasRamKey && aiStatus?.errorCode === 'NO_BACKEND_URL');

  return (
    <div className="royal-glass p-4 sm:p-5 rounded-2xl border border-[#D4AF37]/30 space-y-4 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="text-sm font-bold font-display text-[#D4AF37] flex items-center gap-2">
            <Cpu className="w-4 h-4" /> ROYAL AI PROVIDER CENTER
          </div>
          <p className="text-[11px] text-zinc-400 max-w-2xl leading-relaxed">
            Works <strong className="text-zinc-200">100% directly from GitHub Pages</strong> when Backend API Base URL is empty.
            API keys stay <strong className="text-zinc-200">RAM-only</strong> (never saved in localStorage or Firestore).
          </p>
        </div>

        <span
          className={`px-2.5 py-1 rounded-full border text-[10px] font-mono font-semibold flex items-center gap-1.5 shrink-0 ${statusTone.cls}`}
        >
          <StatusIcon className="w-3.5 h-3.5" /> {statusTone.label}
        </span>
      </div>

      {/* Mode Banner (non-blocking) */}
      <div
        className={`p-3 rounded-xl border text-[11px] flex items-start gap-2 ${
          isDirectMode
            ? hasRamKey
              ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
              : 'bg-[#D4AF37]/10 border-[#D4AF37]/30 text-zinc-200'
            : 'bg-sky-500/10 border-sky-400/30 text-sky-200'
        }`}
      >
        <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
        <div>
          {isDirectMode ? (
            hasRamKey ? (
              <>
                <strong>Direct Browser Mode active</strong> — requests go straight to{' '}
                <code>{draft.aiBaseUrl.trim() || providerMeta.defaultBaseUrl}</code> via HTTPS{' '}
                <code>fetch()</code>. No backend server required.
              </>
            ) : (
              <>
                <strong>Direct Browser Mode</strong> — leave Backend API Base URL blank, paste your{' '}
                <strong>{providerMeta.label}</strong> key below, and tap <strong>Test Connection</strong> to chat live from GitHub Pages.
              </>
            )
          ) : (
            <>
              <strong>Backend Proxy Mode active</strong> — requests route through{' '}
              <code>{effectiveBackend}/api/ai/chat</code>.
            </>
          )}
        </div>
      </div>

      {/* Main Form Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Provider */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-medium text-zinc-300">AI Provider</label>
          <select
            value={draft.aiProvider}
            onChange={(e) => handleProviderChange(e.target.value)}
            className="w-full min-h-[42px] bg-[#05060A] border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-zinc-100"
          >
            {CLIENT_PROVIDERS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </div>

        {/* Model */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-medium text-zinc-300">Model Selection</label>
          <select
            value={isCustomModel ? '__custom__' : draft.aiModel}
            onChange={(e) => {
              if (e.target.value === '__custom__') {
                setCustomModel(isCustomModel ? draft.aiModel : '');
                setDraft((p) => ({ ...p, aiModel: '__custom__' }));
              } else {
                setCustomModel('');
                setDraft((p) => ({ ...p, aiModel: e.target.value }));
              }
            }}
            className="w-full min-h-[42px] bg-[#05060A] border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-zinc-100"
          >
            {providerMeta.models.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
            <option value="__custom__">Custom model ID…</option>
          </select>
          {isCustomModel && (
            <input
              value={customModel || (draft.aiModel === '__custom__' ? '' : draft.aiModel)}
              onChange={(e) => {
                setCustomModel(e.target.value);
                setDraft((p) => ({ ...p, aiModel: e.target.value || '__custom__' }));
              }}
              placeholder="e.g. gemini-2.5-flash or gpt-4.1-mini"
              className="w-full min-h-[40px] bg-[#05060A] border border-white/[0.1] rounded-lg px-3 py-1.5 text-xs font-mono text-zinc-100"
            />
          )}
        </div>

        {/* API Key (RAM-only) */}
        <div className="space-y-1.5 md:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-[11px] font-medium text-zinc-300">
              API Key <span className="text-[10px] font-mono text-emerald-400">(RAM-only · never saved to storage/DB)</span>
            </label>
            {providerMeta.docsUrl && (
              <a
                href={providerMeta.docsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] text-sky-400 hover:underline flex items-center gap-1"
              >
                Get {providerMeta.id} key <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          <div className="flex gap-2">
            <input
              type={showKey ? 'text' : 'password'}
              value={ramApiKey}
              onChange={(e) => handleKeyInput(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder={providerMeta.keyPlaceholder}
              className="flex-1 min-h-[42px] bg-[#05060A] border border-white/[0.1] rounded-lg px-3 py-2 text-xs font-mono text-zinc-100"
            />
            <button
              type="button"
              onClick={() => setShowKey((s) => !s)}
              className="min-h-[42px] px-3 rounded-lg bg-[#161B2A] hover:bg-[#1E2538] border border-white/[0.1] text-zinc-200 flex items-center gap-1.5 shrink-0"
              aria-label={showKey ? 'Hide API key' : 'Show API key'}
            >
              {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span className="hidden sm:inline">{showKey ? 'Hide' : 'Show'}</span>
            </button>
          </div>
        </div>

        {/* Gemini Image Model */}
        <div className="space-y-1.5 md:col-span-2">
          <label className="text-[11px] font-medium text-zinc-300">
            Gemini Image Generation Model <span className="text-[10px] text-zinc-500">(auto-fallbacks on 404 across active models)</span>
          </label>
          <select
            value={draft.imageModel}
            onChange={(e) => setDraft((p) => ({ ...p, imageModel: e.target.value }))}
            className="w-full min-h-[42px] bg-[#05060A] border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-zinc-100"
          >
            {GEMINI_IMAGE_MODELS.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
        </div>

        {/* Custom API Base URL (optional) */}
        {providerMeta.supportsCustomBaseUrl && (
          <div className="space-y-1.5 md:col-span-2">
            <label className="text-[11px] font-medium text-zinc-300">
              Custom API Base URL <span className="text-[10px] text-zinc-500">(optional · defaults to {providerMeta.defaultBaseUrl})</span>
            </label>
            <input
              value={draft.aiBaseUrl}
              onChange={(e) => setDraft((p) => ({ ...p, aiBaseUrl: e.target.value }))}
              placeholder={providerMeta.defaultBaseUrl}
              className="w-full min-h-[40px] bg-[#05060A] border border-white/[0.1] rounded-lg px-3 py-2 text-xs font-mono text-zinc-100"
            />
          </div>
        )}

        {/* Optional Backend Proxy URL */}
        <div className="p-3 rounded-xl bg-[#0B0D14] border border-white/[0.08] space-y-1.5 md:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="font-medium text-zinc-300 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-sky-400" /> Backend API Base URL
              <span className="text-[10px] text-zinc-500">(optional — leave empty for direct GitHub Pages mode)</span>
            </label>
            <span className="text-[10px] font-mono text-zinc-500">
              {effectiveBackend ? 'Mode: Proxy' : 'Mode: Direct Browser'}
            </span>
          </div>
          <input
            value={draft.backendUrl}
            onChange={(e) => setDraft((p) => ({ ...p, backendUrl: e.target.value }))}
            placeholder="Leave empty for direct API calls, or enter https://your-backend.onrender.com"
            className="w-full min-h-[40px] bg-[#05060A] border border-white/[0.1] rounded-lg px-3 py-2 text-xs font-mono text-zinc-100"
          />
        </div>

        {/* Temperature */}
        <div className="p-3 rounded-xl bg-[#0B0D14] border border-white/[0.07] space-y-1.5">
          <div className="flex justify-between text-[11px]">
            <span className="text-zinc-300">Temperature</span>
            <span className="font-mono text-[#D4AF37] font-semibold">{Number(draft.temperature).toFixed(2)}</span>
          </div>
          <input
            type="range"
            min="0"
            max="2"
            step="0.05"
            value={draft.temperature}
            onChange={(e) => setDraft((p) => ({ ...p, temperature: Number(e.target.value) }))}
            className="w-full accent-[#D4AF37]"
          />
        </div>

        {/* Max Tokens */}
        <div className="p-3 rounded-xl bg-[#0B0D14] border border-white/[0.07] space-y-1.5">
          <div className="flex justify-between text-[11px]">
            <span className="text-zinc-300">Max Tokens</span>
            <span className="font-mono text-[#D4AF37] font-semibold">{draft.maxTokens}</span>
          </div>
          <input
            type="number"
            min={32}
            max={4096}
            step={32}
            value={draft.maxTokens}
            onChange={(e) => setDraft((p) => ({ ...p, maxTokens: Number(e.target.value) }))}
            className="w-full min-h-[36px] bg-[#05060A] border border-white/[0.1] rounded-lg px-3 py-1 text-xs font-mono text-zinc-100"
          />
        </div>
      </div>

      {/* Auto-Magic & Fallback Toggles */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0B0D14] border border-white/[0.07] cursor-pointer">
          <div>
            <div className="font-medium text-zinc-200">Auto Image in Chat</div>
            <div className="text-[10px] text-zinc-400">
              Detect <code>/image</code>, <code>image banao</code>, <code>draw</code> automatically.
            </div>
          </div>
          <input
            type="checkbox"
            checked={Boolean(draft.autoDetectImageIntent)}
            onChange={(e) => setDraft((p) => ({ ...p, autoDetectImageIntent: e.target.checked }))}
            className="w-5 h-5 accent-[#D4AF37] shrink-0"
          />
        </label>
        <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0B0D14] border border-white/[0.07] cursor-pointer">
          <div>
            <div className="font-medium text-zinc-200">Auto-Save Images to Gallery</div>
            <div className="text-[10px] text-zinc-400">
              Save generated Gemini &amp; Colab renders locally in Gallery Vault.
            </div>
          </div>
          <input
            type="checkbox"
            checked={Boolean(draft.studioAutoSaveGallery)}
            onChange={(e) => setDraft((p) => ({ ...p, studioAutoSaveGallery: e.target.checked }))}
            className="w-5 h-5 accent-[#D4AF37] shrink-0"
          />
        </label>
      </div>

      {/* Offline Fallback Toggle */}
      <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0B0D14] border border-white/[0.07] cursor-pointer">
        <div>
          <div className="font-medium text-zinc-200">Offline Assistant Fallback</div>
          <div className="text-[10px] text-zinc-400">
            When ON, failed online calls show the real error AND add an explicitly labeled <code>OFFLINE ASSISTANT</code> reply. When OFF, only <code>CONNECTION ERROR</code> is shown.
          </div>
        </div>
        <input
          type="checkbox"
          checked={Boolean(draft.enableOfflineDemoAI)}
          onChange={(e) => setDraft((p) => ({ ...p, enableOfflineDemoAI: e.target.checked }))}
          className="w-5 h-5 accent-[#D4AF37] shrink-0"
        />
      </label>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#05060A] font-semibold flex items-center gap-1.5 transition"
          >
            <Save className="w-3.5 h-3.5" /> Save Configuration
          </button>
          <button
            type="button"
            disabled={testing}
            onClick={handleTest}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#161B2A] hover:bg-[#1E2538] border border-sky-400/35 text-sky-300 font-semibold flex items-center gap-1.5 transition disabled:opacity-50"
          >
            <Zap className={`w-3.5 h-3.5 ${testing ? 'animate-pulse' : ''}`} />
            {testing ? 'Testing…' : 'Test Connection'}
          </button>
        </div>

        <div className="text-[10px] font-mono text-zinc-400 flex items-center gap-1.5">
          <Clock className="w-3 h-3 text-zinc-500" />
          Last online:{' '}
          <span className="text-zinc-200">
            {aiStatus?.lastConnectedAt ? new Date(aiStatus.lastConnectedAt).toLocaleString() : 'Never'}
          </span>
        </div>
      </div>

      {/* Live Error / Test Result Box */}
      {(showErrorBox || lastTestReply) && (
        <div
          className={`p-3 rounded-xl border text-[11px] font-mono break-words space-y-1 ${
            showErrorBox
              ? 'bg-rose-950/50 border-rose-500/40 text-rose-200'
              : 'bg-emerald-950/40 border-emerald-500/35 text-emerald-200'
          }`}
        >
          {showErrorBox ? (
            <>
              <div className="font-semibold">CONNECTION ERROR ({aiStatus.errorCode || 'ERROR'})</div>
              <div>{aiStatus.error}</div>
            </>
          ) : (
            <>
              <div className="font-semibold">
                ONLINE AI ({lastTestReply?.mode === 'proxy' ? 'Proxy' : 'Direct'}) ·{' '}
                {lastTestReply?.provider || aiStatus?.provider} / {lastTestReply?.model || aiStatus?.model}
                {lastTestReply?.latencyMs != null ? ` (${lastTestReply.latencyMs}ms)` : ''}
              </div>
              {lastTestReply?.text && <div>Reply: {lastTestReply.text}</div>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
