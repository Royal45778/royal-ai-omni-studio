import React, { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';

export function StarMapModule({
  starNodes,
  onSaveNode,
  onDeleteNode,
  addToast,
}) {
  const [selectedId, setSelectedId] = useState(starNodes[0]?.id || '');
  const [hoveredId, setHoveredId] = useState(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [warpMsg, setWarpMsg] = useState('');
  const [warpFlash, setWarpFlash] = useState(0);
  const [newName, setNewName] = useState('');
  const [newTier, setNewTier] = useState('');
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const starsRef = useRef(
    Array.from({ length: 160 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.5 + Math.random() * 1.8,
      p: Math.random() * 6.28,
    }))
  );

  const selected = starNodes.find((n) => n.id === selectedId) || starNodes[0];

  const drawStateRef = useRef({ starNodes, pan, zoom, selected, hoveredId, warpFlash });
  drawStateRef.current = { starNodes, pan, zoom, selected, hoveredId, warpFlash };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let raf = 0;
    const stars = starsRef.current;

    const draw = () => {
      if (document.hidden) {
        raf = requestAnimationFrame(draw);
        return;
      }
      const { starNodes: nodes, pan: p, zoom: z, selected: sel, hoveredId: hov, warpFlash: flash } =
        drawStateRef.current;
      const rect = canvas.parentElement?.getBoundingClientRect();
      if (!rect) return;
      const rw = Math.max(1, Math.round(rect.width));
      const rh = Math.max(1, Math.round(rect.height));
      if (canvas.width !== rw || canvas.height !== rh) {
        canvas.width = rw;
        canvas.height = rh;
      }

      // Deep nebula backdrop
      const bg = ctx.createRadialGradient(
        canvas.width * 0.5 + p.x * 0.2,
        canvas.height * 0.5 + p.y * 0.2,
        20,
        canvas.width * 0.5,
        canvas.height * 0.5,
        Math.max(canvas.width, canvas.height) * 0.72
      );
      bg.addColorStop(0, '#0C1124');
      bg.addColorStop(0.55, '#070912');
      bg.addColorStop(1, '#030408');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const t = performance.now() * 0.002;
      stars.forEach((s) => {
        ctx.fillStyle = `rgba(255,255,255,${0.18 + 0.55 * Math.abs(Math.sin(t + s.p))})`;
        ctx.beginPath();
        ctx.arc(s.x * canvas.width, s.y * canvas.height, s.r, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.save();
      ctx.translate(canvas.width / 2 + p.x, canvas.height / 2 + p.y);
      ctx.scale(z, z);

      // Nebula clouds around nodes
      nodes.forEach((n) => {
        const ng = ctx.createRadialGradient(n.x, n.y, 4, n.x, n.y, 75);
        ng.addColorStop(0, `${n.color}22`);
        ng.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 75, 0, Math.PI * 2);
        ctx.fill();
      });

      // Constellation links
      ctx.strokeStyle = 'rgba(212,175,55,0.24)';
      ctx.lineWidth = 1;
      for (let i = 0; i < nodes.length - 1; i++) {
        ctx.beginPath();
        ctx.moveTo(nodes[i].x, nodes[i].y);
        ctx.lineTo(nodes[i + 1].x, nodes[i + 1].y);
        ctx.stroke();
      }

      // Interactive nodes with target reticle
      nodes.forEach((n) => {
        const active = n.id === sel?.id;
        const hovered = n.id === hov;
        if (active) {
          const pulseR = 24 + Math.sin(t * 2.5) * 4;
          ctx.strokeStyle = `${n.color}AA`;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(n.x, n.y, pulseR, t * 0.4, t * 0.4 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.fillStyle = active || hovered ? `${n.color}66` : `${n.color}2A`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, active ? 18 : hovered ? 16 : 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = n.color;
        ctx.beginPath();
        ctx.arc(n.x, n.y, active ? 8 : 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = active ? '#FFFFFF' : '#E4E4E7';
        ctx.font = active ? '600 12px Space Grotesk, sans-serif' : '11px Inter, sans-serif';
        ctx.fillText(n.name, n.x + 14, n.y + 4);
      });
      ctx.restore();

      if (flash > 0) {
        ctx.fillStyle = `rgba(212,175,55,${flash * 0.14})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, []);

  const hitTestNode = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left - rect.width / 2 - pan.x) / zoom;
    const my = (e.clientY - rect.top - rect.height / 2 - pan.y) / zoom;
    return starNodes.find((n) => Math.hypot(mx - n.x, my - n.y) <= 24) || null;
  };

  const warpTo = (node) => {
    setSelectedId(node.id);
    setPan({ x: -node.x * zoom, y: -node.y * zoom });
    setWarpMsg(`Warped to ${node.name}`);
    setWarpFlash(1);
    setTimeout(() => setWarpFlash(0.4), 100);
    setTimeout(() => setWarpFlash(0), 260);
    setTimeout(() => setWarpMsg(''), 2000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 animate-page-fade">
      <div className="lg:col-span-8 relative h-[470px] rounded-2xl border border-white/[0.1] overflow-hidden bg-[#05060A] shadow-2xl">
        <canvas
          ref={canvasRef}
          onMouseDown={(e) => {
            const hit = hitTestNode(e);
            if (hit) {
              warpTo(hit);
              return;
            }
            dragRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
          }}
          onMouseMove={(e) => {
            if (dragRef.current) {
              setPan({ x: e.clientX - dragRef.current.x, y: e.clientY - dragRef.current.y });
              return;
            }
            const hit = hitTestNode(e);
            setHoveredId(hit?.id || null);
          }}
          onMouseUp={() => {
            dragRef.current = null;
          }}
          onMouseLeave={() => {
            dragRef.current = null;
            setHoveredId(null);
          }}
          onWheel={(e) => {
            e.preventDefault();
            setZoom((z) => Math.min(2.2, Math.max(0.5, z + (e.deltaY < 0 ? 0.12 : -0.12))));
          }}
          className={`w-full h-full ${hoveredId ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
        />
        <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/55 border border-white/[0.1] text-[10px] font-mono text-zinc-400 pointer-events-none">
          Click node to warp · Drag to pan · Scroll to zoom
        </div>
        <div className="absolute top-3 right-3 flex gap-1.5">
          <button onClick={() => setZoom((z) => Math.min(2.2, z + 0.2))} className="px-2.5 py-1 rounded bg-[#10131E]/90 border border-white/[0.1] text-xs">+</button>
          <button onClick={() => setZoom((z) => Math.max(0.5, z - 0.2))} className="px-2.5 py-1 rounded bg-[#10131E]/90 border border-white/[0.1] text-xs">−</button>
          <button onClick={() => { setPan({ x: 0, y: 0 }); setZoom(1); }} className="px-2.5 py-1 rounded bg-[#10131E]/90 border border-white/[0.1] text-xs">Reset</button>
        </div>
        {warpMsg && (
          <div className="absolute bottom-3 left-3 px-3 py-1 rounded-full bg-[#D4AF37] text-[#05060A] text-xs font-semibold shadow-lg">
            {warpMsg}
          </div>
        )}
      </div>

      <div className="lg:col-span-4 space-y-3">
        <div className="royal-glass p-4 rounded-2xl border border-white/[0.08] space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {starNodes.map((n) => (
              <button
                key={n.id}
                onClick={() => warpTo(n)}
                className={`px-2 py-1 rounded-lg text-[10px] border transition ${
                  n.id === selected?.id
                    ? 'border-[#D4AF37] text-[#D4AF37] bg-[#D4AF37]/10'
                    : 'border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {n.name}
              </button>
            ))}
          </div>
          {selected && (
            <div className="pt-2 border-t border-white/[0.08] space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-bold font-display" style={{ color: selected.color }}>
                  {selected.name}
                </div>
                {starNodes.length > 1 && selected.id.startsWith('realm-') && (
                  <button
                    onClick={() => {
                      onDeleteNode(selected.id);
                      setSelectedId(starNodes.find((n) => n.id !== selected.id)?.id || '');
                      addToast(`Removed realm "${selected.name}"`);
                    }}
                    title="Delete custom realm"
                    className="p-1 text-zinc-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="text-[11px] font-mono text-zinc-400">
                {selected.tier} · {selected.faction}
              </div>
              <p className="text-zinc-300 leading-relaxed">{selected.notes}</p>
            </div>
          )}
        </div>
        <div className="royal-glass p-4 rounded-2xl border border-white/[0.08] space-y-2 text-xs">
          <div className="font-semibold text-zinc-200">Add Custom Realm Node</div>
          <input maxLength={40} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Realm Name" className="w-full bg-[#0B0D14] border border-white/[0.08] rounded-lg px-2.5 py-1.5" />
          <input maxLength={40} value={newTier} onChange={(e) => setNewTier(e.target.value)} placeholder="Tier (e.g. Type IV)" className="w-full bg-[#0B0D14] border border-white/[0.08] rounded-lg px-2.5 py-1.5" />
          <button
            onClick={() => {
              if (!newName.trim()) return;
              const node = {
                id: `realm-${Date.now()}`,
                name: newName.trim(),
                tier: newTier.trim() || 'Custom Plane',
                faction: 'Independent',
                notes: 'User-charted realm.',
                x: Math.round((Math.random() - 0.5) * 300),
                y: Math.round((Math.random() - 0.5) * 200),
                color: '#D4AF37',
              };
              onSaveNode(node);
              setSelectedId(node.id);
              setNewName('');
              setNewTier('');
              addToast('Realm node added!');
            }}
            className="w-full py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#05060A] font-semibold"
          >
            + Chart Realm
          </button>
        </div>
      </div>
    </div>
  );
}
