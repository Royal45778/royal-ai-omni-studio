import React, { useState } from 'react';
import { KeyRound, Eye, EyeOff, CheckCircle2, ExternalLink } from 'lucide-react';
import { detectProviderFromKey, getClientProvider } from '../lib/aiClient.js';

// Compact RAM-only API key strip for Chat & Studio (never written to localStorage or Firestore).
export function QuickKeyBar({
  ramApiKey,
  setRamApiKey,
  settings,
  setSettings,
  onOpenSettings,
  addToast,
  geminiOnly = false,
}) {
  const [show, setShow] = useState(false);
  const [draft, setDraft] = useState('');
  const hasKey = Boolean(String(ramApiKey || '').trim());
  const hasBackend = Boolean(String(settings?.backendUrl || '').trim());

  if (hasKey || hasBackend) return null;

  const applyKey = () => {
    const clean = draft.trim();
    if (!clean) return;
    setRamApiKey?.(clean);
    const detected = detectProviderFromKey(clean);
    if (detected && !geminiOnly) {
      const meta = getClientProvider(detected);
      setSettings?.((prev) => ({
        ...prev,
        aiProvider: meta.id,
        aiModel: meta.defaultModel,
        geminiModel: meta.id === 'gemini' ? meta.defaultModel : prev.geminiModel,
      }));
      addToast?.(`Auto-detected ${meta.label} key (RAM-only)!`);
    } else {
      addToast?.('API key loaded in RAM for this session!');
    }
    setDraft('');
  };

  return (
    <div className="px-3 py-2 bg-[#D4AF37]/10 border-b border-[#D4AF37]/25 flex flex-wrap items-center gap-2 text-[11px]">
      <div className="flex items-center gap-1.5 text-[#D4AF37] font-medium shrink-0">
        <KeyRound className="w-3.5 h-3.5" />
        <span>{geminiOnly ? 'Paste Gemini Key' : 'Quick Key (Auto-Detect)'}</span>
      </div>
      <div className="flex-1 min-w-[160px] flex items-center gap-1.5">
        <input
          type={show ? 'text' : 'password'}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              applyKey();
            }
          }}
          autoComplete="off"
          spellCheck={false}
          placeholder={geminiOnly ? 'AIza... (RAM-only)' : 'AIza... / gsk_... / sk-... (RAM-only)'}
          className="flex-1 min-h-[34px] bg-[#05060A] border border-white/[0.12] rounded-lg px-2.5 py-1 text-[11px] font-mono text-zinc-100"
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="min-h-[34px] px-2 rounded-lg bg-[#161B2A] text-zinc-300"
          aria-label="Toggle key visibility"
        >
          {show ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          onClick={applyKey}
          disabled={!draft.trim()}
          className="min-h-[34px] px-2.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-40 text-[#05060A] font-semibold flex items-center gap-1 shrink-0"
        >
          <CheckCircle2 className="w-3.5 h-3.5" /> Use
        </button>
      </div>
      <div className="flex items-center gap-2 shrink-0 text-[10px]">
        <a
          href="https://aistudio.google.com/app/apikey"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sky-400 hover:underline flex items-center gap-0.5"
        >
          Free Key <ExternalLink className="w-2.5 h-2.5" />
        </a>
        {onOpenSettings && (
          <button type="button" onClick={onOpenSettings} className="text-zinc-300 hover:underline">
            Settings
          </button>
        )}
      </div>
    </div>
  );
}
