import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { STORAGE_KEYS } from '../lib/constants.js';
import { loadLS, saveLS } from '../lib/db.js';
import { generateSaltHex, hashPin } from '../lib/security.js';

export function HardenedLockGate({
  mode,
  pinHash,
  pinSalt,
  onUnlock,
  onCreatePin,
  onRemovePin,
  onCancel,
}) {
  const [step, setStep] = useState(mode === 'setup' ? 'enter' : 'verify');
  const [firstPin, setFirstPin] = useState('');
  const [input, setInput] = useState('');
  const [err, setErr] = useState('');
  const [lockState, setLockState] = useState(() =>
    loadLS(STORAGE_KEYS.LOCKOUT, { attempts: 0, lockoutCount: 0, lockedUntil: 0 })
  );
  const [now, setNow] = useState(Date.now());

  useEffect(() => saveLS(STORAGE_KEYS.LOCKOUT, lockState), [lockState]);
  useEffect(() => {
    if (lockState.lockedUntil <= Date.now()) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [lockState.lockedUntil]);

  const rem = Math.max(0, Math.ceil((lockState.lockedUntil - now) / 1000));
  const lockedOut = rem > 0 && step === 'verify';

  const handleComplete = async (digits) => {
    if (step === 'enter') {
      setFirstPin(digits);
      setInput('');
      setStep('confirm');
      setErr('');
      return;
    }
    if (step === 'confirm') {
      if (digits !== firstPin) {
        setErr('PINs do not match. Try again.');
        setFirstPin('');
        setInput('');
        setStep('enter');
        return;
      }
      const salt = generateSaltHex(16);
      const hash = await hashPin(digits, salt);
      onCreatePin(hash, salt);
      return;
    }
    if (lockedOut) return;
    const hashed = await hashPin(digits, pinSalt);
    if (hashed === pinHash) {
      setLockState({ attempts: 0, lockoutCount: 0, lockedUntil: 0 });
      onUnlock();
    } else {
      const next = lockState.attempts + 1;
      if (next >= 5) {
        const cnt = lockState.lockoutCount + 1;
        setLockState({
          attempts: 0,
          lockoutCount: cnt,
          lockedUntil: Date.now() + 60 * Math.pow(2, cnt - 1) * 1000,
        });
        setErr('Too many attempts. Locked out temporarily.');
      } else {
        setLockState({ ...lockState, attempts: next });
        setErr(`Incorrect PIN · ${5 - next} attempts remaining`);
      }
      setInput('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#05060A]/95 backdrop-blur-xl p-4">
      <div className="animate-modal-in w-full max-w-[340px] rounded-2xl bg-[#10131E] border border-white/[0.1] p-6 text-center shadow-2xl">
        <div className="w-12 h-12 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center mx-auto mb-3">
          <Lock className="w-5 h-5 text-[#D4AF37]" />
        </div>
        <h2 className="text-sm font-semibold text-zinc-100">
          {step === 'enter'
            ? 'Create 6-Digit Vault PIN'
            : step === 'confirm'
              ? 'Confirm 6-Digit PIN'
              : 'Sovereign Vault Locked'}
        </h2>
        <p className="text-[11px] text-zinc-400 mt-1">Salted SHA-256 · Web Crypto API</p>
        <div className="flex justify-center gap-2.5 my-5">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className={`w-2.5 h-2.5 rounded-full transition-all ${
                i < input.length ? 'bg-[#D4AF37] scale-125' : 'bg-zinc-700'
              }`}
            />
          ))}
        </div>
        {lockedOut ? (
          <div className="text-xs text-rose-400 mb-3 font-mono tabular-nums">Retry in {rem}s</div>
        ) : err ? (
          <div className="text-xs text-rose-400 mb-3">{err}</div>
        ) : null}
        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((k) => (
            <button
              key={k}
              disabled={lockedOut}
              onClick={() => {
                if (k === 'C') setInput('');
                else if (k === '⌫') setInput((p) => p.slice(0, -1));
                else if (input.length < 6) {
                  const n = input + k;
                  setInput(n);
                  if (n.length === 6) handleComplete(n);
                }
              }}
              className="h-11 rounded-lg bg-[#161B2A] hover:bg-[#1E2538] disabled:opacity-40 text-sm font-medium text-zinc-100 transition active:scale-95"
            >
              {k}
            </button>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-center gap-4 text-xs">
          {mode === 'setup' && onCancel && (
            <button onClick={onCancel} className="text-zinc-400 hover:text-zinc-200">
              Cancel
            </button>
          )}
          {mode === 'setup' && pinHash && onRemovePin && (
            <button onClick={onRemovePin} className="text-rose-400 hover:text-rose-300">
              Remove PIN
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
