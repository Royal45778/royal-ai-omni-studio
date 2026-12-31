import React, { useEffect, useState } from 'react';
import {
  KeyRound, Eye, EyeOff, Lock, Unlock, ExternalLink, CloudUpload, Trash2, CheckCircle2,
} from 'lucide-react';
import { API_KEY_PROVIDERS, EMPTY_API_KEYS, countConfiguredKeys } from '../lib/keyVault.js';

export function ApiKeyVaultCard({
  apiKeys = EMPTY_API_KEYS,
  vaultMeta = {},
  cloudUser,
  onSaveApiKeys,
  onUnlockApiKeys,
  onDeleteApiKeys,
  onOpenAuth,
  addToast,
}) {
  const [draft, setDraft] = useState(() => ({ ...EMPTY_API_KEYS, ...apiKeys }));
  const [revealed, setRevealed] = useState({});
  const [usePassphrase, setUsePassphrase] = useState(vaultMeta.mode === 'passphrase');
  const [passphrase, setPassphrase] = useState('');
  const [unlockInput, setUnlockInput] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDraft({ ...EMPTY_API_KEYS, ...apiKeys });
  }, [apiKeys]);

  const liveCount = countConfiguredKeys(apiKeys);

  const handleSave = async () => {
    if (usePassphrase && passphrase.trim().length < 4) {
      return addToast?.('Passphrase must be at least 4 characters (or turn off passphrase mode).', 'error');
    }
    setBusy(true);
    try {
      await onSaveApiKeys?.(draft, usePassphrase ? passphrase.trim() : '');
      setPassphrase('');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async (e) => {
    e.preventDefault();
    if (!unlockInput.trim()) return;
    setBusy(true);
    try {
      await onUnlockApiKeys?.(unlockInput.trim());
      setUnlockInput('');
    } catch (err) {
      addToast?.(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="lg:col-span-2 royal-glass p-5 rounded-xl border border-[#D4AF37]/25 space-y-4 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="font-semibold text-[#D4AF37] text-sm flex items-center gap-2">
            <KeyRound className="w-4 h-4" /> Auto-Connect API Key Vault (Synced on Google Login)
            {liveCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-mono text-emerald-300 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> {liveCount} Connected
              </span>
            )}
          </div>
          <p className="text-[11px] text-zinc-400 max-w-2xl leading-relaxed">
            Google Login cannot auto-create third-party vendor keys — save your own free/paid keys once here,
            and every time you sign in with Google on any phone or laptop they automatically reconnect from your private owner-only Firestore vault.
          </p>
        </div>

        {!cloudUser && (
          <button
            onClick={onOpenAuth}
            className="px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-100 text-zinc-900 font-semibold text-[11px] shrink-0"
          >
            Sign in to Auto-Sync
          </button>
        )}
      </div>

      {vaultMeta.locked ? (
        <form
          onSubmit={handleUnlock}
          className="p-4 rounded-xl bg-[#0B0D14] border border-pink-500/30 flex flex-wrap items-center gap-2.5"
        >
          <Lock className="w-4 h-4 text-pink-400 shrink-0" />
          <span className="text-pink-200 font-medium">
            {vaultMeta.keyCount} encrypted key(s) found — enter your passphrase to auto-connect:
          </span>
          <input
            type="password"
            value={unlockInput}
            onChange={(e) => setUnlockInput(e.target.value)}
            placeholder="Vault passphrase"
            className="flex-1 min-w-[160px] bg-[#05060A] border border-white/[0.1] rounded-lg px-3 py-1.5 font-mono"
          />
          <button
            disabled={busy}
            type="submit"
            className="px-3.5 py-1.5 rounded-lg bg-pink-500 hover:bg-pink-400 text-white font-semibold flex items-center gap-1"
          >
            <Unlock className="w-3.5 h-3.5" /> {busy ? '...' : 'Unlock & Connect'}
          </button>
        </form>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {API_KEY_PROVIDERS.map((p) => {
              const val = draft[p.field] || '';
              const isSet = Boolean(apiKeys[p.field]);
              const show = Boolean(revealed[p.field] || p.isUrl);
              return (
                <div
                  key={p.field}
                  className="p-3 rounded-xl bg-[#0B0D14] border border-white/[0.07] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-medium text-zinc-200 truncate">{p.label}</span>
                      <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[9px] font-mono text-zinc-400 shrink-0">
                        {p.badge}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[9px] font-mono ${
                          isSet ? 'text-emerald-400' : 'text-zinc-500'
                        }`}
                      >
                        {isSet ? '● Connected' : '○ Empty'}
                      </span>
                      {p.helpUrl && (
                        <a
                          href={p.helpUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] text-sky-400 hover:underline flex items-center gap-0.5"
                        >
                          Key <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type={show ? 'text' : 'password'}
                      value={val}
                      onChange={(e) => setDraft((prev) => ({ ...prev, [p.field]: e.target.value }))}
                      placeholder={p.placeholder}
                      className="flex-1 bg-[#05060A] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-zinc-100"
                    />
                    {!p.isUrl && (
                      <button
                        type="button"
                        onClick={() => setRevealed((r) => ({ ...r, [p.field]: !r[p.field] }))}
                        className="p-1.5 rounded-lg bg-[#161B2A] text-zinc-400 hover:text-zinc-200"
                        title={show ? 'Hide key' : 'Show key'}
                      >
                        {show ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.07]">
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={usePassphrase}
                  onChange={(e) => setUsePassphrase(e.target.checked)}
                  className="accent-pink-400"
                />
                Extra E2E Passphrase Lock
              </label>
              {usePassphrase && (
                <input
                  type="password"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="Min 4 chars (true E2E AES-256)"
                  className="bg-[#05060A] border border-pink-500/35 rounded-lg px-2.5 py-1 text-[11px] font-mono"
                />
              )}
              {vaultMeta.updatedAt && (
                <span className="text-[10px] font-mono text-zinc-500">
                  Synced: {new Date(vaultMeta.updatedAt).toLocaleString()}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleSave}
                className="px-3.5 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#05060A] font-semibold flex items-center gap-1.5 transition"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                {busy ? 'Saving...' : cloudUser ? 'Save & Auto-Sync on Login' : 'Load in RAM'}
              </button>
              <button
                type="button"
                onClick={onDeleteApiKeys}
                className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear Keys
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
