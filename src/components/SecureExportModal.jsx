import React, { useState } from 'react';
import { ShieldAlert, Lock, ShieldCheck, X, Download } from 'lucide-react';
import { hashPin } from '../lib/security.js';
import {
  dataUrlToBlob, encryptExportPayload, redactInlineSecrets, redactObject, triggerSafeDownload,
} from '../lib/exportGuard.js';

/**
 * Confirmation & Encryption Gate for EVERY export/download across the app.
 * Prevents accidental 1-tap leaks, requires Vault PIN / Secret Passcode when set,
 * supports AES-GCM 256-bit encrypted exports, and always strips API keys/tokens in plain mode.
 */
export function SecureExportModal({ request, settings, onClose, addToast }) {
  const [mode, setMode] = useState(request?.kind === 'image' ? 'image' : 'encrypted');
  const [password, setPassword] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (!request) return null;

  const needsPin = Boolean(settings?.pinHash || settings?.secretPinHash);
  const exportsBlocked = Boolean(settings?.blockAllExports);

  const approxKB = (() => {
    try {
      if (request.kind === 'image') return Math.round((request.dataUrl?.length || 0) * 0.75 / 1024);
      const raw = typeof request.data === 'string' ? request.data : JSON.stringify(request.data || {});
      return Math.max(1, Math.round(raw.length / 1024));
    } catch {
      return 1;
    }
  })();

  const verifyGatePin = async () => {
    if (!needsPin) return true;
    const p = pinInput.trim();
    if (!p) {
      setErr('Enter your Vault PIN or Secret Passcode to allow export.');
      return false;
    }
    if (settings.pinHash && (await hashPin(p, settings.pinSalt || '')) === settings.pinHash) return true;
    if (settings.secretPinHash && (await hashPin(p, settings.secretPinSalt || 'royal')) === settings.secretPinHash) return true;
    setErr('Incorrect PIN / Secret Passcode.');
    return false;
  };

  const handleConfirm = async (e) => {
    e?.preventDefault?.();
    setErr('');
    if (exportsBlocked) {
      return setErr('All exports are currently blocked by your Privacy Kill-Switch.');
    }
    setBusy(true);
    try {
      if (!(await verifyGatePin())) {
        setBusy(false);
        return;
      }

      if (request.kind === 'image') {
        const blob = dataUrlToBlob(request.dataUrl);
        triggerSafeDownload(request.filename || `royal-studio-${Date.now()}.png`, blob, blob.type);
        addToast?.('Verified image downloaded.');
        onClose();
        return;
      }

      if (mode === 'encrypted') {
        if (password.trim().length < 4) {
          setErr('Choose an encryption password (min 4 characters).');
          setBusy(false);
          return;
        }
        const safeData = typeof request.data === 'string'
          ? redactInlineSecrets(request.data)
          : redactObject(request.data);
        const env = await encryptExportPayload(safeData, password.trim());
        const outName = String(request.filename || 'royal-backup.json').replace(/\.(json|txt)$/i, '') + '.royal.enc.json';
        triggerSafeDownload(outName, JSON.stringify(env, null, 2), 'application/json');
        addToast?.('Encrypted backup (.royal.enc.json) saved securely.');
        onClose();
        return;
      }

      // Redacted plain export (always strips API keys, URLs, tokens, and hashes!)
      const isText = request.mimeType === 'text/plain' || String(request.filename).endsWith('.txt');
      const content = isText
        ? redactInlineSecrets(request.data)
        : JSON.stringify(redactObject(request.data), null, 2);
      triggerSafeDownload(request.filename, content, isText ? 'text/plain' : 'application/json');
      addToast?.('Redacted file exported (all API keys & tokens stripped).');
      onClose();
    } catch (ex) {
      setErr(ex.message || 'Export failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <form
        onSubmit={handleConfirm}
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in w-full max-w-md rounded-2xl bg-[#10131E] border border-[#D4AF37]/30 p-5 space-y-3.5 text-xs shadow-2xl"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/35 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
            </div>
            <div>
              <div className="text-sm font-bold font-display text-white">Secure Export Gate</div>
              <div className="text-[10px] font-mono text-zinc-400">
                {request.title || request.filename} · ~{approxKB} KB
              </div>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-zinc-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {exportsBlocked ? (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-200 flex items-start gap-2 text-[11px]">
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>
              <strong>Exports Disabled.</strong> Turn off <em>Block All Exports</em> in Settings → Privacy &amp; Lock if you want to download files.
            </span>
          </div>
        ) : (
          <>
            {settings?.stealthMode && (
              <div className="p-2.5 rounded-lg bg-pink-500/10 border border-pink-500/30 text-pink-200 text-[11px] flex items-center gap-2">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                Stealth Mode is active — make sure nobody is watching your Downloads folder.
              </div>
            )}

            <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-200 text-[11px] leading-relaxed">
              Leak protection ON: API keys, Bearer tokens, Colab URLs, and PIN hashes are automatically stripped before any file leaves the app.
            </div>

            {request.kind !== 'image' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode('encrypted')}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    mode === 'encrypted'
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37]/50 text-[#D4AF37]'
                      : 'bg-[#0B0D14] border-white/[0.08] text-zinc-400'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5" /> Encrypted
                  </div>
                  <div className="text-[10px] opacity-80 mt-0.5">AES-256 (.enc.json)</div>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('redacted')}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    mode === 'redacted'
                      ? 'bg-sky-500/15 border-sky-400/45 text-sky-200'
                      : 'bg-[#0B0D14] border-white/[0.08] text-zinc-400'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-1">
                    <Download className="w-3.5 h-3.5" /> Redacted Plain
                  </div>
                  <div className="text-[10px] opacity-80 mt-0.5">Secrets stripped</div>
                </button>
              </div>
            )}

            {request.kind !== 'image' && mode === 'encrypted' && (
              <label className="block space-y-1">
                <span className="text-zinc-300 text-[11px]">Backup Encryption Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 4 chars (required to restore later)"
                  className="w-full bg-[#05060A] border border-white/[0.1] rounded-lg px-3 py-2 font-mono"
                />
              </label>
            )}

            {needsPin && (
              <label className="block space-y-1">
                <span className="text-amber-300 text-[11px] flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Confirm Vault PIN / Secret Passcode
                </span>
                <input
                  type="password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Enter your PIN or Secret Passcode"
                  className="w-full bg-[#05060A] border border-amber-400/30 rounded-lg px-3 py-2 font-mono"
                />
              </label>
            )}
          </>
        )}

        {err && <div className="text-rose-400 text-[11px]">{err}</div>}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg bg-[#161B2A] hover:bg-[#1E2538] text-zinc-200"
          >
            Cancel
          </button>
          {!exportsBlocked && (
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#05060A] font-semibold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              {busy ? 'Securing...' : request.kind === 'image' ? 'Download Image' : mode === 'encrypted' ? 'Export Encrypted' : 'Export Redacted'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
