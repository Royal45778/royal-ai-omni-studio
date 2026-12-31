import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Send, Trash2, Search, Copy, Check, Volume2, Square, EyeOff, Eye, Sparkles,
  RotateCcw, AlertTriangle, CheckCircle2, XCircle, Settings, Loader2,
  Image as ImageIcon, Download, Layers, BookmarkPlus, Globe2,
} from 'lucide-react';
import { LIMITS } from '../lib/constants.js';
import { extractImagePromptFromChat } from '../lib/aiClient.js';
import { isSafeImgSrc } from '../lib/security.js';
import { speakText } from '../lib/voice.js';
import { RichText } from '../components/RichText.jsx';
import { QuickKeyBar } from '../components/QuickKeyBar.jsx';

const QUICK_PROMPTS = [
  'Reply exactly with ROYAL-TEST-731.',
  '/image futuristic golden palace floating in clouds, 8k',
  'Image banao neon cyberpunk sports car in rain',
  'Explain Firebase Firestore rules simply in Hinglish',
];

const THREAD_ID = 'assistant-main';

function renderStatusBadge(status, kind) {
  if (status === 'ONLINE AI') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-[9px] font-mono font-semibold text-emerald-300">
        <CheckCircle2 className="w-2.5 h-2.5" /> {kind === 'image' ? 'GEMINI IMAGE' : 'ONLINE AI'}
      </span>
    );
  }
  if (status === 'CONNECTION ERROR') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-400/40 text-[9px] font-mono font-semibold text-rose-300">
        <XCircle className="w-2.5 h-2.5" /> CONNECTION ERROR
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-[9px] font-mono font-semibold text-amber-300">
      <AlertTriangle className="w-2.5 h-2.5" /> OFFLINE ASSISTANT
    </span>
  );
}

export function AIChatModule({
  chats,
  settings,
  setSettings,
  ramApiKey,
  setRamApiKey,
  voices,
  aiStatus,
  onSaveThread,
  onSaveGallery,
  onOpenInStudio,
  onRequestExport,
  onToggleStealth,
  onOpenSettings,
  runTextAI,
  runImageAI,
  addToast,
}) {
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [imageMode, setImageMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('');
  const [speakingId, setSpeakingId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const abortRef = useRef(null);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  const history = useMemo(() => (Array.isArray(chats?.[THREAD_ID]) ? chats[THREAD_ID] : []), [chats]);
  const realMessageCount = useMemo(
    () => history.filter((m) => m.status !== 'CONNECTION ERROR').length,
    [history]
  );
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return history;
    return history.filter((m) => String(m.text || '').toLowerCase().includes(q));
  }, [history, query]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history.length, busy]);

  useEffect(() => () => {
    abortRef.current?.abort();
  }, []);

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  };

  const stopGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
    setBusyLabel('');
    addToast?.('Generation stopped.');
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

  const executePrompt = async (promptText, baseHistory, forceImage = false) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);

    const detectedImgPrompt =
      forceImage
        ? promptText
        : settings?.autoDetectImageIntent !== false
          ? extractImagePromptFromChat(promptText)
          : null;

    if (detectedImgPrompt && runImageAI) {
      setBusyLabel(`Generating image via Gemini (${settings?.imageModel || 'gemini-3.1-flash-image'})…`);
      try {
        const res = await runImageAI({
          prompt: detectedImgPrompt,
          aspectRatio: settings?.studioDefaultAspect || '1:1',
          signal: controller.signal,
          returnMeta: true,
        });
        const dataUrl = typeof res === 'string' ? res : res.dataUrl;
        const modelUsed = typeof res === 'object' ? res.model : settings?.imageModel || 'gemini-3.1-flash-image';
        const caption = typeof res === 'object' && res.caption ? res.caption : `Generated image: ${detectedImgPrompt}`;
        const aiMsg = {
          id: `img-${Date.now()}`,
          role: 'model',
          kind: 'image',
          imageUrl: dataUrl,
          text: caption,
          status: 'ONLINE AI',
          provider: 'gemini',
          model: modelUsed,
          latencyMs: typeof res === 'object' ? res.latencyMs : null,
          promptRef: detectedImgPrompt,
          forceImage: true,
          ts: Date.now(),
        };
        await onSaveThread(THREAD_ID, [...baseHistory, aiMsg]);
        if (settings?.studioAutoSaveGallery !== false) {
          onSaveGallery?.({
            id: `gal-${Date.now()}`,
            url: dataUrl,
            prompt: detectedImgPrompt,
            charName: 'Gemini Chat',
            preset: modelUsed,
            createdAt: Date.now(),
          });
        }
        addToast?.(`Image generated via ${modelUsed}!`);
      } catch (err) {
        if (err?.name === 'AbortError') return;
        const errMsg = {
          id: `e-${Date.now()}`,
          role: 'model',
          status: 'CONNECTION ERROR',
          text: err.message || 'Image generation failed.',
          engine: err.code || 'IMAGE_ERROR',
          errorDetail: err.message || '',
          promptRef: detectedImgPrompt,
          forceImage: true,
          ts: Date.now(),
        };
        await onSaveThread(THREAD_ID, [...baseHistory, errMsg]);
        addToast(err.message || 'Image generation failed', 'error');
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setBusy(false);
        setBusyLabel('');
      }
      return;
    }

    setBusyLabel(`Contacting ${settings?.aiProvider || 'gemini'}…`);
    const contextMessages = baseHistory
      .filter((m) => m.status !== 'CONNECTION ERROR' && (m.role === 'user' || m.role === 'model') && m.kind !== 'image')
      .slice(-16)
      .map((m) => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: String(m.text || ''),
      }));

    try {
      const result = await runTextAI({
        userMessageText: promptText,
        prompt: promptText,
        history: contextMessages.slice(0, -1),
        systemInstruction: `You are ROYAL AI Assistant inside ROYAL AI Omni-Studio v18.0. Preferred language: ${settings?.defaultLang || 'Hinglish'} (match the user's language if they write in English). Follow exact formatting instructions when requested.`,
        signal: controller.signal,
      });

      const aiMsg = {
        id: `a-${Date.now()}`,
        role: 'model',
        text: result.text,
        status: result.status === 'ONLINE AI' ? 'ONLINE AI' : 'OFFLINE ASSISTANT',
        engine: result.engine || result.provider || 'ai',
        provider: result.provider || '',
        model: result.model || '',
        latencyMs: result.latencyMs ?? null,
        errorDetail: result.errorDetail || '',
        promptRef: promptText,
        ts: Date.now(),
      };
      await onSaveThread(THREAD_ID, [...baseHistory, aiMsg]);
      if (settings?.autoSpeakReplies && aiMsg.text) {
        speakText(aiMsg.text, null, voices, () => setSpeakingId(aiMsg.id), () => setSpeakingId(null));
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
      const errMsg = {
        id: `e-${Date.now()}`,
        role: 'model',
        status: 'CONNECTION ERROR',
        text: err.message || 'Unable to reach AI provider.',
        engine: err.code || 'ERROR',
        errorDetail: err.message || '',
        promptRef: promptText,
        ts: Date.now(),
      };
      await onSaveThread(THREAD_ID, [...baseHistory, errMsg]);
      addToast(err.message || 'AI request failed', 'error');
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setBusy(false);
      setBusyLabel('');
    }
  };

  const handleSend = async (presetText = null, forceImg = null) => {
    const text = (presetText ?? input).trim().slice(0, LIMITS.CHAT_MAX_CHARS);
    if (!text || busy) return;
    if (presetText === null) setInput('');
    const useImg = forceImg !== null ? forceImg : imageMode;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: useImg && !/^\/image/i.test(text) ? `/image ${text}` : text,
      ts: Date.now(),
    };
    const nextHist = [...history, userMsg];
    await onSaveThread(THREAD_ID, nextHist);
    await executePrompt(text, nextHist, useImg);
  };

  const handleRetry = async (msg) => {
    if (busy) return;
    const promptToRetry =
      msg?.promptRef ||
      [...history].reverse().find((m) => m.role === 'user')?.text ||
      '';
    if (!promptToRetry) return;
    const trimmed =
      history[history.length - 1]?.id === msg?.id ? history.slice(0, -1) : history;
    await onSaveThread(THREAD_ID, trimmed);
    await executePrompt(promptToRetry, trimmed, Boolean(msg?.forceImage));
  };

  const stealthCls = settings?.stealthMode ? 'stealth-blur' : '';
  const topPill =
    aiStatus?.state === 'online'
      ? { text: 'ONLINE AI', cls: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300' }
      : aiStatus?.state === 'error'
        ? { text: 'CONNECTION ERROR', cls: 'bg-rose-500/15 border-rose-400/35 text-rose-300' }
        : ramApiKey?.trim()
          ? { text: 'DIRECT READY', cls: 'bg-[#D4AF37]/15 border-[#D4AF37]/40 text-[#D4AF37]' }
          : { text: 'OFFLINE', cls: 'bg-amber-500/15 border-amber-400/35 text-amber-300' };

  const lang = settings?.defaultLang || 'Hinglish';

  return (
    <div className="royal-glass rounded-2xl border border-white/[0.08] flex flex-col h-[calc(100dvh-146px)] lg:h-[calc(100dvh-116px)] min-h-[480px] overflow-hidden animate-page-fade">
      {/* Header */}
      <div className="px-3 sm:px-4 py-2.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 bg-[#0B0D14]/80 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold font-display text-white truncate">ROYAL AI Assistant</span>
              <span className={`px-1.5 py-0.5 rounded-full border text-[9px] font-mono font-semibold ${topPill.cls}`}>
                {topPill.text}
              </span>
            </div>
            <div className="text-[10px] font-mono text-zinc-400 truncate">
              {realMessageCount} msgs · {settings?.aiProvider || 'gemini'} / {settings?.aiModel || 'gemini-2.5-flash'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative hidden sm:block">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search chat..."
              className="pl-8 pr-3 py-1.5 w-36 rounded-lg bg-[#05060A] border border-white/[0.08] text-xs"
            />
          </div>
          <button
            onClick={onOpenSettings}
            title="Open ROYAL AI Provider Center"
            className="min-w-[36px] min-h-[36px] p-1.5 rounded-lg bg-[#10131E] hover:bg-[#1A2034] border border-white/[0.08] text-[#D4AF37] flex items-center justify-center transition"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleStealth}
            title="Toggle Stealth Blur"
            className={`min-w-[36px] min-h-[36px] p-1.5 rounded-lg border flex items-center justify-center transition ${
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
              stopGeneration();
              onSaveThread(THREAD_ID, []);
              addToast('Chat cleared.');
            }}
            title="Clear Chat"
            className="min-w-[36px] min-h-[36px] p-1.5 rounded-lg bg-[#10131E] hover:bg-rose-500/20 border border-white/[0.08] text-zinc-400 hover:text-rose-300 flex items-center justify-center transition"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Quick 1-Tap RAM-Only Key Bar */}
      <QuickKeyBar
        ramApiKey={ramApiKey}
        setRamApiKey={setRamApiKey}
        settings={settings}
        setSettings={setSettings}
        onOpenSettings={onOpenSettings}
        addToast={addToast}
      />

      {/* Message Feed */}
      <div className={`flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 ${stealthCls}`}>
        {visible.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-4 py-6">
            <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-[#D4AF37]" />
            </div>
            <div className="space-y-1 max-w-md px-2">
              <h2 className="text-base sm:text-lg font-bold font-display text-white">Chat &amp; Generate Images Automatically</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Paste your Gemini key above — then chat normally in Hinglish/English OR type{' '}
                <code className="text-[#D4AF37]">/image …</code> /{' '}
                <code className="text-[#D4AF37]">image banao …</code> to create real images right here!
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-xl w-full pt-1">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  onClick={() => handleSend(q)}
                  className="p-3 rounded-xl bg-[#0B0D14] hover:bg-[#161B2A] border border-white/[0.08] text-left text-xs text-zinc-300 min-h-[44px] transition"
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
                className={`max-w-[92%] sm:max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed border break-words ${
                  m.role === 'user'
                    ? 'bg-[#D4AF37]/15 border-[#D4AF37]/35 text-zinc-100'
                    : m.status === 'CONNECTION ERROR'
                      ? 'bg-rose-950/45 border-rose-500/40 text-rose-100'
                      : 'bg-[#0B0D14] border-white/[0.08] text-zinc-200'
                }`}
              >
                {m.role === 'model' && (
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    {renderStatusBadge(m.status, m.kind)}
                    {m.status === 'ONLINE AI' && m.model && (
                      <span className="text-[9px] font-mono text-zinc-500">
                        {m.provider ? `${m.provider}/` : ''}{m.model}
                        {m.latencyMs != null ? ` · ${m.latencyMs}ms` : ''}
                      </span>
                    )}
                  </div>
                )}

                {m.status === 'OFFLINE ASSISTANT' && m.errorDetail && (
                  <div className="mb-2 p-2 rounded-lg bg-rose-950/40 border border-rose-500/30 text-[10px] font-mono text-rose-200">
                    Online error: {m.errorDetail}
                  </div>
                )}

                {m.kind === 'image' && isSafeImgSrc(m.imageUrl) && (
                  <div className="mb-2 space-y-2">
                    <img
                      src={m.imageUrl}
                      alt={m.promptRef || 'Generated image'}
                      className="rounded-xl max-h-80 w-auto object-contain border border-white/[0.08] bg-black"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {onOpenInStudio && (
                        <button
                          onClick={() => onOpenInStudio(m.imageUrl, m.promptRef || '')}
                          className="px-2.5 py-1 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/35 text-[#D4AF37] text-[10px] font-medium flex items-center gap-1"
                        >
                          <Layers className="w-3 h-3" /> Edit in Studio
                        </button>
                      )}
                      {onSaveGallery && (
                        <button
                          onClick={() => {
                            onSaveGallery({
                              id: `gal-${Date.now()}`,
                              url: m.imageUrl,
                              prompt: m.promptRef || m.text,
                              charName: 'Gemini Chat',
                              preset: m.model || 'gemini',
                              createdAt: Date.now(),
                            });
                            addToast?.('Saved to Gallery!');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#161B2A] hover:bg-[#1E2538] text-emerald-300 text-[10px] flex items-center gap-1"
                        >
                          <BookmarkPlus className="w-3 h-3" /> Save Gallery
                        </button>
                      )}
                      {onRequestExport && (
                        <button
                          onClick={() =>
                            onRequestExport({
                              kind: 'image',
                              title: 'Gemini Generated Image',
                              filename: `royal-gemini-${Date.now()}.png`,
                              dataUrl: m.imageUrl,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-[#161B2A] hover:bg-[#1E2538] text-sky-300 text-[10px] flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" /> Download
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <RichText text={m.text} />

                {m.role === 'model' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 mt-2 pt-1.5 border-t border-white/[0.06] text-[10px] text-zinc-400">
                    <span className="font-mono text-zinc-500">
                      {m.ts ? new Date(m.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                    </span>
                    <div className="flex items-center gap-2.5">
                      <button
                        onClick={() => handleRetry(m)}
                        disabled={busy}
                        className="hover:text-[#D4AF37] disabled:opacity-40 flex items-center gap-1 min-h-[28px]"
                      >
                        <RotateCcw className="w-3 h-3" /> Retry
                      </button>
                      {m.status !== 'CONNECTION ERROR' && (
                        <button
                          onClick={() => handleSpeak(m)}
                          className="hover:text-sky-300 flex items-center gap-1 min-h-[28px]"
                        >
                          {speakingId === m.id ? <Square className="w-3 h-3 text-rose-400" /> : <Volume2 className="w-3 h-3" />}
                          {speakingId === m.id ? 'Stop' : 'Speak'}
                        </button>
                      )}
                      <button
                        onClick={() => handleCopy(m)}
                        className="hover:text-emerald-300 flex items-center gap-1 min-h-[28px]"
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
            <div className="px-4 py-2.5 rounded-2xl bg-[#0B0D14] border border-[#D4AF37]/25 text-xs text-zinc-300 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
              <span>{busyLabel || 'Thinking…'}</span>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Mode Bar */}
      <div className="px-2.5 sm:px-3 pt-2 bg-[#0B0D14]/95 border-t border-white/[0.08] flex flex-wrap items-center gap-1.5 text-[10px] shrink-0">
        <button
          type="button"
          onClick={() => setImageMode((v) => !v)}
          className={`px-2.5 py-1 rounded-full border font-medium flex items-center gap-1 transition ${
            imageMode
              ? 'bg-[#D4AF37] border-[#D4AF37] text-[#05060A]'
              : 'bg-[#10131E] border-white/[0.1] text-zinc-300 hover:border-[#D4AF37]/50'
          }`}
        >
          <ImageIcon className="w-3 h-3" /> {imageMode ? 'Image Mode ON' : 'Image Mode'}
        </button>
        <button
          type="button"
          onClick={() =>
            setSettings?.((prev) => ({
              ...prev,
              defaultLang: prev.defaultLang === 'Hinglish' ? 'English' : 'Hinglish',
            }))
          }
          className="px-2.5 py-1 rounded-full bg-[#10131E] border border-white/[0.1] text-zinc-300 flex items-center gap-1 hover:border-sky-400/50 transition"
        >
          <Globe2 className="w-3 h-3 text-sky-400" /> {lang}
        </button>
        <span className="text-zinc-500 font-mono hidden sm:inline">
          Auto-image: type <code className="text-zinc-300">/image …</code> or <code className="text-zinc-300">image banao …</code>
        </span>
      </div>

      {/* Sticky Mobile-Optimized Composer */}
      <div className="sticky bottom-0 p-2.5 sm:p-3 bg-[#0B0D14]/95 backdrop-blur flex items-end gap-2 shrink-0">
        <textarea
          ref={inputRef}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder={
            imageMode
              ? 'Describe the image to create with Gemini…'
              : 'Message ROYAL AI or type /image …'
          }
          className={`flex-1 min-h-[44px] max-h-28 resize-none bg-[#05060A] border rounded-xl px-3.5 py-2.5 text-sm sm:text-xs text-zinc-100 leading-snug ${
            imageMode ? 'border-[#D4AF37]/50' : 'border-white/[0.1]'
          }`}
        />
        {busy ? (
          <button
            type="button"
            onClick={stopGeneration}
            className="min-h-[44px] px-3.5 sm:px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition"
          >
            <Square className="w-3.5 h-3.5 fill-current" /> Stop
          </button>
        ) : (
          <button
            type="button"
            disabled={!input.trim()}
            onClick={() => handleSend()}
            className="min-h-[44px] px-3.5 sm:px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-40 text-[#05060A] text-xs font-semibold flex items-center gap-1.5 shrink-0 transition"
          >
            {imageMode ? <ImageIcon className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
            {imageMode ? 'Create' : 'Send'}
          </button>
        )}
      </div>
    </div>
  );
}
