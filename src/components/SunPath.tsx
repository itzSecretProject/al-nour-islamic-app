import React from 'react';

interface Marker { name: string; minutes: number }

interface Props {
  fajr: number;
  sunrise: number;
  maghrib: number;
  isha: number;
  markers: Marker[];      // the five prayers, minutes after midnight
  nowMinutes: number;
  nextName: string | null;
  nextLabel: string;      // localized name of the next prayer
}

const W = 340;
const HORIZON = 78;
const AMP = 56;
const PAD = 12;

// The sun's height follows a sine wave that crosses the horizon at sunrise and
// maghrib, so Fajr and Isha sit below the line as they do in the sky.
export function SunPath({ fajr, sunrise, maghrib, isha, markers, nowMinutes, nextName, nextLabel }: Props) {
  const start = fajr - 40;
  const end = isha + 40;
  const x = (m: number) => PAD + ((m - start) / (end - start)) * (W - 2 * PAD);
  const y = (m: number) => HORIZON - AMP * Math.sin((Math.PI * (m - sunrise)) / (maghrib - sunrise));
  const path = (from: number, to: number) => {
    const steps = 48;
    let d = '';
    for (let i = 0; i <= steps; i++) {
      const m = from + ((to - from) * i) / steps;
      d += `${i ? 'L' : 'M'}${x(m).toFixed(1)},${y(m).toFixed(1)}`;
    }
    return d;
  };
  const now = Math.min(end, Math.max(start, nowMinutes));
  const isDay = nowMinutes >= sunrise && nowMinutes <= maghrib;
  const next = markers.find(m => m.name === nextName);

  return (
    <svg viewBox={`0 0 ${W} 120`} className="w-full h-auto" role="img" aria-label="Prayer times across the day">
      <line x1={PAD} x2={W - PAD} y1={HORIZON} y2={HORIZON} stroke="currentColor" className="text-white/10" strokeDasharray="2 4" />
      <path d={path(start, end)} fill="none" stroke="currentColor" className="text-white/15" strokeWidth={1.5} />
      {now > start && (
        <path d={path(start, now)} fill="none" stroke="currentColor" className="text-gold" strokeWidth={2} strokeLinecap="round" />
      )}
      {markers.map(m => {
        const passed = m.minutes <= nowMinutes;
        const isNext = m.name === nextName;
        return (
          <circle
            key={m.name}
            cx={x(m.minutes)}
            cy={y(m.minutes)}
            r={isNext ? 4.5 : 3}
            className={isNext ? 'fill-canvas stroke-gold' : passed ? 'fill-gold' : 'fill-white/30'}
            strokeWidth={isNext ? 2 : 0}
          />
        );
      })}
      {next && (
        <text
          x={Math.min(W - PAD, Math.max(PAD, x(next.minutes)))}
          y={y(next.minutes) - 11}
          textAnchor="middle"
          className="fill-gold text-[11px] font-semibold"
        >
          {nextLabel}
        </text>
      )}
      <circle cx={x(now)} cy={y(now)} r={7} className={isDay ? 'fill-gold' : 'fill-sage'} />
      <circle cx={x(now)} cy={y(now)} r={10} fill="none" stroke="currentColor" className={isDay ? 'text-gold/30' : 'text-sage/30'} strokeWidth={1} />
    </svg>
  );
}
