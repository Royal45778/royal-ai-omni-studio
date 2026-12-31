import React, { useEffect, useRef, useState } from 'react';
import {
  Wand2, RefreshCw, Sparkles, Image as ImageIcon, Film, Pause, Play, Trash2,
  ArrowUp, ArrowDown, Layers,
} from 'lucide-react';
import {
  ASPECT_RATIOS, CAMERA_OPTIONS, LIGHTING_OPTIONS, LIMITS, STUDIO_PRESETS,
} from '../lib/constants.js';
import { GEMINI_IMAGE_MODELS } from '../lib/aiClient.js';
import { QuickKeyBar } from '../components/QuickKeyBar.jsx';

const QUICK_IMAGE_PROMPTS = [
  'Futuristic golden citadel floating above neon clouds',
  'Luxury black & gold mechanical watch macro product shot',
  'Anime sunset over snow-capped Himalayan mountain shrine',
  'Ultra-detailed cyberpunk sports car on wet Tokyo street',
];

const LIGHTING_TINTS = {
  'Golden Celestial Rim Light': 'rgba(212, 175, 55, 0.24)',
  'Volumetric Nebula Glow': 'rgba(99, 102, 241, 0.28)',
  'Moonlit Jade Mist': 'rgba(16, 185, 129, 0.24)',
  'Rose Lantern Twilight': 'rgba(244, 114, 182, 0.26)',
  'Soft Shrine Lanterns': 'rgba(245, 158, 11, 0.22)',
};

const QUICK_GRADES = [
  { id: 'golden', label: 'UE5 Gold', brightness: 104, contrast: 112, glow: 25, vignette: 35, lighting: LIGHTING_OPTIONS[0], frame: true },
  { id: 'rose', label: 'Midnight Rose', brightness: 98, contrast: 116, glow: 30, vignette: 42, lighting: LIGHTING_OPTIONS[3], frame: true },
  { id: 'jade', label: 'Jade Dream', brightness: 102, contrast: 108, glow: 20, vignette: 32, lighting: LIGHTING_OPTIONS[2], frame: true },
  { id: 'cyber', label: 'Cyber Nebula', brightness: 96, contrast: 124, glow: 42, vignette: 45, lighting: LIGHTING_OPTIONS[1], frame: false },
];

export function DonghuaStudioModule({
  storyboards,
  settings,
  setSettings,
  ramApiKey = '',
  setRamApiKey,
  colabToken = '',
  incomingImage = null,
  onConsumeIncomingImage,
  onSaveStoryboard,
  onUpdateStoryboard,
  onReorderStoryboard,
  onDeleteStoryboard,
  onSaveGallery,
  onRequestExport,
  onOpenSettings,
  runTextAI,
  runImageAI,
  addToast,
}) {
  const [preset, setPreset] = useState(STUDIO_PRESETS[0]);
  const [lighting, setLighting] = useState(LIGHTING_OPTIONS[0]);
  const [camera, setCamera] = useState(CAMERA_OPTIONS[0]);
  const [aspect, setAspect] = useState(settings?.studioDefaultAspect || '1:1');
  const [imageModel, setImageModel] = useState(settings?.imageModel || 'gemini-3.1-flash-image');
  const [prompt, setPrompt] = useState('');
  const [negPrompt, setNegPrompt] = useState(settings?.colabNegPrompt || 'blurry, low quality, distorted, watermark');
  const [steps, setSteps] = useState(Number(settings?.colabDefaultSteps || 24));
  const [cfg, setCfg] = useState(Number(settings?.colabDefaultCfg || 7));
  const [seed, setSeed] = useState(-1);
  const [useColab, setUseColab] = useState(false);
  const [editCurrent, setEditCurrent] = useState(false);
  const [rawImage, setRawImage] = useState('');
  const [busy, setBusy] = useState(false);
  const [enhancing, setEnhancing] = useState(false);

  const [brightness, setBrightness] = useState(Number(settings?.studioDefaultBright || 102));
  const [contrast, setContrast] = useState(Number(settings?.studioDefaultContrast || 110));
  const [glow, setGlow] = useState(20);
  const [vignette, setVignette] = useState(32);
  const [watermark, setWatermark] = useState(Boolean(settings?.studioAutoWatermark));
  const [tintOverlay, setTintOverlay] = useState(true);
  const [bokehFx, setBokehFx] = useState(settings?.studioBokehFx !== false);
  const [goldFrame, setGoldFrame] = useState(settings?.studioGoldFrame !== false);
  const [letterbox, setLetterbox] = useState(Boolean(settings?.studioLetterbox));
  const [compareSplit, setCompareSplit] = useState(100);
  const canvasRef = useRef(null);

  const [slideshow, setSlideshow] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    if (!incomingImage?.url) return;
    setRawImage(incomingImage.url);
    if (incomingImage.prompt) setPrompt(incomingImage.prompt);
    setCompareSplit(100);
    setEditCurrent(true);
    onConsumeIncomingImage?.();
    addToast?.('Loaded image into Studio — ready to edit or color grade!');
  }, [incomingImage, onConsumeIncomingImage, addToast]);

  useEffect(() => {
    if (!rawImage || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const isExternal = /^https:\/\//i.test(rawImage) && !rawImage.startsWith(window.location.origin);

    const drawDecorations = (targetW, targetH) => {
      if (tintOverlay) {
        const tint = LIGHTING_TINTS[lighting] || 'rgba(212, 175, 55, 0.16)';
        const lg = ctx.createLinearGradient(0, 0, targetW, targetH);
        lg.addColorStop(0, tint);
        lg.addColorStop(1, 'rgba(5, 6, 10, 0.36)');
        ctx.fillStyle = lg;
        ctx.fillRect(0, 0, targetW, targetH);
      }

      if (bokehFx) {
        const orbCol = '#D4AF37';
        const seeds = [
          [0.14, 0.22, 0.12],
          [0.86, 0.18, 0.16],
          [0.24, 0.72, 0.09],
          [0.78, 0.64, 0.14],
          [0.52, 0.12, 0.07],
        ];
        seeds.forEach(([sx, sy, sr]) => {
          const r = Math.min(targetW, targetH) * sr;
          const rg = ctx.createRadialGradient(targetW * sx, targetH * sy, 1, targetW * sx, targetH * sy, r);
          rg.addColorStop(0, `${orbCol}42`);
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(targetW * sx, targetH * sy, r, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      if (vignette > 0) {
        const g = ctx.createRadialGradient(
          targetW / 2,
          targetH / 2,
          Math.min(targetW, targetH) * 0.2,
          targetW / 2,
          targetH / 2,
          Math.max(targetW, targetH) * 0.72
        );
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, `rgba(0,0,0,${vignette / 100})`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, targetW, targetH);
      }

      if (letterbox) {
        const bar = Math.round(targetH * 0.09);
        ctx.fillStyle = '#030407';
        ctx.fillRect(0, 0, targetW, bar);
        ctx.fillRect(0, targetH - bar, targetW, bar);
      }

      if (goldFrame) {
        const pad = 12;
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(pad, pad, targetW - pad * 2, targetH - pad * 2);
      }

      if (watermark) {
        const h = Math.max(54, Math.round(targetH * 0.11));
        const bottomOffset = letterbox ? Math.round(targetH * 0.09) : 0;
        ctx.fillStyle = 'rgba(5,6,10,0.68)';
        ctx.fillRect(0, targetH - h - bottomOffset, targetW, h);
        ctx.fillStyle = '#D4AF37';
        ctx.font = `bold ${Math.round(h * 0.36)}px sans-serif`;
        ctx.fillText('ROYAL AI STUDIO', 22, targetH - h * 0.48 - bottomOffset);
        ctx.fillStyle = '#CBD5E1';
        ctx.font = `${Math.round(h * 0.24)}px monospace`;
        ctx.fillText(`${preset} · ${lighting}`, 22, targetH - h * 0.16 - bottomOffset);
      }
    };

    const img = new Image();
    if (isExternal) img.crossOrigin = 'anonymous';
    img.onload = () => {
      const targetW = aspect === '16:9' ? 960 : aspect === '9:16' ? 540 : img.width;
      const targetH = aspect === '16:9' ? 540 : aspect === '9:16' ? 960 : img.height;
      canvas.width = targetW;
      canvas.height = targetH;

      const scaleCover = Math.max(targetW / img.width, targetH / img.height);
      const drawW = img.width * scaleCover;
      const drawH = img.height * scaleCover;
      const dx = (targetW - drawW) / 2;
      const dy = (targetH - drawH) / 2;

      ctx.drawImage(img, dx, dy, drawW, drawH);

      const splitX = Math.round((targetW * compareSplit) / 100);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, splitX, targetH);
      ctx.clip();
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${100 + glow * 0.65}%)`;
      ctx.drawImage(img, dx, dy, drawW, drawH);
      ctx.filter = 'none';
      drawDecorations(targetW, targetH);
      ctx.restore();

      if (compareSplit > 0 && compareSplit < 100) {
        ctx.strokeStyle = 'rgba(212,175,55,0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(splitX, 0);
        ctx.lineTo(splitX, targetH);
        ctx.stroke();
      }
    };
    img.onerror = () => {
      const targetW = aspect === '16:9' ? 960 : aspect === '9:16' ? 540 : 640;
      const targetH = aspect === '16:9' ? 540 : aspect === '9:16' ? 960 : 640;
      canvas.width = targetW;
      canvas.height = targetH;
      const bg = ctx.createRadialGradient(targetW / 2, targetH * 0.42, 16, targetW / 2, targetH / 2, Math.max(targetW, targetH) * 0.72);
      bg.addColorStop(0, '#D4AF3755');
      bg.addColorStop(1, '#05060A');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.fillStyle = '#F4F4F5';
      ctx.font = 'bold 96px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('AI', targetW / 2, targetH * 0.42);
      ctx.textAlign = 'start';
      ctx.textBaseline = 'alphabetic';
      drawDecorations(targetW, targetH);
    };
    img.src = rawImage;
  }, [rawImage, aspect, lighting, preset, tintOverlay, bokehFx, goldFrame, letterbox, compareSplit, brightness, contrast, glow, vignette, watermark]);

  useEffect(() => {
    if (!slideshow || !storyboards.length) return;
    const safeIdx = slideIdx % storyboards.length;
    const dur = (storyboards[safeIdx]?.duration || 3) * 1000;
    const t = setTimeout(() => setSlideIdx((p) => (p + 1) % storyboards.length), dur);
    return () => clearTimeout(t);
  }, [slideshow, slideIdx, storyboards]);

  const getFilteredDataUrl = () => {
    try {
      return canvasRef.current ? canvasRef.current.toDataURL('image/png') : rawImage;
    } catch {
      return rawImage;
    }
  };

  const applyQuickGrade = (g) => {
    setBrightness(g.brightness);
    setContrast(g.contrast);
    setGlow(g.glow);
    setVignette(g.vignette);
    setLighting(g.lighting);
    setGoldFrame(g.frame);
    setTintOverlay(true);
    setBokehFx(true);
    setCompareSplit(100);
    addToast(`Applied grade: ${g.label}`);
  };

  const handleUploadLocal = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawImage(reader.result);
        setCompareSplit(100);
        addToast('Image loaded into Studio.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleEnhance = async () => {
    const base = prompt.trim() || 'Cinematic futuristic citadel under drifting starlight petals';
    setEnhancing(true);
    try {
      const result = await runTextAI({
        prompt: `Expand this into a concise, ultra-detailed ${preset} image prompt (max 500 chars) with ${lighting} and ${camera}: "${base}"`,
        systemInstruction: 'Return only the final image prompt text.',
      });
      const enhanced = typeof result === 'string' ? result : result.text;
      setPrompt(enhanced.slice(0, LIMITS.IMAGE_MAX_CHARS));
      addToast('Prompt enhanced!');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setEnhancing(false);
    }
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) return addToast('Enter a scene prompt or pick a quick preset.', 'error');
    setBusy(true);
    try {
      const full = editCurrent && rawImage
        ? prompt.trim()
        : `${preset}, ${prompt.trim()}, ${lighting}, ${camera}, high detail`;
      let img = null;
      let usedModel = imageModel;
      if (useColab) {
        const base = String(settings?.colabUrl || '').trim().replace(/\/+$/, '');
        if (!/^https?:\/\//i.test(base)) {
          throw new Error('Set a valid Colab Tunnel URL in Settings → Colab Image (or Cloud Hub).');
        }
        const route = String(settings?.colabEndpointPath || '/generate').startsWith('/')
          ? settings.colabEndpointPath
          : `/${settings.colabEndpointPath || 'generate'}`;
        const headers = { 'Content-Type': 'application/json' };
        if (colabToken) headers.Authorization = `Bearer ${colabToken}`;
        const res = await fetch(`${base}${route}`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            prompt: full,
            negative_prompt: negPrompt,
            steps: Number(steps) || 24,
            cfg_scale: Number(cfg) || 7.0,
            width: Number(settings?.colabWidth || 768),
            height: Number(settings?.colabHeight || 768),
            seed: Number(seed),
          }),
        });
        if (!res.ok) throw new Error(`Colab HTTP ${res.status}`);
        const data = await res.json();
        img = data?.image || (data?.images?.[0] ? (data.images[0].startsWith('data:') ? data.images[0] : `data:image/png;base64,${data.images[0]}`) : null);
        if (!img) throw new Error('Colab response missing image field.');
        usedModel = 'Colab GPU';
      } else {
        const res = await runImageAI({
          prompt: full,
          aspectRatio: aspect,
          model: imageModel,
          referenceImageDataUrl: editCurrent && rawImage ? rawImage : '',
          returnMeta: true,
        });
        img = typeof res === 'string' ? res : res.dataUrl;
        if (typeof res === 'object' && res.model) usedModel = res.model;
      }
      setRawImage(img);
      setCompareSplit(100);
      if (settings?.studioAutoSaveGallery !== false) {
        onSaveGallery?.({
          id: `gal-${Date.now()}`,
          url: img,
          prompt: full,
          charName: useColab ? 'Colab GPU' : 'Gemini Image',
          preset: usedModel,
          createdAt: Date.now(),
        });
      }
      addToast(useColab ? 'Colab GPU image generated!' : `Image created via ${usedModel}!`);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = () => {
    const url = getFilteredDataUrl();
    if (!url) return;
    if (onRequestExport) {
      onRequestExport({
        kind: 'image',
        title: 'Studio Render PNG',
        filename: `royal-studio-${Date.now()}.png`,
        dataUrl: url,
      });
    } else {
      addToast('Secure export gate unavailable.', 'error');
    }
  };

  const exportStoryboardPack = (fmt) => {
    const content =
      fmt === 'json'
        ? storyboards
        : storyboards
            .map(
              (f, i) =>
                `FRAME ${i + 1} (${f.duration}s)\nCaption: ${f.caption}\nPrompt: ${f.prompt}\n`
            )
            .join('\n---\n');
    if (onRequestExport) {
      onRequestExport({
        kind: 'data',
        title: `Storyboard Pack (.${fmt})`,
        filename: `royal-storyboard-pack.${fmt}`,
        mimeType: fmt === 'json' ? 'application/json' : 'text/plain',
        data: content,
      });
    } else {
      addToast('Secure export gate unavailable.', 'error');
    }
  };

  const currentSlide = storyboards.length ? storyboards[slideIdx % storyboards.length] : null;
  const stealthCls = settings?.stealthMode ? 'stealth-blur' : '';

  return (
    <div className="space-y-5 animate-page-fade">
      {!useColab && (
        <div className="rounded-2xl overflow-hidden border border-[#D4AF37]/25">
          <QuickKeyBar
            ramApiKey={ramApiKey}
            setRamApiKey={setRamApiKey}
            settings={settings}
            setSettings={setSettings}
            onOpenSettings={onOpenSettings}
            addToast={addToast}
            geminiOnly
          />
        </div>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 royal-glass p-4 rounded-2xl border border-white/[0.08] space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#D4AF37] font-display">Gemini &amp; Visual Studio</span>
            <label className="px-2.5 py-1 rounded-lg bg-[#161B2A] hover:bg-[#1E2538] border border-white/[0.08] text-[10px] text-sky-300 cursor-pointer">
              Upload Image
              <input type="file" accept="image/*" onChange={handleUploadLocal} className="hidden" />
            </label>
          </div>

          {/* Engine Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#05060A] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setUseColab(false)}
              className={`py-1.5 rounded-lg text-[11px] font-semibold transition ${
                !useColab ? 'bg-[#D4AF37] text-[#05060A]' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Gemini API (Direct)
            </button>
            <button
              type="button"
              onClick={() => setUseColab(true)}
              className={`py-1.5 rounded-lg text-[11px] font-semibold transition ${
                useColab ? 'bg-sky-500 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Colab GPU
            </button>
          </div>

          {/* 1-Click Quick Prompt Chips */}
          <div className="flex flex-wrap gap-1.5">
            {QUICK_IMAGE_PROMPTS.map((qp, idx) => (
              <button
                key={qp}
                type="button"
                onClick={() => setPrompt(qp)}
                className="px-2 py-1 rounded-full bg-[#10131E] hover:bg-[#1B2235] border border-white/[0.08] text-[10px] text-zinc-300 transition"
              >
                #{idx + 1} {qp.split(' ').slice(0, 2).join(' ')}
              </button>
            ))}
          </div>

          {/* 1-Click Cinema Grade Chips */}
          <div className="flex flex-wrap gap-1.5">
            {QUICK_GRADES.map((g) => (
              <button
                key={g.id}
                onClick={() => applyQuickGrade(g)}
                className="px-2.5 py-1 rounded-full bg-[#161B2A] hover:bg-[#1E2538] border border-white/[0.08] text-[10px] text-zinc-200 transition"
              >
                {g.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select value={preset} onChange={(e) => setPreset(e.target.value)} className="bg-[#0B0D14] border border-white/[0.08] rounded-lg px-2 py-1.5 text-[11px]">
              {STUDIO_PRESETS.map((p) => <option key={p}>{p}</option>)}
            </select>
            <select value={aspect} onChange={(e) => setAspect(e.target.value)} className="bg-[#0B0D14] border border-white/[0.08] rounded-lg px-2 py-1.5 text-[11px]">
              {ASPECT_RATIOS.map((r) => <option key={r}>{r}</option>)}
            </select>
            <select value={lighting} onChange={(e) => setLighting(e.target.value)} className="col-span-2 bg-[#0B0D14] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-[11px]">
              {LIGHTING_OPTIONS.map((l) => <option key={l}>{l}</option>)}
            </select>
            <select value={camera} onChange={(e) => setCamera(e.target.value)} className="col-span-2 bg-[#0B0D14] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-[11px]">
              {CAMERA_OPTIONS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>

          <textarea
            rows={2}
            maxLength={LIMITS.IMAGE_MAX_CHARS}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              editCurrent && rawImage
                ? 'Describe how Gemini should edit the loaded image…'
                : 'Describe the image to generate or tap AI Enhance…'
            }
            className="w-full bg-[#0B0D14] border border-white/[0.08] rounded-lg p-2.5"
          />

          {!useColab ? (
            <div className="p-2.5 rounded-xl bg-[#0B0D14] border border-white/[0.08] space-y-2">
              <select
                value={imageModel}
                onChange={(e) => {
                  setImageModel(e.target.value);
                  setSettings?.((prev) => ({ ...prev, imageModel: e.target.value }));
                }}
                className="w-full bg-[#05060A] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-[11px] text-zinc-100"
              >
                {GEMINI_IMAGE_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
              {rawImage && (
                <label className="flex items-center justify-between text-[11px] cursor-pointer">
                  <span className="text-[#D4AF37]">Edit current image with Gemini</span>
                  <input
                    type="checkbox"
                    checked={editCurrent}
                    onChange={(e) => setEditCurrent(e.target.checked)}
                    className="w-4 h-4 accent-[#D4AF37]"
                  />
                </label>
              )}
              <div className="text-[10px] font-mono text-zinc-500">
                Auto-fallback enabled across Gemini 3.1 / 2.5 / 3 Pro image models.
              </div>
            </div>
          ) : (
            <div className="p-2.5 rounded-xl bg-[#0B0D14] border border-white/[0.08] space-y-2">
              <input
                value={negPrompt}
                onChange={(e) => setNegPrompt(e.target.value)}
                placeholder="Negative prompt..."
                className="w-full bg-[#05060A] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-[11px]"
              />
              <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono">
                <label className="space-y-0.5 text-zinc-400">
                  Steps
                  <input type="number" min={1} max={60} value={steps} onChange={(e) => setSteps(Number(e.target.value))} className="w-full bg-[#05060A] border border-white/[0.08] rounded px-1.5 py-1 text-zinc-100" />
                </label>
                <label className="space-y-0.5 text-zinc-400">
                  CFG
                  <input type="number" min={1} max={20} step={0.5} value={cfg} onChange={(e) => setCfg(Number(e.target.value))} className="w-full bg-[#05060A] border border-white/[0.08] rounded px-1.5 py-1 text-zinc-100" />
                </label>
                <label className="space-y-0.5 text-zinc-400">
                  Seed
                  <input type="number" min={-1} value={seed} onChange={(e) => setSeed(Number(e.target.value))} className="w-full bg-[#05060A] border border-white/[0.08] rounded px-1.5 py-1 text-zinc-100" />
                </label>
              </div>
              <div className="text-[10px] font-mono text-zinc-500 truncate">
                Node: {settings?.colabUrl || 'Set URL in Settings → Colab Image'}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              disabled={enhancing}
              onClick={handleEnhance}
              className="min-h-[40px] px-3 py-2 rounded-lg bg-[#161B2A] border border-white/[0.08] text-sky-300 flex items-center gap-1"
            >
              <Wand2 className="w-3.5 h-3.5" /> {enhancing ? '...' : 'AI Enhance'}
            </button>
            <button
              disabled={busy}
              onClick={handleGenerate}
              className="min-h-[40px] flex-1 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#05060A] font-semibold flex items-center justify-center gap-1.5"
            >
              {busy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {busy
                ? 'Creating…'
                : useColab
                  ? 'Generate on Colab'
                  : editCurrent && rawImage
                    ? 'Edit with Gemini'
                    : 'Generate Image'}
            </button>
          </div>

          {rawImage && (
            <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
              <div className="text-[10px] uppercase tracking-widest text-zinc-400 font-semibold">
                Pro Canvas Grading &amp; FX
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1 text-[10px] font-mono">
                  Bright {brightness}%
                  <input type="range" min="50" max="150" value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-[#D4AF37]" />
                </label>
                <label className="space-y-1 text-[10px] font-mono">
                  Contrast {contrast}%
                  <input type="range" min="60" max="160" value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full accent-[#D4AF37]" />
                </label>
                <label className="space-y-1 text-[10px] font-mono">
                  Glow {glow}
                  <input type="range" min="0" max="100" value={glow} onChange={(e) => setGlow(Number(e.target.value))} className="w-full accent-sky-400" />
                </label>
                <label className="space-y-1 text-[10px] font-mono">
                  Vignette {vignette}%
                  <input type="range" min="0" max="80" value={vignette} onChange={(e) => setVignette(Number(e.target.value))} className="w-full accent-indigo-400" />
                </label>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                {[
                  { label: 'Lighting Tint', checked: tintOverlay, set: setTintOverlay },
                  { label: 'Aura Bokeh', checked: bokehFx, set: setBokehFx },
                  { label: 'Gold Frame', checked: goldFrame, set: setGoldFrame },
                  { label: 'Letterbox', checked: letterbox, set: setLetterbox },
                  { label: 'Watermark', checked: watermark, set: setWatermark },
                ].map((opt) => (
                  <label key={opt.label} className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={opt.checked} onChange={(e) => opt.set(e.target.checked)} className="accent-[#D4AF37]" />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Canvas Preview */}
        <div className="lg:col-span-7 royal-glass p-4 rounded-2xl border border-white/[0.08] flex flex-col gap-3">
          <div className="flex-1 min-h-[320px] rounded-xl bg-[#05060A] border border-white/[0.06] flex items-center justify-center overflow-hidden p-2">
            {rawImage ? (
              <canvas ref={canvasRef} className={`max-w-full max-h-[420px] rounded-lg shadow-2xl ${stealthCls}`} />
            ) : (
              <div className="text-center text-zinc-500 text-xs space-y-2">
                <ImageIcon className="w-8 h-8 mx-auto opacity-40" />
                <div>Upload an image or enter a prompt and click “Render” to launch the Live Canvas Studio.</div>
              </div>
            )}
          </div>

          {rawImage && (
            <>
              <div className="flex items-center gap-3 text-[10px] font-mono text-zinc-400">
                <span>Raw</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={compareSplit}
                  onChange={(e) => setCompareSplit(Number(e.target.value))}
                  className="flex-1 accent-[#D4AF37]"
                />
                <span>Graded ({compareSplit}%)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => {
                    onSaveStoryboard({
                      id: `sb-${Date.now()}`,
                      image: getFilteredDataUrl(),
                      charName: 'Studio',
                      caption: prompt || `${preset} · ${lighting}`,
                      prompt,
                      duration: 3,
                      order: storyboards.length,
                    });
                    addToast('Added to Storyboard!');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-[11px]"
                >
                  + Add to Storyboard
                </button>
                <button
                  onClick={() => {
                    onSaveGallery({
                      id: `gal-${Date.now()}`,
                      url: getFilteredDataUrl(),
                      prompt: prompt || `${preset} · ${lighting}`,
                      charName: 'Studio',
                      preset,
                      createdAt: Date.now(),
                    });
                    addToast('Saved to Gallery!');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#161B2A] text-emerald-300 text-[11px]"
                >
                  Save to Gallery
                </button>
                <button
                  onClick={handleDownload}
                  className="px-2.5 py-1.5 rounded-lg bg-[#161B2A] text-sky-300 text-[11px]"
                >
                  Download PNG
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Storyboard Timeline */}
      <div className="royal-glass p-4 rounded-2xl border border-white/[0.08] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold flex items-center gap-1.5">
            <Film className="w-4 h-4 text-[#D4AF37]" /> Storyboard Keyframe Timeline ({storyboards.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {storyboards.length > 0 && (
              <button
                onClick={() => setSlideshow(!slideshow)}
                className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-medium flex items-center gap-1"
              >
                {slideshow ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {slideshow ? 'Stop' : 'Preview'}
              </button>
            )}
            <button onClick={() => exportStoryboardPack('txt')} className="px-2.5 py-1 rounded bg-[#161B2A] text-[11px]">Export .txt</button>
            <button onClick={() => exportStoryboardPack('json')} className="px-2.5 py-1 rounded bg-[#161B2A] text-[11px]">Export .json</button>
          </div>
        </div>
        {slideshow && currentSlide && (
          <div className="p-4 rounded-xl bg-black border border-[#D4AF37]/40 text-center space-y-2.5">
            <img src={currentSlide.image} alt="slide" className={`max-h-64 mx-auto rounded-lg ${stealthCls}`} />
            <div className="max-w-sm mx-auto w-full h-1 rounded-full bg-white/[0.1] overflow-hidden">
              <div
                className="h-full bg-[#D4AF37] transition-all duration-300"
                style={{ width: `${(((slideIdx % storyboards.length) + 1) / storyboards.length) * 100}%` }}
              />
            </div>
            <div className="text-xs text-[#D4AF37] font-mono">
              Frame {(slideIdx % storyboards.length) + 1} / {storyboards.length} · {currentSlide.duration}s
            </div>
            <div className="text-xs text-zinc-200">{currentSlide.caption}</div>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {storyboards.map((f, idx) => (
            <div key={f.id} className="p-2.5 rounded-xl bg-[#0B0D14] border border-white/[0.08] space-y-2 text-xs">
              <img src={f.image} alt={f.caption} className={`w-full h-28 object-cover rounded-lg ${stealthCls}`} />
              <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-zinc-400">
                <span>Frame {idx + 1}</span>
                <label className="flex items-center gap-1">
                  <input
                    type="number"
                    min="1"
                    max="15"
                    value={f.duration || 3}
                    onChange={(e) =>
                      onUpdateStoryboard?.({
                        ...f,
                        duration: Math.min(15, Math.max(1, Number(e.target.value) || 3)),
                      })
                    }
                    className="w-10 bg-[#10131E] border border-white/[0.1] rounded px-1 py-0.5 text-center text-zinc-200"
                  />
                  <span>s</span>
                </label>
              </div>
              <input
                maxLength={120}
                value={f.caption || ''}
                onChange={(e) => onUpdateStoryboard?.({ ...f, caption: e.target.value })}
                placeholder="Frame caption..."
                className="w-full bg-[#10131E] border border-white/[0.08] rounded px-2 py-1 text-[11px] text-zinc-200"
              />
              <div className="flex justify-end gap-1">
                <button disabled={idx === 0} onClick={() => onReorderStoryboard?.(idx, idx - 1)} className="p-1 text-zinc-500 hover:text-zinc-200 disabled:opacity-30"><ArrowUp className="w-3.5 h-3.5" /></button>
                <button disabled={idx === storyboards.length - 1} onClick={() => onReorderStoryboard?.(idx, idx + 1)} className="p-1 text-zinc-500 hover:text-zinc-200 disabled:opacity-30"><ArrowDown className="w-3.5 h-3.5" /></button>
                <button onClick={() => onDeleteStoryboard(f.id)} className="p-1 text-zinc-500 hover:text-rose-400"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
