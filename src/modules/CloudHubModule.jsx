import React, { useState } from 'react';
import {
  Sparkles, Cloud, CloudUpload, CloudDownload, Cpu, Terminal, Trash2, Settings2,
  ExternalLink, Link2, RefreshCw, ShieldCheck, Globe, Database, FolderOpen, FileText, Table2, Mail,
} from 'lucide-react';
import {
  getFirebaseMeta, signInAsGuest, signInWithGoogle, signOutAccount,
} from '../lib/firebase.js';
import { GoogleLogo } from '../components/GoogleAuthModal.jsx';
import { ApiKeyVaultCard } from '../components/ApiKeyVaultCard.jsx';
import { countConfiguredKeys, EMPTY_API_KEYS } from '../lib/keyVault.js';
import { isSafeImgSrc, resolveAiEndpoint, validateSafeUrl } from '../lib/security.js';
import { fetchJsonWithTimeout } from '../lib/voice.js';

export function CloudHubModule({
  settings,
  setSettings,
  sessionKey,
  setSessionKey,
  colabToken,
  setColabToken,
  apiKeys,
  vaultMeta,
  onSaveApiKeys,
  onUnlockApiKeys,
  onDeleteApiKeys,
  nodes,
  setNodes,
  cloudUser,
  lastSync,
  onPushCloud,
  onPullCloud,
  onOpenAuth,
  onShowScript,
  addToast,
}) {
  const [newNodeName, setNewNodeName] = useState('');
  const [newNodeUrl, setNewNodeUrl] = useState('');
  const [aiPing, setAiPing] = useState('');
  const [checkingAll, setCheckingAll] = useState(false);

  const pingNode = async (node) => {
    const chk = validateSafeUrl(node.url);
    if (!chk.valid) return addToast(chk.reason, 'error');
    const t0 = performance.now();
    try {
      const res = await fetchJsonWithTimeout(
        `${chk.url}/health`,
        { headers: colabToken ? { Authorization: `Bearer ${colabToken}` } : {} },
        null,
        6000
      );
      const ms = Math.round(performance.now() - t0);
      setNodes((prev) =>
        prev.map((n) =>
          n.id === node.id
            ? { ...n, status: 'online', gpu: res.gpu || 'GPU', vram: res.vram || '—', latencyMs: ms }
            : n
        )
      );
      addToast(`${node.name} Online (${ms}ms)`);
    } catch {
      setNodes((prev) =>
        prev.map((n) => (n.id === node.id ? { ...n, status: 'offline', latencyMs: null } : n))
      );
      addToast(`${node.name} unreachable.`, 'error');
    }
  };

  const testGeminiPing = async () => {
    setAiPing('Pinging...');
    const t0 = performance.now();
    try {
      const endpoint = resolveAiEndpoint(settings, sessionKey, { wantsImage: false });
      await fetchJsonWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: settings.apiMode === 'proxy' ? settings.geminiModel : undefined,
            contents: [{ parts: [{ text: 'ping' }] }],
          }),
        },
        null,
        12000
      );
      setAiPing(`Online · ${Math.round(performance.now() - t0)} ms`);
    } catch (err) {
      setAiPing(`Offline / Key Required (${err.message})`);
    }
  };

  const checkAllTools = async () => {
    setCheckingAll(true);
    try {
      await Promise.allSettled([
        testGeminiPing(),
        ...nodes.map((n) => pingNode(n)),
      ]);
      addToast('Connection check complete.');
    } finally {
      setCheckingAll(false);
    }
  };

  const fbMeta = getFirebaseMeta();
  const keysCount = countConfiguredKeys(apiKeys || EMPTY_API_KEYS);
  const onlineNodes = nodes.filter((n) => n.status === 'online').length;
  const connectedTools = [
    {
      name: 'Live App',
      sub: 'royal45778.github.io',
      status: 'HTTPS Live',
      ok: true,
      url: 'https://royal45778.github.io/royal-ai-omni-studio/',
      icon: Globe,
    },
    {
      name: 'GitHub Repo',
      sub: 'Royal45778/royal-ai-omni-studio',
      status: 'Connected',
      ok: true,
      url: 'https://github.com/Royal45778/royal-ai-omni-studio',
      icon: Link2,
    },
    {
      name: 'Firebase Auth',
      sub: fbMeta.projectId || 'Not configured',
      status: cloudUser ? 'Signed In' : fbMeta.configured ? 'Ready' : 'Offline',
      ok: Boolean(fbMeta.configured),
      url: fbMeta.projectId
        ? `https://console.firebase.google.com/project/${fbMeta.projectId}/authentication/settings`
        : 'https://console.firebase.google.com/',
      icon: ShieldCheck,
    },
    {
      name: 'Firestore DB',
      sub: fbMeta.databaseId || 'royal-ai-hub-db',
      status: lastSync ? 'Synced' : fbMeta.configured ? 'Ready' : 'Local',
      ok: Boolean(fbMeta.configured),
      url: fbMeta.projectId
        ? `https://console.firebase.google.com/project/${fbMeta.projectId}/firestore/databases/${fbMeta.databaseId || 'royal-ai-hub-db'}/data`
        : 'https://console.firebase.google.com/',
      icon: Database,
    },
    {
      name: 'Google Colab GPU',
      sub: `${nodes.length} node(s) configured`,
      status: onlineNodes > 0 ? `${onlineNodes} Online` : 'Idle',
      ok: onlineNodes > 0,
      url: 'https://colab.research.google.com/',
      icon: Cpu,
    },
    {
      name: 'Google Drive',
      sub: 'Backups & Source ZIP',
      status: 'Connected',
      ok: true,
      url: 'https://drive.google.com/drive/my-drive',
      icon: FolderOpen,
    },
    {
      name: 'Google Docs',
      sub: 'Guide & Colab Setup',
      status: 'Connected',
      ok: true,
      url: 'https://docs.google.com/document/',
      icon: FileText,
    },
    {
      name: 'Google Sheets',
      sub: '100 Settings Catalog',
      status: 'Connected',
      ok: true,
      url: 'https://docs.google.com/spreadsheets/',
      icon: Table2,
    },
    {
      name: 'Gmail',
      sub: 'Summary Drafts & Alerts',
      status: 'Connected',
      ok: true,
      url: 'https://mail.google.com/',
      icon: Mail,
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="lg:col-span-2 royal-glass p-5 rounded-xl border border-[#D4AF37]/20 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-semibold text-[#D4AF37] text-sm flex items-center gap-2">
              <Link2 className="w-4 h-4" /> Connected Tools Hub
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-mono text-emerald-300">
                {connectedTools.length} Tools · {keysCount} Key(s)
              </span>
            </div>
            <div className="text-[11px] text-zinc-400 mt-0.5">
              Quick launchers for all connected cloud, AI, hosting, and Workspace tools (no private file IDs exposed in public code).
            </div>
          </div>
          <button
            type="button"
            disabled={checkingAll}
            onClick={checkAllTools}
            className="px-3 py-1.5 rounded-lg bg-[#161B2A] hover:bg-[#1E2538] border border-white/[0.08] text-sky-300 font-medium flex items-center gap-1.5 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingAll ? 'animate-spin' : ''}`} />
            {checkingAll ? 'Checking...' : 'Check All'}
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {connectedTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <a
                key={tool.name}
                href={tool.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-3 rounded-xl bg-[#0B0D14] hover:bg-[#111522] border border-white/[0.07] hover:border-[#D4AF37]/40 flex items-center justify-between gap-2.5 transition group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-2 rounded-lg bg-white/[0.04] text-[#D4AF37] shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-zinc-200 truncate">{tool.name}</div>
                    <div className="text-[10px] font-mono text-zinc-500 truncate">{tool.sub}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono ${
                      tool.ok
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-zinc-500/15 text-zinc-400'
                    }`}
                  >
                    {tool.status}
                  </span>
                  <ExternalLink className="w-3 h-3 text-zinc-500 group-hover:text-[#D4AF37]" />
                </div>
              </a>
            );
          })}
        </div>
      </div>

      <ApiKeyVaultCard
        apiKeys={apiKeys}
        vaultMeta={vaultMeta}
        cloudUser={cloudUser}
        onSaveApiKeys={onSaveApiKeys}
        onUnlockApiKeys={onUnlockApiKeys}
        onDeleteApiKeys={onDeleteApiKeys}
        onOpenAuth={onOpenAuth}
        addToast={addToast}
      />

      <div className="royal-glass p-5 rounded-xl border border-white/[0.08] space-y-3 text-xs">
        <div className="font-semibold text-[#D4AF37] flex items-center gap-1.5">
          <Sparkles className="w-4 h-4" /> Google AI Studio (Gemini API)
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setSettings({ ...settings, apiMode: 'proxy' })}
            className={`flex-1 py-1.5 rounded-lg border transition ${
              settings.apiMode === 'proxy'
                ? 'border-emerald-500 text-emerald-300 bg-emerald-500/10'
                : 'border-white/[0.08] text-zinc-400'
            }`}
          >
            Backend Proxy (/api/ai)
          </button>
          <button
            onClick={() => setSettings({ ...settings, apiMode: 'direct' })}
            className={`flex-1 py-1.5 rounded-lg border transition ${
              settings.apiMode === 'direct'
                ? 'border-sky-500 text-sky-300 bg-sky-500/10'
                : 'border-white/[0.08] text-zinc-400'
            }`}
          >
            RAM-Only Key
          </button>
        </div>
        {settings.apiMode === 'direct' ? (
          <input
            type="password"
            value={sessionKey}
            onChange={(e) => setSessionKey(e.target.value)}
            placeholder="Gemini API Key (RAM-only, cleared on lock/refresh)"
            className="w-full bg-[#0B0D14] border border-white/[0.08] rounded-lg px-3 py-2 font-mono"
          />
        ) : (
          <input
            value={settings.proxyUrl}
            onChange={(e) => setSettings({ ...settings, proxyUrl: e.target.value })}
            placeholder="/api/ai"
            className="w-full bg-[#0B0D14] border border-white/[0.08] rounded-lg px-3 py-2 font-mono"
          />
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
            value={settings.geminiModel}
            onChange={(e) => setSettings({ ...settings, geminiModel: e.target.value })}
            className="w-full bg-[#0B0D14] border border-white/[0.08] rounded-lg px-3 py-2"
          >
            <option value="gemini-2.5-flash">Text: gemini-2.5-flash</option>
            <option value="gemini-2.5-pro">Text: gemini-2.5-pro</option>
          </select>
          <select
            value={settings.imageModel || 'gemini-2.5-flash-image'}
            onChange={(e) => setSettings({ ...settings, imageModel: e.target.value })}
            className="w-full bg-[#0B0D14] border border-white/[0.08] rounded-lg px-3 py-2"
          >
            <option value="gemini-2.5-flash-image">Image: gemini-2.5-flash-image</option>
            <option value="gemini-2.0-flash-exp-image-generation">Image: gemini-2.0-flash-exp</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            onClick={testGeminiPing}
            className="px-3.5 py-1.5 rounded-lg bg-[#161B2A] border border-white/[0.08] text-sky-300"
          >
            Test Connection
          </button>
          {aiPing && <span className="font-mono text-[11px] text-zinc-400">{aiPing}</span>}
        </div>
      </div>

      <div className="royal-glass p-5 rounded-xl border border-white/[0.08] space-y-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="font-semibold text-emerald-400 flex items-center gap-1.5">
            <Cloud className="w-4 h-4" /> Google Login &amp; Firestore Sync
          </div>
          <button
            onClick={onOpenAuth}
            className="text-[10px] font-mono text-sky-400 hover:underline flex items-center gap-1"
          >
            <Settings2 className="w-3 h-3" /> {getFirebaseMeta().configured ? 'Manage' : 'Setup'}
          </button>
        </div>
        <div className="p-3 rounded-lg bg-[#0B0D14] border border-white/[0.06] flex items-center gap-3">
          {cloudUser?.photoURL && isSafeImgSrc(cloudUser.photoURL) && (
            <img
              src={cloudUser.photoURL}
              alt={cloudUser.displayName || 'User'}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border border-emerald-400/50 shrink-0"
            />
          )}
          <div className="min-w-0 space-y-0.5">
            <div className={cloudUser ? 'text-emerald-400 font-semibold truncate' : 'text-zinc-300'}>
              {cloudUser
                ? cloudUser.displayName || cloudUser.email || `Signed in (${cloudUser.uid.slice(0, 8)}...)`
                : getFirebaseMeta().configured
                  ? `Ready (${getFirebaseMeta().projectId})`
                  : 'Local Offline Mode (Firebase setup optional)'}
            </div>
            {cloudUser?.email && (
              <div className="text-[10px] text-zinc-400 truncate">{cloudUser.email}</div>
            )}
            {lastSync && (
              <div className="text-[10px] font-mono text-zinc-500">
                Last sync: {new Date(lastSync).toLocaleString()}
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!cloudUser ? (
            <>
              <button
                onClick={async () => {
                  if (!getFirebaseMeta().configured) return onOpenAuth?.();
                  try {
                    const res = await signInWithGoogle();
                    if (res.user) addToast(`Signed in as ${res.user.displayName || res.user.email}!`);
                  } catch (e) {
                    addToast(e.message, 'error');
                  }
                }}
                className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-zinc-100 text-zinc-900 font-semibold flex items-center gap-2 transition"
              >
                <GoogleLogo className="w-3.5 h-3.5" /> Sign in with Google
              </button>
              <button
                onClick={async () => {
                  if (!getFirebaseMeta().configured) return onOpenAuth?.();
                  try {
                    await signInAsGuest();
                    addToast('Signed in as Guest.');
                  } catch (e) {
                    addToast(e.message, 'error');
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-[#161B2A] border border-white/[0.08] text-zinc-300"
              >
                Guest Auth
              </button>
            </>
          ) : (
            <>
              <button
                onClick={onPushCloud}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white flex items-center gap-1"
              >
                <CloudUpload className="w-3.5 h-3.5" /> Push Vault
              </button>
              <button
                onClick={onPullCloud}
                className="px-3 py-1.5 rounded-lg bg-[#161B2A] flex items-center gap-1"
              >
                <CloudDownload className="w-3.5 h-3.5" /> Pull Vault
              </button>
              <button
                onClick={() => signOutAccount().then(() => addToast('Signed out.'))}
                className="px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-300"
              >
                Sign Out
              </button>
            </>
          )}
        </div>
      </div>

      <div className="lg:col-span-2 royal-glass p-5 rounded-xl border border-white/[0.08] space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-sky-400 flex items-center gap-1.5">
            <Cpu className="w-4 h-4" /> Google Cloud Colab GPU Pool
          </span>
          <button
            onClick={onShowScript}
            className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#05060A] font-semibold flex items-center gap-1"
          >
            <Terminal className="w-3.5 h-3.5" /> Copy Colab Setup Script
          </button>
        </div>
        <input
          type="password"
          value={colabToken}
          onChange={(e) => setColabToken(e.target.value)}
          placeholder="Colab Bearer Token (RAM-only)"
          className="w-full max-w-md bg-[#0B0D14] border border-white/[0.08] rounded-lg px-3 py-2 font-mono"
        />
        <div className="space-y-2">
          {nodes.map((n) => (
            <div
              key={n.id}
              className="p-3 rounded-lg bg-[#0B0D14] border border-white/[0.06] flex flex-wrap items-center justify-between gap-2"
            >
              <div>
                <div className="font-semibold text-zinc-200">
                  {n.name}{' '}
                  <span
                    className={`ml-2 text-[10px] font-mono ${
                      n.status === 'online' ? 'text-emerald-400' : 'text-zinc-500'
                    }`}
                  >
                    ● {n.status}
                    {n.latencyMs != null ? ` (${n.latencyMs}ms)` : ''}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-zinc-500">{n.url}</div>
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={() => pingNode(n)}
                  className="px-2.5 py-1 rounded bg-[#161B2A] text-sky-300"
                >
                  Ping /health
                </button>
                <button
                  onClick={() => setNodes((p) => p.filter((x) => x.id !== n.id))}
                  className="p-1.5 rounded bg-[#161B2A] text-zinc-400 hover:text-rose-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 pt-2">
          <input
            value={newNodeName}
            onChange={(e) => setNewNodeName(e.target.value)}
            placeholder="Node name"
            className="bg-[#0B0D14] border border-white/[0.08] rounded-lg px-3 py-1.5"
          />
          <input
            value={newNodeUrl}
            onChange={(e) => setNewNodeUrl(e.target.value)}
            placeholder="https://xxx.trycloudflare.com"
            className="flex-1 min-w-[200px] bg-[#0B0D14] border border-white/[0.08] rounded-lg px-3 py-1.5 font-mono"
          />
          <button
            onClick={() => {
              const chk = validateSafeUrl(newNodeUrl);
              if (!chk.valid) return addToast(chk.reason, 'error');
              setNodes((p) => [
                ...p,
                {
                  id: `colab-${Date.now()}`,
                  name: newNodeName.trim() || 'Colab Node',
                  url: chk.url,
                  status: 'offline',
                  gpu: '—',
                  vram: '—',
                  active: true,
                },
              ]);
              setNewNodeName('');
              setNewNodeUrl('');
              addToast('HTTPS node added.');
            }}
            className="px-4 py-1.5 rounded-lg bg-sky-600 text-white font-semibold"
          >
            + Add Node
          </button>
        </div>
      </div>
    </div>
  );
}
