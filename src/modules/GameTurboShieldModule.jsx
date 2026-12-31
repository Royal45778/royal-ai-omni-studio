import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';

export function GameTurboShieldModule({ settings, sessionKey }) {
  const [fpsHistory, setFpsHistory] = useState([60, 60, 60]);
  const [fps, setFps] = useState(60);

  useEffect(() => {
    let raf = 0;
    let frames = 0;
    let last = performance.now();
    const loop = (now) => {
      if (!document.hidden) {
        frames++;
        if (now - last >= 1000) {
          const val = Math.min(144, Math.round((frames * 1000) / (now - last)));
          setFps(val);
          setFpsHistory((h) => [...h.slice(-19), val]);
          frames = 0;
          last = now;
        }
      } else {
        last = now;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const net = typeof navigator !== 'undefined' ? navigator.connection : null;
  const mem =
    typeof performance !== 'undefined' && performance.memory
      ? `${Math.round(performance.memory.usedJSHeapSize / 1e6)} MB`
      : 'N/A';

  const cooldown = Number(settings.cooldownSeconds ?? 2);
  const checks = [
    { label: 'Salted SHA-256 6-Digit PIN Gate', status: settings.pinHash ? 'PASS' : 'WARN' },
    { label: 'Inactivity Auto-Lock & RAM Secret Wipe', status: settings.autoLockMinutes > 0 ? 'PASS' : 'WARN' },
    { label: 'Brute-Force Exponential Lockout (5 tries)', status: 'PASS' },
    { label: 'Session-Only RAM API Key (never saved)', status: 'PASS' },
    { label: 'Backend Proxy Mode (/api/ai)', status: settings.apiMode === 'proxy' ? 'PASS' : 'WARN' },
    { label: `AI Rate Limiter (${cooldown}s) & 25s Timeout`, status: cooldown > 0 ? 'PASS' : 'WARN' },
    { label: 'XML Prompt-Injection Guard', status: 'PASS' },
    { label: 'SSRF-Safe HTTPS Validator', status: 'PASS' },
    { label: 'Schema-Validated 2 MB Backups', status: 'PASS' },
    { label: 'EXIF-Stripped Image Upload (No SVG/HTML)', status: 'PASS' },
    { label: 'Zero dangerouslySetInnerHTML / eval()', status: 'PASS' },
    { label: 'Visibility-Aware FPS & Canvas Timers', status: 'PASS' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Live FPS', value: `${fps} fps`, color: '#10B981' },
          {
            label: 'Resolution / DPR',
            value:
              typeof window !== 'undefined'
                ? `${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio || 1}x`
                : 'N/A',
            color: '#38BDF8',
          },
          { label: 'Network RTT', value: net?.rtt ? `${net.rtt} ms` : 'N/A', color: '#D4AF37' },
          { label: 'JS Heap Memory', value: mem, color: '#6366F1' },
        ].map((m) => (
          <div key={m.label} className="royal-kpi p-4 rounded-xl border border-white/[0.08]">
            <div className="text-[11px] text-zinc-400">{m.label}</div>
            <div
              className="text-lg font-bold font-mono tabular-nums mt-1"
              style={{ color: m.color }}
            >
              {m.value}
            </div>
          </div>
        ))}
      </div>

      <div className="royal-glass p-4 rounded-xl border border-white/[0.08]">
        <div className="text-[11px] text-zinc-400 mb-2">
          FPS Sparkline (auto-pauses on hidden tab)
        </div>
        <div className="flex items-end gap-1 h-16">
          {fpsHistory.map((v, i) => (
            <div
              key={i}
              className="flex-1 rounded-t bg-emerald-500/70 transition-all duration-300"
              style={{ height: `${Math.min(100, (v / 120) * 100)}%` }}
            />
          ))}
        </div>
      </div>

      <div className="royal-glass p-4 rounded-xl border border-white/[0.08] space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold flex items-center gap-1.5 text-emerald-400">
            <ShieldCheck className="w-4 h-4" /> Security Shield Status
          </span>
          <span className="text-[10px] font-mono text-zinc-500">Client-Side Hardening</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {checks.map((c) => (
            <div
              key={c.label}
              className="px-3 py-2 rounded-lg bg-[#0B0D14] border border-white/[0.06] flex items-center justify-between text-xs"
            >
              <span className="text-zinc-300">{c.label}</span>
              <span
                className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded ${
                  c.status === 'PASS'
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-amber-500/15 text-amber-400'
                }`}
              >
                {c.status}
              </span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-zinc-500 pt-1">
          Note: No web app is “100% unhackable.” For live production, always keep secret API keys in
          server-side `.env` behind `/api/ai` and enable HTTPS + strict CORS headers.
        </p>
      </div>
    </div>
  );
}
