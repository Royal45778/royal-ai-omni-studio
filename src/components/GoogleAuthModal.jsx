import React, { useState } from 'react';
import {
  X, Cloud, CloudUpload, CloudDownload, LogOut, Copy, Check, ShieldCheck,
  Settings2, AlertTriangle, User, Trash2,
} from 'lucide-react';
import {
  clearRuntimeFirebaseConfig,
  getFirebaseMeta,
  saveRuntimeFirebaseConfig,
  signInAsGuest,
  signInWithGoogle,
  signOutAccount,
} from '../lib/firebase.js';
import { isSafeImgSrc } from '../lib/security.js';

export function GoogleLogo({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-.9 2.4-2 3.1l3.2 2.5c1.9-1.7 3-4.3 3-7.4 0-.7-.1-1.4-.2-2.1H12z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.7 0 5-.9 6.7-2.4l-3.2-2.5c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.9v2.6C4.6 19.7 8 22 12 22z"
      />
      <path
        fill="#FBBC05"
        d="M6.2 13.8c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8V7.6H2.9C2.3 8.9 2 10.4 2 12s.3 3.1.9 4.4l3.3-2.6z"
      />
      <path
        fill="#4285F4"
        d="M12 5.9c1.5 0 2.8.5 3.9 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8 2 4.6 4.3 2.9 7.6l3.3 2.6c.8-2.5 3.1-4.3 5.8-4.3z"
      />
    </svg>
  );
}

export function GoogleAuthModal({
  cloudUser,
  onAuthChanged,
  lastSync,
  settings,
  setSettings,
  onPushCloud,
  onPullCloud,
  onClose,
  addToast,
  isGate = false,
}) {
  const [meta, setMeta] = useState(() => getFirebaseMeta());
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showConfig, setShowConfig] = useState(() => !getFirebaseMeta().configured);
  const [jsonInput, setJsonInput] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [projectId, setProjectId] = useState('');
  const [authDomain, setAuthDomain] = useState('');
  const [appIdInput, setAppIdInput] = useState('');
  const [databaseId, setDatabaseId] = useState('');
  const [copiedUid, setCopiedUid] = useState(false);

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    if (!meta.configured) {
      setShowConfig(true);
      setErrorMsg('Paste your Firebase Web App config below to enable real Google Sign-In.');
      return;
    }
    setBusy(true);
    try {
      const res = await signInWithGoogle();
      if (res.redirected) {
        addToast('Redirecting to Google Sign-In...');
        return;
      }
      if (res.user) {
        addToast(`Signed in as ${res.user.displayName || res.user.email || 'Google User'}!`);
        onAuthChanged?.(res.user);
        if (!isGate) onClose?.();
      }
    } catch (err) {
      setErrorMsg(err.message);
      addToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleGuestSignIn = async () => {
    setErrorMsg('');
    if (!meta.configured) {
      addToast('Continuing in local offline mode.');
      onClose?.();
      return;
    }
    setBusy(true);
    try {
      const user = await signInAsGuest();
      addToast('Signed in as Guest!');
      onAuthChanged?.(user);
      if (!isGate) onClose?.();
    } catch (err) {
      setErrorMsg(err.message);
      addToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveConfig = async (e) => {
    e?.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      const payload = jsonInput.trim()
        ? JSON.parse(jsonInput.trim())
        : {
            apiKey: apiKey.trim(),
            projectId: projectId.trim(),
            authDomain: authDomain.trim() || undefined,
            appId: appIdInput.trim() || undefined,
            firestoreDatabaseId: databaseId.trim() || undefined,
          };
      const nextMeta = await saveRuntimeFirebaseConfig(payload);
      setMeta(nextMeta);
      setShowConfig(false);
      setJsonInput('');
      addToast(`Firebase connected (${nextMeta.projectId})! Ready for Google Sign-In.`);
      onAuthChanged?.(null, nextMeta);
    } catch (err) {
      setErrorMsg(err.message || 'Invalid Firebase config JSON.');
      addToast(err.message || 'Invalid Firebase config.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnectConfig = async () => {
    setBusy(true);
    try {
      const nextMeta = await clearRuntimeFirebaseConfig();
      setMeta(nextMeta);
      onAuthChanged?.(null, nextMeta);
      addToast('Disconnected runtime Firebase config.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await signOutAccount();
      onAuthChanged?.(null);
      addToast('Signed out.');
    } finally {
      setBusy(false);
    }
  };

  const safePhoto = cloudUser?.photoURL && isSafeImgSrc(cloudUser.photoURL) ? cloudUser.photoURL : '';
  const isGoogleUser = cloudUser?.providerData?.some((p) => p.providerId === 'google.com');

  const card = (
    <div
      onClick={(e) => e.stopPropagation()}
      className="animate-modal-in w-full max-w-md max-h-[94vh] overflow-y-auto rounded-2xl bg-[#0D101B] border border-white/[0.12] shadow-2xl"
    >
      {/* Header */}
      <div className="px-4 py-3 bg-[#080A12] border-b border-white/[0.08] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center">
            <GoogleLogo className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-zinc-100 font-display">
              {cloudUser ? 'Google Account & Vault' : 'Sign in with Google'}
            </h2>
            <div className="text-[10px] font-mono text-zinc-400">
              {meta.configured ? `Firebase: ${meta.projectId}` : 'Offline-First · Setup Optional'}
            </div>
          </div>
        </div>
        {!isGate && (
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/[0.06] text-zinc-400"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-4 space-y-3 text-xs">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 space-y-2 text-[11px] leading-relaxed">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
            {errorMsg.includes('not authorized in Firebase Auth') && typeof window !== 'undefined' && (
              <div className="flex flex-wrap gap-1.5 pl-6">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(window.location.hostname);
                    addToast?.(`Copied "${window.location.hostname}"!`);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-mono text-[10px]"
                >
                  Copy: {window.location.hostname}
                </button>
                {meta.projectId && (
                  <a
                    href={`https://console.firebase.google.com/project/${encodeURIComponent(meta.projectId)}/authentication/settings`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#05060A] font-semibold text-[10px]"
                  >
                    Open Firebase Auth Settings ↗
                  </a>
                )}
              </div>
            )}
          </div>
        )}

        {/* Signed-In Account View */}
        {cloudUser ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#111626] border border-emerald-500/25 flex items-center gap-3.5">
              {safePhoto ? (
                <img
                  src={safePhoto}
                  alt={cloudUser.displayName || 'User'}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full object-cover border-2 border-emerald-400/60"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center text-indigo-200">
                  <User className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="text-sm font-semibold text-zinc-100 truncate">
                  {cloudUser.displayName || (cloudUser.isAnonymous ? 'Guest User' : 'Account User')}
                </div>
                {cloudUser.email && (
                  <div className="text-[11px] text-zinc-400 truncate">{cloudUser.email}</div>
                )}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-mono text-emerald-300">
                    <ShieldCheck className="w-3 h-3" />
                    {isGoogleUser ? 'Google Verified' : 'Guest Auth'}
                  </span>
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(cloudUser.uid);
                      setCopiedUid(true);
                      setTimeout(() => setCopiedUid(false), 1500);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.05] text-[10px] font-mono text-zinc-400 hover:text-zinc-200"
                  >
                    {copiedUid ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    {cloudUser.uid.slice(0, 8)}...
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={onPushCloud}
                className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <CloudUpload className="w-3.5 h-3.5" /> Push Vault
              </button>
              <button
                onClick={onPullCloud}
                className="py-2.5 rounded-xl bg-[#161B2A] hover:bg-[#1E2538] border border-white/[0.08] text-zinc-200 font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <CloudDownload className="w-3.5 h-3.5" /> Pull Vault
              </button>
            </div>

            {lastSync && (
              <div className="text-[10px] font-mono text-center text-zinc-500">
                Last cloud sync: {new Date(lastSync).toLocaleString()}
              </div>
            )}

            <button
              disabled={busy}
              onClick={handleSignOut}
              className="w-full py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 font-semibold flex items-center justify-center gap-1.5 transition"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        ) : (
          /* Signed-Out Login View */
          <div className="space-y-3.5">
            <div className="p-3.5 rounded-xl bg-[#111626] border border-white/[0.07] space-y-1 text-[11px] text-zinc-300 leading-relaxed">
              <div className="flex items-center gap-1.5 font-semibold text-[#D4AF37]">
                <Cloud className="w-3.5 h-3.5" /> Real Firebase Google Authentication
              </div>
              <p className="text-zinc-400">
                Sign in with your Google Account to sync your chats, gallery, storyboards, and Star
                Map across devices via Firestore.
              </p>
            </div>

            <button
              disabled={busy}
              onClick={handleGoogleSignIn}
              className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-zinc-100 text-zinc-900 font-semibold text-xs flex items-center justify-center gap-2.5 shadow-lg transition disabled:opacity-60"
            >
              <GoogleLogo className="w-4 h-4" />
              {busy ? 'Connecting...' : 'Continue with Google'}
            </button>

            <button
              disabled={busy}
              onClick={handleGuestSignIn}
              className="w-full py-2.5 px-4 rounded-xl bg-[#161B2A] hover:bg-[#1E2538] border border-white/[0.09] text-zinc-200 font-medium text-xs transition"
            >
              {meta.configured ? 'Continue as Guest (Anonymous)' : 'Continue Offline (No Login Needed)'}
            </button>
          </div>
        )}

        {/* Optional Launch Gate Toggle */}
        <label className="flex items-center justify-between p-3 rounded-xl bg-[#0B0D14] border border-white/[0.07] cursor-pointer">
          <div>
            <div className="text-[11px] font-medium text-zinc-200">Require Google Login on Launch</div>
            <div className="text-[10px] text-zinc-500">Show this sign-in screen when app opens</div>
          </div>
          <input
            type="checkbox"
            checked={Boolean(settings?.requireGoogleLogin)}
            onChange={(e) => setSettings((p) => ({ ...p, requireGoogleLogin: e.target.checked }))}
            className="w-4 h-4 accent-[#D4AF37]"
          />
        </label>

        {/* Runtime Firebase Config Drawer */}
        <div className="border-t border-white/[0.07] pt-3 space-y-2.5">
          <button
            type="button"
            onClick={() => setShowConfig((p) => !p)}
            className="w-full flex items-center justify-between text-[11px] text-zinc-400 hover:text-zinc-200"
          >
            <span className="flex items-center gap-1.5">
              <Settings2 className="w-3.5 h-3.5 text-sky-400" />
              {meta.configured ? `Firebase Config (${meta.source})` : 'Connect Firebase Project Config'}
            </span>
            <span className="font-mono text-[10px] text-sky-400">{showConfig ? 'Hide' : 'Configure'}</span>
          </button>

          {showConfig && (
            <form onSubmit={handleSaveConfig} className="space-y-2 p-2.5 rounded-xl bg-[#080A12] border border-white/[0.08]">
              <textarea
                rows={2}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder='Paste Firebase config JSON: {"apiKey":"...","authDomain":"...","projectId":"...","appId":"..."}'
                className="w-full bg-[#10131E] border border-white/[0.09] rounded-lg px-2.5 py-1.5 font-mono text-[10px] text-zinc-200 resize-none"
              />
              <div className="text-[10px] text-center text-zinc-500 font-mono">— or fill fields —</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  placeholder="projectId"
                  className="bg-[#10131E] border border-white/[0.09] rounded-lg px-2.5 py-1.5 font-mono text-[10px]"
                />
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="apiKey"
                  className="bg-[#10131E] border border-white/[0.09] rounded-lg px-2.5 py-1.5 font-mono text-[10px]"
                />
                <input
                  value={authDomain}
                  onChange={(e) => setAuthDomain(e.target.value)}
                  placeholder="authDomain (optional)"
                  className="bg-[#10131E] border border-white/[0.09] rounded-lg px-2.5 py-1.5 font-mono text-[10px]"
                />
                <input
                  value={appIdInput}
                  onChange={(e) => setAppIdInput(e.target.value)}
                  placeholder="appId (optional)"
                  className="bg-[#10131E] border border-white/[0.09] rounded-lg px-2.5 py-1.5 font-mono text-[10px]"
                />
              </div>
              <input
                value={databaseId}
                onChange={(e) => setDatabaseId(e.target.value)}
                placeholder="firestoreDatabaseId (optional, leave blank for default)"
                className="w-full bg-[#10131E] border border-white/[0.09] rounded-lg px-2.5 py-1.5 font-mono text-[10px]"
              />
              <div className="flex items-center justify-between gap-2 pt-1">
                {meta.source === 'local' ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDisconnectConfig}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 text-[10px] flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" /> Disconnect
                  </button>
                ) : (
                  <span className="text-[10px] text-zinc-500">Stored locally in browser</span>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className="px-3.5 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#05060A] font-semibold text-[11px]"
                >
                  Save &amp; Connect
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );

  if (isGate) {
    return (
      <div className="fixed inset-0 z-50 studio-shell-bg flex items-center justify-center p-4">
        {card}
      </div>
    );
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      {card}
    </div>
  );
}
