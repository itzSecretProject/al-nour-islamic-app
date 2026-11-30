import React, { useId } from 'react';

// Mosque silhouette in classical proportions: a main dome on a windowed drum,
// two half-domes, an arcade at the base and two minarets with balconies and
// rounded caps. Drawn in `currentColor`; windows and arches are cut out.
export function MosqueSilhouette({ className = '' }: { className?: string }) {
  const id = useId();
  const minaret = (x: number) => (
    <g key={x}>
      <rect x={x - 6} y={46} width={12} height={94} />
      <rect x={x - 9} y={66} width={18} height={4} rx={1} />
      <rect x={x - 9} y={92} width={18} height={4} rx={1} />
      <rect x={x - 4.5} y={34} width={9} height={14} />
      <path d={`M${x - 6} 36 Q${x - 6} 24 ${x} 20 Q${x + 6} 24 ${x + 6} 36 Z`} />
      <rect x={x - 0.75} y={13} width={1.5} height={8} />
      <circle cx={x} cy={12} r={2} />
    </g>
  );
  return (
    <svg viewBox="0 0 240 140" className={className} aria-hidden="true">
      <defs>
        <mask id={`${id}-cut`}>
          <rect width="240" height="140" fill="white" />
          {/* drum windows */}
          {[100, 112, 128, 140].map(x => (
            <path key={x} d={`M${x - 3} 100 V92 Q${x - 3} 87 ${x} 86 Q${x + 3} 87 ${x + 3} 92 V100 Z`} fill="black" />
          ))}
          {/* arcade */}
          {[62, 80, 98, 142, 160, 178].map(x => (
            <path key={x} d={`M${x - 5} 140 V128 Q${x - 5} 120 ${x} 119 Q${x + 5} 120 ${x + 5} 128 V140 Z`} fill="black" />
          ))}
          <path d="M112 140 V124 Q112 112 120 110 Q128 112 128 124 V140 Z" fill="black" />
        </mask>
      </defs>

      <g fill="currentColor" mask={`url(#${id}-cut)`}>
        {/* arcade base */}
        <rect x="50" y="112" width="140" height="28" />
        {/* half-domes */}
        <path d="M58 114 Q58 94 82 90 Q100 94 100 114 Z" />
        <path d="M140 114 Q140 94 158 90 Q182 94 182 114 Z" />
        {/* drum + main dome + finial */}
        <rect x="92" y="82" width="56" height="32" />
        <path d="M88 84 Q88 44 120 38 Q152 44 152 84 Z" />
        <rect x="119.25" y="26" width="1.5" height="13" />
        <circle cx="120" cy="25" r="2.5" />
        {minaret(36)}
        {minaret(204)}
      </g>
    </svg>
  );
}
