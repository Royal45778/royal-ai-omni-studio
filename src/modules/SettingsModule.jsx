import React, { useMemo, useState } from 'react';
import {
  Palette, Type, Layout, MessageSquare, Cpu, Image as ImageIcon, Sliders,
  Volume2, Shield, Terminal, Search, RotateCcw, Download, Upload, Lock, Unlock,
  Activity, Database, Copy, Check, Trash2, KeyRound, Bug, Layers,
} from 'lucide-react';
import { SETTINGS_CATALOG, SETTINGS_CATEGORIES, buildDefaultCatalogSettings } from '../lib/settingsCatalog.js';
import { generateSaltHex, hashPin } from '../lib/security.js';
import { redactInlineSecrets, redactObject } from '../lib/exportGuard.js';
import { ProviderCenterCard } from '../components/ProviderCenterCard.jsx';

const ICON_MAP = {
  Palette, Type, Layout, MessageSquare, Cpu, Image: ImageIcon, Sliders, Volume2, Shield, Terminal,
};

export function SettingsModule({
  activeTab,
  settings,
  setSettings,
  chatsMap,
  gallery,
  storyboards,
  dbUsageMB,
  devLogs,
  ramApiKey,
  setRamApiKey,
  aiStatus,
  onTestAiConnection,
  onClearDevLogs,
  onPinSetup,
  onLockVault,
  onClearChatsOnly,
  onClearRamSecrets,
  onRequestExport,
  onOpenWipe,
  onOpenPrivacy,
  addToast,
}) {
  const [cat, setCat] = useState('providers'); // 'providers' | 'all' | category id | 'vault' | 'console'
  const [query, setQuery] = useState('');
  const [secretUnlocked, setSecretUnlocked] = useState(() => !settings.secretPinHash);
  const [secretInput, setSecretInput] = useState('');
  const [newSecretPin, setNewSecretPin] = useState('');
  const [secretErr, setSecretErr] = useState('');
  const [copiedLogs, setCopiedLogs] = useState(false);

  const totalMessages = useMemo(
    () =>
      Object.values(chatsMap || {}).reduce(
        (s, a) => s + (Array.isArray(a) ? a.filter((m) => m?.status !== 'CONNECTION ERROR').length : 0),
        0
      ),
    [chatsMap]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SETTINGS_CATALOG.filter((item) => {
      const catOk = cat === 'all' || item.cat === cat;
      const qOk =
        !q ||
        item.label.toLowerCase().includes(q) ||
        item.key.toLowerCase().includes(q) ||
        item.cat.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [cat, query]);

  const setVal = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const resetCategory = (categoryId) => {
    const patch = {};
    SETTINGS_CATALOG.forEach((s) => {
      if (categoryId === 'all' || s.cat === categoryId) patch[s.key] = s.default;
    });
    setSettings((prev) => ({ ...prev, ...patch }));
    addToast(categoryId === 'all' ? 'Reset all 100 settings to defaults.' : `Reset ${categoryId} settings.`);
  };

  const exportSettingsJson = () => {
    const defaults = buildDefaultCatalogSettings();
    const out = {};
    Object.keys(defaults).forEach((k) => {
      out[k] = settings[k] !== undefined ? settings[k] : defaults[k];
    });
    onRequestExport?.({
      kind: 'data',
      title: '100 Settings Backup',
      filename: 'royal-ai-100-settings.json',
      mimeType: 'application/json',
      data: redactObject(out),
    });
  };

  const importSettingsJson = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const allowed = new Set(SETTINGS_CATALOG.map((s) => s.key));
        const patch = {};
        Object.entries(parsed).forEach(([k, v]) => {
          if (allowed.has(k)) patch[k] = v;
        });
        setSettings((prev) => ({ ...prev, ...patch }));
        addToast(`Imported ${Object.keys(patch).length} settings.`);
      } catch {
        addToast('Invalid settings JSON.', 'error');
      }
    };
    reader.readAsText(f);
  };

  const handleUnlockSecret = async (e) => {
    e.preventDefault();
    setSecretErr('');
    if (!settings.secretPinHash) return setSecretUnlocked(true);
    const h = await hashPin(secretInput.trim(), settings.secretPinSalt || 'royal');
    if (h === settings.secretPinHash) {
      setSecretUnlocked(true);
      setSecretInput('');
      addToast('Secret Vault unlocked.');
    } else {
      setSecretErr('Wrong passcode.');
    }
  };

  const handleSaveSecretPin = async (e) => {
    e.preventDefault();
    const p = newSecretPin.trim();
    if (p.length < 4 || p.length > 12) return addToast('Passcode must be 4–12 chars.', 'error');
    const salt = generateSaltHex();
    const hash = await hashPin(p, salt);
    setSettings((prev) => ({ ...prev, secretPinHash: hash, secretPinSalt: salt }));
    setNewSecretPin('');
    setSecretUnlocked(true);
    addToast('Secret Settings passcode saved.');
  };

  return (
    <div className="space-y-4 animate-page-fade">
      {/* Header Toolbar */}
      <div className="royal-glass p-4 rounded-2xl border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center">
            <Sliders className="w-4.5 h-4.5 text-[#D4AF37]" />
          </div>
          <div>
            <div className="text-sm font-bold font-display text-white flex items-center gap-2">
              Control Center
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-mono text-emerald-300">
                {SETTINGS_CATALOG.length} Features
              </span>
            </div>
            <div className="text-[11px] text-zinc-400">
              Live persistent settings across 10 categories · Secret Vault · Dev Console
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (cat === 'vault' || cat === 'console') setCat('all');
              }}
              placeholder="Search 100 settings..."
              className="pl-8 pr-3 py-1.5 w-44 sm:w-52 rounded-lg bg-[#05060A] border border-white/[0.1] text-xs"
            />
          </div>
          <button
            onClick={exportSettingsJson}
            className="px-2.5 py-1.5 rounded-lg bg-[#161B2A] hover:bg-[#1E2538] text-sky-300 flex items-center gap-1 text-[11px]"
          >
            <Download className="w-3.5 h-3.5" /> Export
          </button>
          <label className="px-2.5 py-1.5 rounded-lg bg-[#161B2A] hover:bg-[#1E2538] text-emerald-300 flex items-center gap-1 text-[11px] cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Import
            <input type="file" accept=".json" onChange={importSettingsJson} className="hidden" />
          </label>
          <button
            onClick={() => resetCategory(cat === 'vault' || cat === 'console' ? 'all' : cat)}
            className="px-2.5 py-1.5 rounded-lg bg-[#161B2A] hover:bg-rose-500/20 text-zinc-300 hover:text-rose-200 flex items-center gap-1 text-[11px]"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setCat('providers')}
          className={`px-3 py-1.5 min-h-[36px] rounded-lg text-[11px] font-semibold border flex items-center gap-1.5 transition ${
            cat === 'providers'
              ? 'bg-[#D4AF37]/20 border-[#D4AF37]/60 text-[#D4AF37]'
              : 'bg-[#0B0D14] border-white/[0.08] text-zinc-300 hover:text-zinc-100'
          }`}
        >
          <Cpu className="w-3.5 h-3.5" /> AI Providers
        </button>
        <button
          onClick={() => setCat('all')}
          className={`px-3 py-1.5 min-h-[36px] rounded-lg text-[11px] font-medium border flex items-center gap-1.5 transition ${
            cat === 'all'
              ? 'bg-[#D4AF37]/15 border-[#D4AF37]/50 text-[#D4AF37]'
              : 'bg-[#0B0D14] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" /> All ({SETTINGS_CATALOG.length})
        </button>
        {SETTINGS_CATEGORIES.map((c) => {
          const Icon = ICON_MAP[c.icon] || Sliders;
          return (
            <button
              key={c.id}
              onClick={() => setCat(c.id)}
              className={`px-3 py-1.5 min-h-[36px] rounded-lg text-[11px] font-medium border flex items-center gap-1.5 transition ${
                cat === c.id
                  ? 'bg-sky-500/15 border-sky-400/45 text-sky-200'
                  : 'bg-[#0B0D14] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {c.label}
            </button>
          );
        })}
        <button
          onClick={() => setCat('vault')}
          className={`px-3 py-1.5 min-h-[36px] rounded-lg text-[11px] font-medium border flex items-center gap-1.5 transition ${
            cat === 'vault'
              ? 'bg-pink-500/15 border-pink-400/45 text-pink-200'
              : 'bg-[#0B0D14] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Lock className="w-3.5 h-3.5" /> Secret Vault
        </button>
        <button
          onClick={() => setCat('console')}
          className={`px-3 py-1.5 min-h-[36px] rounded-lg text-[11px] font-medium border flex items-center gap-1.5 transition ${
            cat === 'console'
              ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
              : 'bg-[#0B0D14] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Terminal className="w-3.5 h-3.5" /> Dev Console
        </button>
      </div>

      {/* ROYAL AI PROVIDER CENTER */}
      {cat === 'providers' && (
        <ProviderCenterCard
          settings={settings}
          setSettings={setSettings}
          ramApiKey={ramApiKey}
          setRamApiKey={setRamApiKey}
          aiStatus={aiStatus}
          onTestConnection={onTestAiConnection}
          addToast={addToast}
        />
      )}

      {/* Main Settings Grid (100 Real Features) */}
      {cat !== 'providers' && cat !== 'vault' && cat !== 'console' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] text-zinc-500 px-1">
            <span>
              Showing <span className="text-zinc-200 font-mono">{filtered.length}</span> of{' '}
              <span className="font-mono">{SETTINGS_CATALOG.length}</span> live settings
            </span>
            {query && (
              <button onClick={() => setQuery('')} className="text-sky-400 hover:underline">
                Clear search
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 text-xs">
            {filtered.map((s) => {
              const val = settings[s.key] !== undefined ? settings[s.key] : s.default;
              return (
                <div
                  key={s.key}
                  className="royal-glass p-3.5 rounded-xl border border-white/[0.07] hover:border-white/[0.15] flex flex-col justify-between gap-2 transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-zinc-100 leading-snug">
                        {s.label}
                      </div>
                      <div className="text-[9px] font-mono text-zinc-500 uppercase tracking-wider mt-0.5">
                        {s.cat} · {s.key}
                      </div>
                    </div>
                    {s.type === 'bool' && (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={Boolean(val)}
                        onClick={() => setVal(s.key, !val)}
                        className={`w-10 h-5 rounded-full p-0.5 transition shrink-0 ${
                          val ? 'bg-[#D4AF37]' : 'bg-[#161B2A] border border-white/15'
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
                            val ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    )}
                    {s.type === 'color' && (
                      <input
                        type="color"
                        value={String(val || '#D4AF37')}
                        onChange={(e) => setVal(s.key, e.target.value)}
                        className="w-8 h-6 rounded border border-white/15 bg-transparent cursor-pointer shrink-0"
                      />
                    )}
                  </div>

                  {s.type === 'range' && (
                    <div className="space-y-1">
                      <div className="flex justify-between font-mono text-[10px] text-zinc-400">
                        <span>{s.min}</span>
                        <span className="text-[#D4AF37] font-semibold">{String(val)}</span>
                        <span>{s.max}</span>
                      </div>
                      <input
                        type="range"
                        min={s.min}
                        max={s.max}
                        step={s.step}
                        value={Number(val)}
                        onChange={(e) => setVal(s.key, Number(e.target.value))}
                        className="w-full accent-[#D4AF37]"
                      />
                    </div>
                  )}

                  {s.type === 'select' && (
                    <select
                      value={String(val)}
                      onChange={(e) => setVal(s.key, e.target.value)}
                      className="w-full bg-[#05060A] border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-[11px] text-zinc-200"
                    >
                      {s.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  )}

                  {s.type === 'text' && (
                    <input
                      value={String(val || '')}
                      onChange={(e) => setVal(s.key, e.target.value)}
                      placeholder={s.placeholder || ''}
                      className="w-full bg-[#05060A] border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-[11px] text-zinc-200 font-mono"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Secret Vault Passcode Gate */}
      {cat === 'vault' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          {!secretUnlocked ? (
            <form
              onSubmit={handleUnlockSecret}
              className="royal-glass p-6 rounded-2xl border border-pink-500/25 space-y-3"
            >
              <div className="text-sm font-semibold text-pink-300 flex items-center gap-2">
                <Lock className="w-4 h-4" /> Secret Vault Locked
              </div>
              <input
                type="password"
                value={secretInput}
                onChange={(e) => setSecretInput(e.target.value)}
                placeholder="Enter Secret Passcode"
                className="w-full bg-[#05060A] border border-white/[0.1] rounded-lg px-3 py-2 font-mono"
              />
              {secretErr && <div className="text-rose-400 text-[11px]">{secretErr}</div>}
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-pink-500 text-white font-semibold flex items-center gap-1.5"
              >
                <Unlock className="w-3.5 h-3.5" /> Unlock Vault
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleSaveSecretPin}
              className="royal-glass p-5 rounded-2xl border border-pink-500/20 space-y-3"
            >
              <div className="font-semibold text-pink-300 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4" /> Secret Vault Passcode (SHA-256)
              </div>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={newSecretPin}
                  onChange={(e) => setNewSecretPin(e.target.value)}
                  placeholder="New 4–12 char passcode"
                  className="flex-1 bg-[#05060A] border border-white/[0.1] rounded-lg px-3 py-2 font-mono"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-lg bg-pink-500/20 border border-pink-400/40 text-pink-200 font-semibold"
                >
                  Save
                </button>
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-white/[0.06]">
                <button onClick={onPinSetup} type="button" className="px-3 py-1.5 rounded-lg bg-[#161B2A] text-[#D4AF37]">
                  App 6-Digit Lock
                </button>
                <button onClick={onLockVault} type="button" className="px-3 py-1.5 rounded-lg bg-[#161B2A] text-zinc-200">
                  Lock Now
                </button>
                <button onClick={onClearRamSecrets} type="button" className="px-3 py-1.5 rounded-lg bg-[#161B2A] text-amber-300">
                  Wipe RAM Keys
                </button>
                <button onClick={onOpenPrivacy} type="button" className="px-3 py-1.5 rounded-lg bg-[#161B2A] text-zinc-400">
                  Privacy Policy
                </button>
              </div>
              <label className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06] cursor-pointer">
                <div>
                  <div className="text-rose-300 font-semibold">Block All Exports &amp; Downloads</div>
                  <div className="text-[10px] text-zinc-500">Hard-blocks every file export/download across the app</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(settings.blockAllExports)}
                  onChange={(e) => setSettings((prev) => ({ ...prev, blockAllExports: e.target.checked }))}
                  className="w-4 h-4 accent-rose-500"
                />
              </label>
            </form>
          )}
        </div>
      )}

      {/* Developer Console & Storage Diagnostics */}
      {cat === 'console' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="royal-glass p-5 rounded-xl border border-white/[0.08] space-y-3">
            <div className="font-semibold text-emerald-400 flex items-center gap-1.5">
              <Database className="w-4 h-4" /> Storage &amp; Maintenance
            </div>
            <div className="grid grid-cols-3 gap-2 text-center font-mono">
              {[
                { label: 'Msgs', value: totalMessages },
                { label: 'Frames', value: storyboards.length },
                { label: 'DB MB', value: dbUsageMB },
              ].map((s) => (
                <div key={s.label} className="p-2.5 rounded-lg bg-[#05060A] border border-white/[0.06]">
                  <div className="text-[10px] text-zinc-500">{s.label}</div>
                  <div className="text-sm font-bold text-zinc-100">{s.value}</div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={onClearChatsOnly} className="px-3 py-1.5 rounded-lg bg-[#161B2A] text-amber-300">
                Clear Chats
              </button>
              <button onClick={() => addToast('Developer test toast!', 'error')} className="px-3 py-1.5 rounded-lg bg-[#161B2A] text-zinc-300 flex items-center gap-1">
                <Bug className="w-3 h-3" /> Test Error
              </button>
              <button onClick={onOpenWipe} className="px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300">
                Total Wipe (WIPE)
              </button>
            </div>
          </div>

          <div className="royal-glass p-5 rounded-xl border border-white/[0.08] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-zinc-200 flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-sky-400" /> Event Console ({devLogs.length})
              </span>
              <div className="flex gap-1.5">
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(redactInlineSecrets(JSON.stringify(devLogs, null, 2)));
                    setCopiedLogs(true);
                    setTimeout(() => setCopiedLogs(false), 1500);
                  }}
                  className="px-2 py-1 rounded bg-[#161B2A] text-[10px] flex items-center gap-1"
                >
                  {copiedLogs ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  Copy
                </button>
                <button onClick={onClearDevLogs} className="px-2 py-1 rounded bg-[#161B2A] text-[10px] text-rose-300 flex items-center gap-1">
                  <Trash2 className="w-3 h-3" /> Clear
                </button>
              </div>
            </div>
            <div className="bg-[#05060A] border border-white/[0.06] rounded-lg p-2.5 h-44 overflow-y-auto font-mono text-[10px] space-y-1">
              {!devLogs.length ? (
                <div className="text-zinc-600">No events logged yet.</div>
              ) : (
                devLogs.slice(0, 60).map((l) => (
                  <div key={l.id} className="flex gap-2">
                    <span className="text-zinc-600 shrink-0">{l.time}</span>
                    <span className={l.level === 'error' ? 'text-rose-400' : l.level === 'warn' ? 'text-amber-400' : 'text-emerald-400'}>
                      [{l.tag}]
                    </span>
                    <span className="text-zinc-300 break-all">{l.msg}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {settings.devShowStateJson !== false && (
            <div className="lg:col-span-2 royal-glass p-4 rounded-xl border border-white/[0.08]">
              <div className="text-[11px] font-semibold text-zinc-400 mb-2">
                Live Sanitized State Snapshot ({activeTab})
              </div>
              <pre className="p-3 rounded-lg bg-[#05060A] border border-white/[0.06] font-mono text-[10px] text-zinc-400 overflow-auto max-h-48">
                {JSON.stringify(
                  {
                    tab: activeTab,
                    settingsCount: SETTINGS_CATALOG.length,
                    apiMode: settings.apiMode,
                    colabUrlSet: Boolean(settings.colabUrl),
                    stealthMode: settings.stealthMode,
                    counts: { messages: totalMessages, gallery: gallery.length, storyboards: storyboards.length },
                  },
                  null,
                  2
                )}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
