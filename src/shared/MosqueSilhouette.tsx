import React, { useId } from 'react';

// Mosque skyline with a crescent, drawn in two layers for depth. Colors come
// from `currentColor` (the front layer) so it sits on any purple surface.
export function MosqueSilhouette({ className = '' }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 240 140" className={className} aria-hidden="true">
      <defs>
        <mask id={`${id}-moon`}>
          <rect width="240" height="140" fill="white" />
          <circle cx="214" cy="20" r="11" fill="black" />
        </mask>
      </defs>
      <circle cx="208" cy="24" r="12" fill="currentColor" opacity="0.9" mask={`url(#${id}-moon)`} />

      {/* back layer */}
      <g fill="currentColor" opacity="0.5">
        <rect x="18" y="52" width="8" height="88" />
        <polygon points="16,52 22,34 28,52" />
        <path d="M40 140 V104 Q40 88 58 84 Q76 88 76 104 V140 Z" />
        <rect x="190" y="60" width="8" height="80" />
        <polygon points="188,60 194,42 200,60" />
        <path d="M160 140 V108 Q160 94 176 90 Q192 94 192 108 V140 Z" />
      </g>

      {/* front layer */}
      <g fill="currentColor" opacity="0.92">
        <rect x="64" y="40" width="11" height="100" />
        <rect x="61" y="62" width="17" height="4" rx="1" />
        <polygon points="62,40 69.5,14 77,40" />
        <rect x="164" y="40" width="11" height="100" />
        <rect x="161" y="62" width="17" height="4" rx="1" />
        <polygon points="162,40 169.5,14 177,40" />
        <path d="M86 140 V92 Q86 60 120 50 Q154 60 154 92 V140 Z" />
        <rect x="119" y="34" width="2" height="16" />
        <circle cx="120" cy="32" r="3" />
        <path d="M80 140 V116 Q80 106 92 103 Q104 106 104 116 V140 Z" />
        <path d="M136 140 V116 Q136 106 148 103 Q160 106 160 116 V140 Z" />
      </g>
    </svg>
  );
}
