import React from 'react';

export function RichText({ text }) {
  const lines = String(text || '').split('\n');
  const renderInline = (line, keyPrefix) => {
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
    return parts.map((p, i) => {
      if (p.startsWith('**') && p.endsWith('**')) {
        return (
          <strong key={`${keyPrefix}-${i}`} className="font-semibold text-zinc-100">
            {p.slice(2, -2)}
          </strong>
        );
      }
      if (p.startsWith('`') && p.endsWith('`')) {
        return (
          <code
            key={`${keyPrefix}-${i}`}
            className="px-1.5 py-0.5 rounded bg-black/50 text-[#D4AF37] font-mono text-[11px]"
          >
            {p.slice(1, -1)}
          </code>
        );
      }
      if (p.startsWith('*') && p.endsWith('*')) {
        return (
          <em key={`${keyPrefix}-${i}`} className="italic text-zinc-300">
            {p.slice(1, -1)}
          </em>
        );
      }
      return <React.Fragment key={`${keyPrefix}-${i}`}>{p}</React.Fragment>;
    });
  };
  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((line, idx) => {
        if (line.startsWith('> ')) {
          return (
            <blockquote key={idx} className="border-l-2 border-[#D4AF37]/50 pl-2.5 italic text-zinc-400">
              {renderInline(line.slice(2), idx)}
            </blockquote>
          );
        }
        if (/^[-*]\s+/.test(line)) {
          return (
            <div key={idx} className="flex gap-1.5">
              <span className="text-[#D4AF37]">•</span>
              <span>{renderInline(line.replace(/^[-*]\s+/, ''), idx)}</span>
            </div>
          );
        }
        if (!line.trim()) return <div key={idx} className="h-1" />;
        return <p key={idx}>{renderInline(line, idx)}</p>;
      })}
    </div>
  );
}
