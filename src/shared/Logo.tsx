import React, { useId } from 'react';

// Al Nour mark: a prayer mat (sajjada) with its mihrab arch and fringe.
// Blue is the brand (landing, app icon); purple matches the app's theme.
const TONES = {
  blue: ['#46b3ff', '#1a73e8', '#0b47b0'],
  purple: ['#b0429f', '#7f2584', '#4c1255'],
} as const;

export type LogoTone = keyof typeof TONES;

export function Logo({ tone = 'purple', className = '', rounded = true }: { tone?: LogoTone; className?: string; rounded?: boolean }) {
  const id = useId();
  const [a, b, c] = TONES[tone];
  return (
    <svg viewBox="0 0 512 512" className={className} role="img" aria-label="Al Nour">
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="0.55" stopColor={b} />
          <stop offset="1" stopColor={c} />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx={rounded ? 112 : 0} fill={`url(#${id}-bg)`} />
      <PrayerMat accent={b} />
    </svg>
  );
}

// The mat itself, centered in a 512 box. Exported so static SVG/PNG assets can
// be generated with the same geometry.
export function PrayerMat({ accent }: { accent: string }) {
  const fringe = Array.from({ length: 12 }, (_, i) => 168 + i * 16);
  return (
    <g>
      {/* fringe */}
      <g stroke="#ffffff" strokeWidth="6" strokeLinecap="round">
        {fringe.map(x => <line key={`t${x}`} x1={x} y1="84" x2={x} y2="100" />)}
        {fringe.map(x => <line key={`b${x}`} x1={x} y1="412" x2={x} y2="428" />)}
      </g>
      {/* mat */}
      <rect x="152" y="98" width="208" height="316" rx="16" fill="#ffffff" />
      <rect x="170" y="116" width="172" height="280" rx="8" fill="none" stroke={accent} strokeWidth="6" />
      {/* mihrab arch */}
      <path d="M196 374 V214 C196 172 224 150 256 134 C288 150 316 172 316 214 V374 Z" fill={accent} />
      {/* simple geometric motif inside the arch */}
      <g fill="#ffffff">
        <path d="M256 236 L270 254 L256 272 L242 254 Z" />
        <path d="M256 300 L266 312 L256 324 L246 312 Z" opacity="0.8" />
        <path d="M226 312 L234 322 L226 332 L218 322 Z" opacity="0.6" />
        <path d="M286 312 L294 322 L286 332 L278 322 Z" opacity="0.6" />
      </g>
      {/* corner dots on the border */}
      <g fill={accent}>
        <circle cx="184" cy="130" r="5" />
        <circle cx="328" cy="130" r="5" />
        <circle cx="184" cy="382" r="5" />
        <circle cx="328" cy="382" r="5" />
      </g>
    </g>
  );
}
