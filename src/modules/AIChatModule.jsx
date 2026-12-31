import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Send, Trash2, Search, Copy, Check, Volume2, Square, EyeOff, Eye, Sparkles,
} from 'lucide-react';
import { LIMITS } from '../lib/constants.js';
import { speakText } from '../lib/voice.js';
import { RichText } from '../components/RichText.jsx';

const QUICK_PROMPTS = [
  'Give me a clean React folder structure for a SaaS app',
  'Write a cinematic 3D sci-fi image prompt for Studio',
  'Explain Firebase Firestore security rules simply',
  'Help me brainstorm 5 unique app ideas in Hinglish',
];

const THREAD_ID = 'assistant-main';

export function AIChatModule({
  chats,
  settings,
  voices,
  onSaveThread,
  onToggleStealth,
  runTextAI,
  addToast,
}) {
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const endRef = useRef(null);

  const history = useMemo(() => (Array.isArray(chats?.[THREAD_ID]) ? chats[THREAD_ID] : []), [chats]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return history;
    return history.filter((m) => String(m.text || '').toLowerCase().includes(q));
  }, [history, query]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history.length, busy]);

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  };

  const handleSpeak = (msg) => {
    if (speakingId === msg.id) return stopSpeech();
    speakText(
      msg.text,
      null,
      voices,
      () => setSpeakingId(msg.id),
      () => setSpeakingId(null)
    );
  };

  const handleCopy = async (msg) => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      addToast('Copy failed', 'error');
    }
  };

  const handleSend = async (presetText = null) => {
    const text = (presetText ?? input).trim().slice(0, LIMITS.CHAT_MAX_CHARS);
    if (!text || busy) return;
    if (presetText === null) setInput('');

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      ts: Date.now(),
    };
    const nextHist = [...history, userMsg];
    await onSaveThread(THREAD_ID, nextHist);
    setBusy(true);

    try {
      const result = await runTextAI({
        userMessageText: text,
        prompt: `<user_message>${text}</user_message>`,
        history: nextHist.slice(-10),
        systemInstruction: `You are ROYAL AI Assistant (${settings.defaultLang || 'Hinglish'}). Give crisp, practical, well-structured answers.`,
      });
      const replyText = typeof result === 'string' ? result : result.text;
      const aiMsg = {
        id: `a-${Date.now()}`,
        role: 'model',
        text: replyText,
        engine: typeof result === 'object' ? result.engine : 'ai',
        ts: Date.now(),
      };
      await onSaveThread(THREAD_ID, [...nextHist, aiMsg]);
      if (settings?.autoSpeakReplies) {
        speakText(replyText, null, voices, () => setSpeakingId(aiMsg.id), () => setSpeakingId(null));
      }
    } catch (err) {
      addToast(err.message || 'AI reply failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const stealthCls = settings?.stealthMode ? 'stealth-blur' : '';

  return (
    <div className="royal-glass rounded-2xl border border-white/[0.08] flex flex-col h-[calc(100vh-145px)] min-h-[500px] overflow-hidden animate-page-fade">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 bg-[#0B0D14]/60">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <div>
            <div className="text-sm font-semibold font-display text-white">ROYAL AI Assistant</div>
            <div className="text-[10px] font-mono text-zinc-400">
              {history.length} messages · {settings?.defaultLang || 'Hinglish'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search chat..."
              className="pl-8 pr-3 py-1.5 w-36 sm:w-44 rounded-lg bg-[#05060A] border border-white/[0.08] text-xs"
            />
          </div>
          <button
            onClick={onToggleStealth}
            title="Toggle Stealth Blur"
            className={`p-1.5 rounded-lg border transition ${
              settings?.stealthMode
                ? 'bg-pink-500/20 border-pink-400/40 text-pink-300'
                : 'bg-[#10131E] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {settings?.stealthMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
          <button
            onClick={() => {
              stopSpeech();
              onSaveThread(THREAD_ID, []);
              addToast('Chat cleared.');
            }}
            title="Clear Chat"
            className="p-1.5 rounded-lg bg-[#10131E] hover:bg-rose-500/20 border border-white/[0.08] text-zinc-400 hover:text-rose-300 transition"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Message Feed */}
      <div className={`flex-1 overflow-y-auto p-4 space-y-3 ${stealthCls}`}>
        {visible.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-4 py-8">
            <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-[#D4AF37]" />
            </div>
            <div className="space-y-1 max-w-md">
              <h2 className="text-lg font-bold font-display text-white">How can I help today?</h2>
              <p className="text-xs text-zinc-400">
                Ask anything in English or Hinglish. Connect Gemini/OpenAI in Settings → Developer Settings for live LLM responses, or chat immediately in built-in offline mode.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-xl w-full pt-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  onClick={() => handleSend(q)}
                  className="p-3 rounded-xl bg-[#0B0D14] hover:bg-[#161B2A] border border-white/[0.08] text-left text-xs text-zinc-300 transition"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          visible.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed border ${
                  m.role === 'user'
                    ? 'bg-[#D4AF37]/15 border-[#D4AF37]/35 text-zinc-100'
                    : 'bg-[#0B0D14] border-white/[0.08] text-zinc-200'
                }`}
              >
                <RichText text={m.text} />
                {m.role === 'model' && (
                  <div className="flex items-center justify-between gap-3 mt-2 pt-1.5 border-t border-white/[0.06] text-[10px] text-zinc-500">
                    <span className="font-mono uppercase">{m.engine || 'ai'}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleSpeak(m)}
                        className="hover:text-sky-300 flex items-center gap-1"
                      >
                        {speakingId === m.id ? <Square className="w-3 h-3 text-rose-400" /> : <Volume2 className="w-3 h-3" />}
                        {speakingId === m.id ? 'Stop' : 'Speak'}
                      </button>
                      <button
                        onClick={() => handleCopy(m)}
                        className="hover:text-emerald-300 flex items-center gap-1"
                      >
                        {copiedId === m.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        {copiedId === m.id ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
        {busy && (
          <div className="flex justify-start">
            <div className="px-4 py-2.5 rounded-2xl bg-[#0B0D14] border border-white/[0.08] text-xs text-zinc-400">
              Thinking…
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <div className="p-3 border-t border-white/[0.08] bg-[#0B0D14]/70 flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder="Message ROYAL AI Assistant..."
          className="flex-1 bg-[#05060A] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-xs"
        />
        <button
          disabled={busy || !input.trim()}
          onClick={() => handleSend()}
          className="px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-40 text-[#05060A] text-xs font-semibold flex items-center gap-1.5 transition"
        >
          <Send className="w-3.5 h-3.5" /> Send
        </button>
      </div>
    </div>
  );
}
