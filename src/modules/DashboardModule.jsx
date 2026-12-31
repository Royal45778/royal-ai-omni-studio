import React from 'react';
import {
  MessageSquare, Layers, Compass, Cloud, Shield, Image as ImageIcon,
  Sliders, Sparkles, Flame, ArrowRight, CheckCircle2, Database,
  AlertTriangle, XCircle, Cpu,
} from 'lucide-react';
import { getFirebaseMeta } from '../lib/firebase.js';

export function DashboardModule({
  chats,
  gallery,
  storyboards,
  starNodes,
  storageMB,
  settings,
  authUser,
  aiStatus,
  lastSync,
  onNavigate,
  onOpenAuth,
  onExportBackup,
  onOpenPrivacy,
}) {
  const fbStatus = getFirebaseMeta();
  const msgCount = Object.values(chats || {}).reduce(
    (sum, list) =>
      sum + (Array.isArray(list) ? list.filter((m) => m?.status !== 'CONNECTION ERROR').length : 0),
    0
  );
  const recentMoments = Array.isArray(settings?.recentMoments)
    ? settings.recentMoments.slice(0, 6)
    : [];

  const apiPill =
    aiStatus?.state === 'online'
      ? { label: 'ONLINE AI', cls: 'text-emerald-400', Icon: CheckCircle2 }
      : aiStatus?.state === 'error'
        ? { label: 'ERROR', cls: 'text-rose-400', Icon: XCircle }
        : aiStatus?.state === 'checking'
          ? { label: 'Checking…', cls: 'text-sky-400', Icon: Cpu }
          : { label: 'Offline', cls: 'text-amber-400', Icon: AlertTriangle };
  const ApiIcon = apiPill.Icon;

  const cloudDbLabel = authUser
    ? `${fbStatus.databaseId || 'royal-ai-hub-db'} · Signed In`
    : fbStatus.configured
      ? `${fbStatus.projectId} · Sign In`
      : 'Local IndexedDB';

  const stats = [
    { label: 'AI Messages', value: msgCount, accent: '#38BDF8', icon: MessageSquare },
    { label: 'Storyboard Frames', value: storyboards.length, accent: '#D4AF37', icon: Layers },
    { label: 'Gallery Items', value: gallery.length, accent: '#F472B6', icon: ImageIcon },
    { label: 'Star Realms', value: starNodes.length, accent: '#34D399', icon: Compass },
  ];

  const tools = [
    {
      id: 'chat',
      label: 'AI Assistant Chat',
      desc: 'Online backend AI chat (Hinglish & English) with Stop, Retry, TTS voice & explicit fallback status.',
      icon: MessageSquare,
      accent: '#38BDF8',
    },
    {
      id: 'settings',
      label: 'ROYAL AI Provider Center',
      desc: 'Configure provider, model, backend URL, temperature, max tokens, test connection & 100 settings.',
      icon: Sliders,
      accent: '#FBBF24',
    },
    {
      id: 'studio',
      label: 'Visual 3D Studio',
      desc: 'Color grade images, craft AI prompts, edit storyboard captions & run Colab GPU renders.',
      icon: Layers,
      accent: '#D4AF37',
    },
    {
      id: 'starmap',
      label: 'Quantum Star Map',
      desc: 'Interactive cosmic realm explorer with smooth pan, zoom, custom nodes & warp animation.',
      icon: Compass,
      accent: '#34D399',
    },
    {
      id: 'cloud',
      label: 'Cloud & Firebase Sync',
      desc: 'Google Login with Firestore owner-only workspace backup & cross-device restore.',
      icon: Cloud,
      accent: '#A78BFA',
    },
    {
      id: 'shield',
      label: 'Turbo & Shield',
      desc: 'Session protection, privacy blur, secure export gate & performance guardrails.',
      icon: Shield,
      accent: '#FB7185',
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-5 animate-page-fade">
      {/* Hero Banner */}
      <div className="royal-glass rounded-2xl border border-white/[0.08] p-4 sm:p-6 relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[10px] font-mono text-[#D4AF37]">
              <Sparkles className="w-3 h-3" /> ROYAL AI OMNI-STUDIO v18.0
            </div>
            <h1 className="text-xl sm:text-3xl font-bold font-display tracking-tight text-white">
              Clean, fast AI workspace — synced honestly.
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Call Gemini, Groq, OpenRouter, or OpenAI-compatible APIs directly from your browser
              (optional Node.js backend supported), design visuals in Studio, and sync workspace data with Firebase.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                onClick={() => onNavigate('chat')}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#05060A] text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <MessageSquare className="w-3.5 h-3.5" /> Start AI Chat
              </button>
              <button
                onClick={() => onNavigate('settings')}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#161B2A] hover:bg-[#1E2538] border border-white/[0.1] text-zinc-100 text-xs font-medium flex items-center gap-1.5 transition"
              >
                <Cpu className="w-3.5 h-3.5 text-[#D4AF37]" /> AI Provider Center
              </button>
              <button
                onClick={onOpenAuth}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#101422] hover:bg-[#1A2036] border border-white/[0.1] text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition"
              >
                <Cloud className="w-3.5 h-3.5 text-sky-400" />
                {authUser ? `Signed in: ${(authUser.displayName || authUser.email || '').split(' ')[0]}` : 'Google Login'}
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-[#0B0D14]/90 border border-white/[0.08] p-4 w-full lg:w-auto lg:min-w-[270px] space-y-2.5 text-xs">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-zinc-500">
              <span>Live System Status</span>
              <button
                onClick={() => onNavigate('settings')}
                className={`${apiPill.cls} flex items-center gap-1 hover:underline`}
              >
                <ApiIcon className="w-3 h-3" /> {apiPill.label}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400 flex items-center gap-1.5 shrink-0">
                <Cpu className="w-3.5 h-3.5 text-[#D4AF37]" /> AI Engine
              </span>
              <span className="font-mono text-[11px] text-zinc-200 truncate max-w-[155px]">
                {settings?.aiProvider || 'gemini'} / {settings?.aiModel || settings?.geminiModel || 'gemini-2.5-flash'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400 flex items-center gap-1.5 shrink-0">
                <Database className="w-3.5 h-3.5 text-sky-400" /> Cloud DB
              </span>
              <span className="font-mono text-[11px] text-zinc-200 truncate max-w-[155px]">
                {cloudDbLabel}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400 flex items-center gap-1.5 shrink-0">
                <Flame className="w-3.5 h-3.5 text-amber-400" /> Local Storage
              </span>
              <span className="font-mono text-[11px] text-sky-300">{storageMB} MB</span>
            </div>
            {lastSync && (
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-zinc-500">
                <span>Last Cloud Sync</span>
                <span>{new Date(lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            )}
            <div className="pt-2 border-t border-white/[0.06] flex gap-2">
              <button
                onClick={onExportBackup}
                className="flex-1 min-h-[36px] py-1.5 rounded-lg bg-[#161B2A] hover:bg-[#1E2538] text-[11px] text-zinc-200 transition"
              >
                Secure Export
              </button>
              <button
                onClick={onOpenPrivacy}
                className="flex-1 min-h-[36px] py-1.5 rounded-lg bg-[#161B2A] hover:bg-[#1E2538] text-[11px] text-zinc-400 transition"
              >
                Privacy
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.label}
              className="royal-glass p-3.5 sm:p-4 rounded-xl border border-white/[0.08] flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-[11px] text-zinc-400 truncate">{s.label}</div>
                <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums mt-0.5" style={{ color: s.accent }}>
                  {s.value}
                </div>
              </div>
              <div
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center border border-white/[0.08] shrink-0"
                style={{ backgroundColor: `${s.accent}18` }}
              >
                <Icon className="w-4 h-4 sm:w-4.5 sm:h-4.5" style={{ color: s.accent }} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Module Launcher Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {tools.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => onNavigate(t.id)}
              className="royal-glass p-4 rounded-xl border border-white/[0.08] hover:border-white/20 text-left flex flex-col justify-between gap-3 transition group"
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center border border-white/[0.08]"
                  style={{ backgroundColor: `${t.accent}1A` }}
                >
                  <Icon className="w-4 h-4" style={{ color: t.accent }} />
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-200 group-hover:translate-x-0.5 transition" />
              </div>
              <div className="space-y-1">
                <div className="text-sm font-semibold font-display text-zinc-100">{t.label}</div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">{t.desc}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Recent Activity */}
      {recentMoments.length > 0 && (
        <div className="royal-glass p-4 rounded-xl border border-white/[0.08] space-y-2.5">
          <div className="text-[10px] uppercase tracking-widest text-zinc-500 font-semibold">
            Recent Activity
          </div>
          <div className="flex flex-wrap gap-2">
            {recentMoments.map((m) => (
              <span
                key={m.id}
                className="px-2.5 py-1 rounded-full bg-[#0B0D14] border border-white/[0.07] text-[11px] text-zinc-300 flex items-center gap-1.5"
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: m.color || '#38BDF8' }} />
                {m.text}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
