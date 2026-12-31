import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, Trash2, Download, Upload, X } from 'lucide-react';

export function GalleryVaultModule({
  gallery,
  onDeleteGallery,
  settings,
  setSettings,
  dbUsageMB,
  onPinSetup,
  onLock,
  onExportBackup,
  onImportBackup,
  onOpenWipe,
  onOpenPrivacy,
  addToast,
}) {
  const [lightbox, setLightbox] = useState(null);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setLightbox(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  return (
    <div className="space-y-5">
      <div className="royal-glass p-4 rounded-xl border border-white/[0.08] space-y-3">
        <div className="text-xs font-semibold flex items-center gap-1.5">
          <ImageIcon className="w-4 h-4 text-[#D4AF37]" /> Cloud Gallery ({gallery.length})
        </div>
        {!gallery.length ? (
          <div className="text-xs text-zinc-500 py-8 text-center">
            No renders saved yet. Generate or edit art in Donghua 3D Studio!
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {gallery.map((g) => (
              <div
                key={g.id}
                onClick={() => setLightbox(g)}
                className="rounded-xl overflow-hidden bg-[#0B0D14] border border-white/[0.08] cursor-pointer group"
              >
                <img
                  src={g.url}
                  alt={g.charName}
                  className={`w-full h-36 object-cover group-hover:scale-105 transition ${
                    settings?.stealthMode ? 'stealth-blur' : ''
                  }`}
                />
                <div className="p-2 flex items-center justify-between text-[11px]">
                  <span className="truncate text-zinc-200">{g.charName}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteGallery(g.id);
                    }}
                    className="text-zinc-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="royal-glass p-5 rounded-xl border border-white/[0.08] space-y-3">
          <div className="font-semibold text-[#D4AF37]">
            Vault Lock &amp; Privacy ({dbUsageMB} MB IndexedDB)
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={onPinSetup}
              className="px-3.5 py-2 rounded-lg bg-[#D4AF37] text-[#05060A] font-semibold"
            >
              {settings.pinHash ? 'Change / Remove PIN' : 'Enable 6-Digit PIN'}
            </button>
            {settings.pinHash && (
              <button onClick={onLock} className="px-3.5 py-2 rounded-lg bg-[#161B2A]">
                Lock Now
              </button>
            )}
            <button onClick={onOpenPrivacy} className="px-3.5 py-2 rounded-lg bg-[#161B2A]">
              Privacy &amp; Terms
            </button>
          </div>
          <div className="flex items-center justify-between pt-2">
            <span className="text-zinc-400">Inactivity Auto-Lock</span>
            <select
              value={settings.autoLockMinutes}
              onChange={(e) =>
                setSettings({ ...settings, autoLockMinutes: Number(e.target.value) })
              }
              className="bg-[#0B0D14] border border-white/[0.08] rounded px-2 py-1"
            >
              <option value={0}>Off</option>
              <option value={1}>1 min</option>
              <option value={5}>5 min</option>
              <option value={15}>15 min</option>
            </select>
          </div>
        </div>

        <div className="royal-glass p-5 rounded-xl border border-white/[0.08] space-y-3">
          <div className="font-semibold text-sky-400">Safe JSON Backup (2 MB Max)</div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={onExportBackup}
              className="px-3.5 py-2 rounded-lg bg-[#161B2A] text-emerald-300 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export Backup
            </button>
            <label className="px-3.5 py-2 rounded-lg bg-[#161B2A] text-sky-300 flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Import Backup
              <input
                type="file"
                accept=".json,application/json"
                onChange={onImportBackup}
                className="hidden"
              />
            </label>
          </div>
          <button
            onClick={onOpenWipe}
            className="w-full py-2 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 font-semibold"
          >
            Total Data Wipe (Type WIPE)
          </button>
        </div>
      </div>

      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in max-w-xl w-full rounded-2xl bg-[#10131E] border border-white/[0.1] p-4 space-y-3"
          >
            <img
              src={lightbox.url}
              alt={lightbox.charName}
              className={`w-full rounded-xl max-h-[65vh] object-contain bg-black ${
                settings?.stealthMode ? 'stealth-blur' : ''
              }`}
            />
            <div className="flex justify-between items-center text-xs gap-2">
              <span className="text-zinc-300 truncate">{lightbox.charName}</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(lightbox.prompt || '');
                    addToast('Prompt copied');
                  }}
                  className="px-3 py-1 rounded bg-[#161B2A] hover:bg-[#1E2538]"
                >
                  Copy Prompt
                </button>
                <button
                  onClick={() => setLightbox(null)}
                  className="p-1.5 rounded bg-[#161B2A] hover:bg-[#1E2538] text-zinc-300"
                  aria-label="Close lightbox"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
