import { useId, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';

// ---------------------------------------------------------------------------
// Illustrations for the Learn-to-Pray guide.
//
// One character throughout: an adult man in an ankle-length thobe and a kufi,
// drawn flat in `currentColor` only (tones are fill opacities of that colour).
// Parts are listed back-to-front; each part is masked by every part in front
// of it (plus a hairline gap), so translucent fills still layer like opaque
// paper cut-outs and no outline ever shows through a limb.
// Salah poses that read better from the side (ruku, sujood, sitting) face
// right; standing poses are drawn from the front. viewBox is 0 0 100 120.
// ---------------------------------------------------------------------------

export type FigureGender = 'man' | 'woman';

export type FigureKind =
  | 'takbir' | 'qiyam' | 'ruku' | 'itidal' | 'sujood' | 'julus' | 'tashahhud' | 'salawat' | 'tasleem'
  | 'hands' | 'mouth' | 'nose' | 'face' | 'arm' | 'head' | 'feet' | 'body' | 'water' | 'intention';

type Pt = [number, number];

interface Part {
  d: string;
  /** fill opacity */
  o?: number;
  /** SVG transform */
  t?: string;
  /** scale contained in `t` — stroke widths are divided by it */
  k?: number;
  /** outline width (default 1.5) */
  sw?: number;
  /** extra detail strokes drawn inside the part (folds, seams…) */
  lines?: string;
  lw?: number;
  lo?: number;
  /** woman only: drawn beneath the khimar (upper arms) */
  under?: boolean;
}

const TONE = { hijab: 0.26, robe: 0.13, skin: 0.3, beard: 0.45, cap: 0.07, hair: 0.55, mat: 0.09, far: 0.06, water: 0.3, metal: 0.16 };
const GAP = 0.75;
const MIRROR = 'matrix(-1 0 0 1 100 0)';

// ---- geometry helpers -----------------------------------------------------

const r2 = (v: number) => Math.round(v * 100) / 100;
const P = (p: Pt) => `${r2(p[0])} ${r2(p[1])}`;

function ell(cx: number, cy: number, rx: number, ry: number): string {
  return `M${r2(cx - rx)} ${r2(cy)}A${rx} ${ry} 0 1 0 ${r2(cx + rx)} ${r2(cy)}A${rx} ${ry} 0 1 0 ${r2(cx - rx)} ${r2(cy)}Z`;
}

function tr(x: number, y: number, rot = 0, s = 1, flip = false): string {
  return `translate(${x} ${y}) rotate(${rot}) scale(${flip ? -s : s} ${s})`;
}

function smooth(pts: Pt[]): string {
  // Catmull-Rom through the points, as cubic Béziers (assumes the pen is at pts[0])
  let d = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${P(c1)} ${P(c2)} ${P(p2)}`;
  }
  return d;
}

/** A rounded, tapering limb through joint points (shoulder → elbow → wrist…). */
function limb(pts: Pt[], w: number | number[]): string {
  const ws = typeof w === 'number' ? pts.map(() => w) : w;
  const unit = (x: number, y: number): Pt => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  const segN = pts.slice(0, -1).map((p, i) => {
    const [dx, dy] = unit(pts[i + 1][0] - p[0], pts[i + 1][1] - p[1]);
    return [-dy, dx] as Pt;
  });
  const nrm = pts.map((_, i) => {
    if (i === 0) return segN[0];
    if (i === pts.length - 1) return segN[i - 1];
    const a = segN[i - 1], b = segN[i];
    const m = unit(a[0] + b[0], a[1] + b[1]);
    const s = 1 / Math.max(0.7, m[0] * a[0] + m[1] * a[1]);
    return [m[0] * s, m[1] * s] as Pt;
  });
  const L = pts.map((p, i) => [p[0] + nrm[i][0] * ws[i] / 2, p[1] + nrm[i][1] * ws[i] / 2] as Pt);
  const R = pts.map((p, i) => [p[0] - nrm[i][0] * ws[i] / 2, p[1] - nrm[i][1] * ws[i] / 2] as Pt).reverse();
  const re = ws[ws.length - 1] / 2, rs = ws[0] / 2;
  return `M${P(L[0])}${smooth(L)}A${r2(re)} ${r2(re)} 0 0 0 ${P(R[0])}${smooth(R)}A${r2(rs)} ${r2(rs)} 0 0 0 ${P(L[0])}Z`;
}

/** short line across the segment a→b at fraction t (sleeve cuffs, hems) */
function across(a: Pt, b: Pt, t: number, len: number): string {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l * len / 2, ny = dx / l * len / 2;
  const cx = a[0] + dx * t, cy = a[1] + dy * t;
  return `M${r2(cx + nx)} ${r2(cy + ny)}L${r2(cx - nx)} ${r2(cy - ny)}`;
}

/** Hand, wrist at the origin, fingers along -y. `thumb` = side of the thumb (+1 = +x). */
function handPath(L = 10.6, W = 5, thumb: -1 | 0 | 1 = 0): string {
  const sx = W / 5, sy = L / 10.6, s = thumb === -1 ? -1 : 1;
  const q = (x: number, y: number) => `${r2(x * sx * s)} ${r2(y * sy)}`;
  const tip = `M${q(-2.1, 0)}C${q(-2.5, -2.6)} ${q(-2.6, -5.2)} ${q(-2.5, -7)}C${q(-2.4, -9.3)} ${q(-1.5, -10.6)} ${q(0, -10.6)}C${q(1.5, -10.6)} ${q(2.4, -9.3)} ${q(2.5, -7)}`;
  if (!thumb) return `${tip}C${q(2.6, -5.2)} ${q(2.5, -2.6)} ${q(2.1, 0)}Z`;
  return `${tip}L${q(2.5, -6.3)}C${q(3.3, -7.1)} ${q(4.5, -6.9)} ${q(4.35, -5.6)}C${q(4.1, -4.2)} ${q(3.1, -2.7)} ${q(2.2, -1.2)}L${q(2.1, 0)}Z`;
}
function fingerLines(L = 10.6, W = 5): string {
  const sx = W / 5, sy = L / 10.6;
  return `M${r2(-0.85 * sx)} ${r2(-10.1 * sy)}L${r2(-0.85 * sx)} ${r2(-7.4 * sy)}M${r2(0.85 * sx)} ${r2(-10.1 * sy)}L${r2(0.85 * sx)} ${r2(-7.4 * sy)}`;
}
function hand(x: number, y: number, rot: number, o: { L?: number; W?: number; thumb?: -1 | 0 | 1; fingers?: boolean; t?: string } = {}): Part {
  const { L = 10.6, W = 5, thumb = 0, fingers = false } = o;
  return {
    d: handPath(L, W, thumb),
    t: `${o.t ?? ''} ${tr(x, y, rot)}`.trim(),
    o: TONE.skin,
    lines: fingers ? fingerLines(L, W) : undefined,
    lw: 0.6,
    lo: 0.5,
  };
}

const mirror = (p: Part): Part => ({ ...p, t: `${MIRROR} ${p.t ?? ''}`.trim() });

function dropPath(x: number, y: number, r: number): string {
  return `M${r2(x)} ${r2(y - 1.9 * r)}C${r2(x + 0.5 * r)} ${r2(y - 1.1 * r)} ${r2(x + r)} ${r2(y - 0.5 * r)} ${r2(x + r)} ${r2(y + 0.1 * r)}A${r} ${r} 0 0 1 ${r2(x - r)} ${r2(y + 0.1 * r)}C${r2(x - r)} ${r2(y - 0.5 * r)} ${r2(x - 0.5 * r)} ${r2(y - 1.1 * r)} ${r2(x)} ${r2(y - 1.9 * r)}Z`;
}

// ---- heads ------------------------------------------------------------------

/** kufi/hair: bearded man · hijab: woman's khimar · bun: woman's hair (wudu close-up) · plain: neutral */
type HeadStyle = 'kufi' | 'hair' | 'hijab' | 'hijabShort' | 'bun' | 'plain';

/** Head seen from the front, centre (x, y). `turn` shifts the face sideways (tasleem). */
function frontHead(x: number, y: number, s = 1, style: HeadStyle = 'kufi', turn = 0): Part[] {
  const t = tr(x, y, 0, s);
  if (style === 'plain') return [{ d: ell(0, 0, 6.1, 7.3), t, k: s, o: TONE.skin }];
  if (style === 'hijab') {
    return [
      // khimar: covers hair, ears, neck and falls over the shoulders and chest
      {
        d: 'M0 -9.4C5.4 -9.4 8.2 -5.6 8.2 -0.6C8.2 3.4 7.8 6.6 9.2 9.4C11.2 12.4 14.4 14 14.8 18C15.2 23 14.4 28 12.2 30.2C8.2 32.8 4 33.8 0 33.8C-4 33.8 -8.2 32.8 -12.2 30.2C-14.4 28 -15.2 23 -14.8 18C-14.4 14 -11.2 12.4 -9.2 9.4C-7.8 6.6 -8.2 3.4 -8.2 -0.6C-8.2 -5.6 -5.4 -9.4 0 -9.4Z',
        t, k: s, o: TONE.hijab,
        lines: 'M-9.6 12.6C-5 16.6 5 16.6 9.6 12.6 M-11.8 22C-6 25.4 6 25.4 11.8 22',
      },
      { d: ell(turn, 0.6, turn ? 4 : 4.8, 6.2), t, k: s, o: TONE.skin },
    ];
  }
  const parts: Part[] = [
    { d: `${ell(-6.05, 1, 1.45, 2.2)}${ell(6.05, 1, 1.45, 2.2)}`, t, k: s, o: TONE.skin },
    { d: ell(0, 0, 6.1, 7.3), t, k: s, o: TONE.skin },
    // full, neat beard (no facial features)
    { d: 'M-6.05 1.4C-6 6.6 -3.6 10 0 10C3.6 10 6 6.6 6.05 1.4C4.8 3.8 2.8 5 0 5C-2.8 5 -4.8 3.8 -6.05 1.4Z', t, k: s, o: TONE.beard },
  ];
  if (style === 'hair' || style === 'bun') {
    parts.push({ d: 'M-6.1 -0.6C-6.6 -5.6 -3.6 -8 0 -8C3.6 -8 6.6 -5.6 6.1 -0.6C5.4 -3.6 3.4 -4.9 0 -4.9C-3.4 -4.9 -5.4 -3.6 -6.1 -0.6Z', t, k: s, o: TONE.hair });
  } else {
    parts.push({
      d: 'M-6.6 -2.3C-6.7 -7.4 -3.7 -9.5 0 -9.5C3.7 -9.5 6.7 -7.4 6.6 -2.3C3 -1.5 -3 -1.5 -6.6 -2.3Z',
      t, k: s, o: TONE.cap,
      lines: 'M-6.5 -4.3C-3 -3.6 3 -3.6 6.5 -4.3', lw: 0.7, lo: 0.6,
    });
  }
  return parts;
}

const PROFILE = 'M-6.2 0.5C-6.4 -4.5 -3.4 -7.4 0.4 -7.4C3.8 -7.4 5.9 -5.2 6.1 -2.2L6 -1C6.5 -0.2 7.4 1.1 7.5 1.9C7.4 2.5 6.8 2.7 6.2 2.8L6.1 4.6C6.1 6.4 4.8 7.4 3.2 7.4L0.5 7.4C-1 7.4 -2.5 6.6 -3.4 5.6C-5.3 4.6 -6.1 2.8 -6.2 0.5Z';
const PROFILE_HAIR = 'M5.9 -3C5.5 -6.4 3.2 -8.2 0.2 -8.2C-4 -8.2 -6.9 -5.2 -6.8 -1C-6.8 0.6 -6.6 1.8 -6.2 2.6C-5.9 0.2 -5.2 -2 -3.8 -3.4C-1.8 -5.2 1.4 -5.4 3.4 -4.4C4.4 -3.9 5.2 -3.4 5.9 -3Z';

/** Head in profile facing +x (right), centre (x, y), rotated by `rot`. */
function sideHead(x: number, y: number, rot = 0, o: { s?: number; style?: HeadStyle; flip?: boolean } = {}): Part[] {
  const s = o.s ?? 1;
  const style = o.style ?? 'kufi';
  const t = tr(x, y, rot, s, o.flip);
  const face: Part = { d: PROFILE, t, k: s, o: TONE.skin };
  if (style === 'hijab' || style === 'hijabShort') {
    return [
      face,
      {
        // khimar framing the face, falling over neck, shoulders and back
        // (shorter fall when the head is bowed, so it doesn't read as a block)
        d: style === 'hijab'
          ? 'M4.9 -5.5C3.8 -8.4 1.6 -9.5 -0.6 -9.5C-5.8 -9.5 -8.7 -5.4 -8.5 0C-8.4 4 -8.9 7 -9.7 10C-10.7 14 -11.1 19 -10.1 24C-6 26.7 0 26.9 6.2 25C7 20 6.8 14 5.4 9.6C5 8.6 4.6 8.2 4.1 8C2.1 7.6 1 5 0.8 1.6C0.7 -1.6 2 -4.1 4.9 -5.5Z'
          : 'M4.9 -5.5C3.8 -8.4 1.6 -9.5 -0.6 -9.5C-5.8 -9.5 -8.7 -5.4 -8.5 0C-8.4 4 -8.9 7 -9.4 10C-9.8 12.6 -9.4 14.6 -8.4 15.6C-4 17 1.6 17 5.8 15.4C6.4 13 6.4 11 5.4 9.6C5 8.6 4.6 8.2 4.1 8C2.1 7.6 1 5 0.8 1.6C0.7 -1.6 2 -4.1 4.9 -5.5Z',
        t, k: s, o: TONE.hijab,
        lines: style === 'hijab' ? 'M-9.4 13C-5 15 1 15.4 5.8 14.6' : undefined,
      },
    ];
  }
  if (style === 'bun') {
    return [
      { d: ell(-7.4, -3.6, 2.7, 2.5), t, k: s, o: TONE.hair },
      face,
      { d: ell(-1.3, 0.7, 1.35, 2.05), t, k: s, o: TONE.skin },
      { d: PROFILE_HAIR, t, k: s, o: TONE.hair },
    ];
  }
  const parts: Part[] = [
    face,
    { d: 'M0.6 -0.8C0.8 2.2 2.6 3.7 4.8 3.6C5.5 3.5 6 3.2 6.25 3C6.7 4.2 6.7 5.6 6.4 6.8C5.9 9.4 4 10.6 1.6 10.4C-1 10.2 -2.8 8.6 -3.6 6.2C-2 4.6 -0.4 2.4 0.6 -0.8Z', t, k: s, o: TONE.beard },
    { d: ell(-1.3, 0.7, 1.35, 2.05), t, k: s, o: TONE.skin },
  ];
  if (style === 'hair') {
    parts.push({ d: PROFILE_HAIR, t, k: s, o: TONE.hair });
  } else {
    parts.push({
      d: 'M-6.7 0.3C-7 -5 -3.6 -8.7 0.4 -8.7C4 -8.7 6.5 -6.4 6.7 -3.2L6.5 -2.6C2 -1.6 -2.6 -0.9 -6.7 0.3Z',
      t, k: s, o: TONE.cap,
      lines: 'M-6.75 -1.7C-2.6 -2.8 2 -3.6 6.65 -4.6', lw: 0.7, lo: 0.6,
    });
  }
  return parts;
}

/**
 * Stack body, head and limbs. For the woman, limb parts marked `under` (upper
 * arms) go beneath the khimar, which drapes over the shoulders.
 */
function assemble(base: Part[], head: Part[], limbs: Part[], woman: boolean): Part[] {
  if (!woman) return [...base, ...head, ...limbs];
  return [...base, ...limbs.filter((p) => p.under), ...head, ...limbs.filter((p) => !p.under)];
}

// ---- prayer mats ------------------------------------------------------------

const frontMat = (): Part => ({
  d: 'M26 103.5L74 103.5L83 117.5L17 117.5Z',
  o: TONE.mat, sw: 1.2,
  lines: 'M28.6 105.2L71.4 105.2L79.2 115.9L20.8 115.9Z M19 119.4L19 117.6 M24 119.4L24 117.6 M29 119.4L29 117.6 M34 119.4L34 117.6 M39 119.4L39 117.6 M44 119.4L44 117.6 M49 119.4L49 117.6 M54 119.4L54 117.6 M59 119.4L59 117.6 M64 119.4L64 117.6 M69 119.4L69 117.6 M74 119.4L74 117.6 M79 119.4L79 117.6',
  lw: 0.6, lo: 0.55,
});

const sideMat = (x0 = 6, x1 = 94, y = 108): Part => ({
  d: `M${x0 + 2} ${y - 2.4}L${x1 - 2} ${y - 2.4}L${x1 + 1} ${y + 2.4}L${x0 - 1} ${y + 2.4}Z`,
  o: TONE.mat, sw: 1.2,
  lines: `M${x0 + 4} ${y - 1}L${x1 - 4} ${y - 1} M${x0 - 1.4} ${y - 1.4}L${x0 - 3.4} ${y - 1.4} M${x0 - 2} ${y}L${x0 - 4} ${y} M${x0 - 2.6} ${y + 1.4}L${x0 - 4.6} ${y + 1.4} M${x1 + 1.4} ${y - 1.4}L${x1 + 3.4} ${y - 1.4} M${x1 + 2} ${y}L${x1 + 4} ${y} M${x1 + 2.6} ${y + 1.4}L${x1 + 4.6} ${y + 1.4}`,
  lw: 0.6, lo: 0.55,
});

const groundShadow = (): Part => ({ d: ell(50, 112.2, 22, 3), o: 0.07, sw: 0 });

// ---- standing (front view) --------------------------------------------------

const STAND_THOBE: Part = {
  d: 'M45.2 26.6C41 26.9 37.6 27.6 36.4 30.6C35.6 33 35.8 38 36 44L35.4 108.2C42 109.4 58 109.4 64.6 108.2L64 44C64.2 38 64.4 33 63.6 30.6C62.4 27.6 59 26.9 54.8 26.6C53.6 28.6 52 29.4 50 29.4C48 29.4 46.4 28.6 45.2 26.6Z',
  o: TONE.robe,
  lines: 'M50 29.6L50 45 M35.6 104.4C42 105.6 58 105.6 64.4 104.4',
};

// woman: loose floor-length dress, feet covered
const STAND_DRESS: Part = {
  d: 'M45.2 26.6C41 26.9 37.6 27.6 36.4 30.6C35.6 33 35.6 38 35.6 44L33.4 111.4C42 112.8 58 112.8 66.6 111.4L64.4 44C64.4 38 64.4 33 63.6 30.6C62.4 27.6 59 26.9 54.8 26.6C53.6 28.6 52 29.4 50 29.4C48 29.4 46.4 28.6 45.2 26.6Z',
  o: TONE.robe,
  lines: 'M34 106.6C42 107.9 58 107.9 66 106.6 M44 60L42.6 104 M56 60L57.4 104',
};

function standing(arms: Part[], o: { woman?: boolean; style?: HeadStyle; plain?: boolean } = {}): Part[] {
  const woman = !!o.woman;
  const base: Part[] = woman
    ? [{ d: `${ell(45.4, 112, 3.3, 1.5)}${ell(54.6, 112, 3.3, 1.5)}`, o: TONE.robe }, STAND_DRESS]
    : [
        { d: `${ell(45.2, 110.6, 3.4, 1.95)}${ell(54.8, 110.6, 3.4, 1.95)}`, o: TONE.skin },
        { d: limb([[50, 20], [50, 28.5]], 5.4), o: TONE.skin },
        o.plain ? { ...STAND_THOBE, lines: undefined } : STAND_THOBE,
      ];
  return assemble(base, frontHead(50, 16, 1, o.style ?? (woman ? 'hijab' : 'kufi')), arms, woman);
}

function armsAtSides(): Part[] {
  const a: Pt[] = [[37.4, 31.2], [35.4, 47], [35.7, 62.4]];
  const right: Part[] = [
    { d: limb(a, [6.6, 5.6, 4.8]), o: TONE.robe, lines: across(a[1], a[2], 0.84, 5.1), under: true },
    hand(35.7, 62.2, 181, { L: 10.4, W: 4.1, thumb: -1 }),
  ];
  return [...right, ...right.map(mirror)];
}

function armsTakbir(): Part[] {
  const up: Pt[] = [[37.6, 31.4], [30.8, 41.6]];
  const fore: Pt[] = [[30.9, 41.4], [35.2, 28.6]];
  const right: Part[] = [
    { d: limb(up, [6.4, 5.4]), o: TONE.robe, under: true },
    { d: limb(fore, [5.4, 4.7]), o: TONE.robe, lines: across(fore[0], fore[1], 0.8, 5) },
    hand(35.2, 28.8, -3, { L: 10.8, W: 5.2, thumb: 1, fingers: true }),
  ];
  return [...right, ...right.map(mirror)];
}

function armsQiyam(): Part[] {
  // the left arm (viewer's right) first, so the right hand ends up on top
  const lu: Pt[] = [[62.6, 31.2], [64.4, 46]];
  const lf: Pt[] = [[64.3, 46.8], [54.8, 47]];
  const ru: Pt[] = [[37.4, 31.2], [35.6, 45.6]];
  const rf: Pt[] = [[35.7, 46.2], [46.6, 45]];
  return [
    { d: limb(lu, [6.6, 5.6]), o: TONE.robe, under: true },
    { d: limb(lf, [5.6, 4.8]), o: TONE.robe, lines: across(lf[0], lf[1], 0.82, 5) },
    hand(54.8, 47, -88, { L: 10, W: 4.6, thumb: 1 }),
    { d: limb(ru, [6.6, 5.6]), o: TONE.robe, under: true },
    { d: limb(rf, [5.6, 4.8]), o: TONE.robe, lines: across(rf[0], rf[1], 0.82, 5) },
    hand(46.6, 45, 92, { L: 10.4, W: 4.8, thumb: -1 }),
  ];
}

// ---- seated (front view) ----------------------------------------------------

const SIT_THOBE: Part = {
  d: 'M45.2 57.6C41 57.9 37.6 58.6 36.4 61.6C35.6 64 35.8 70 36 76C36.2 82 35.6 86 33.4 90C30.4 95 29 100 29.4 104C29.8 107 31.4 108.2 34 108.2L66 108.2C68.6 108.2 70.2 107 70.6 104C71 100 69.6 95 66.6 90C64.4 86 63.8 82 64 76C64.2 70 64.4 64 63.6 61.6C62.4 58.6 59 57.9 54.8 57.6C53.6 59.6 52 60.4 50 60.4C48 60.4 46.4 59.6 45.2 57.6Z',
  o: TONE.robe,
  lines: 'M50 60.6L50 75 M50 96C49.6 100 49.6 104 50 108 M38 89C42 91 46 92 50 92.2C54 92 58 91 62 89',
};

function seatedFront(head: Part[], woman: boolean): Part[] {
  const a: Pt[] = [[37.4, 62], [34.4, 77], [37.6, 89.2]];
  const right: Part[] = [
    { d: limb(a, [6.6, 5.6, 4.8]), o: TONE.robe, lines: across(a[1], a[2], 0.82, 5.1), under: true },
    hand(37.6, 89, 174, { L: 8.6, W: 4.7, thumb: -1 }),
  ];
  const base: Part[] = woman
    ? [frontMat(), SIT_THOBE]
    : [frontMat(), { d: limb([[50, 51], [50, 59.5]], 5.4), o: TONE.skin }, SIT_THOBE];
  return assemble(base, head, [...right, ...right.map(mirror)], woman);
}

// ---- seated (side view, iftirash) --------------------------------------------

const SIDE_SIT_THOBE: Part = {
  d: 'M48.4 57.6C46 58.4 44 60.4 43.3 63.6C42.3 69 42.2 78 42.2 86C42.2 92 41.2 98 43 102.6C43.6 104.8 44.6 106.6 46 107.4L77 107.4C80.4 107.4 81.8 104.8 81.6 102.6C81.4 100.2 79.8 98.8 77.4 98.2C72 96.8 64 95.4 59.4 93.6C58.4 90 58.6 84 58.8 78C59 72 59.2 66 58 62.2C57.2 59.8 56.4 58.6 55.8 58C53.4 59.8 50.8 59.4 48.4 57.6Z',
  o: TONE.robe,
  lines: 'M56 99.2C62 102 70 103.6 78 103.2 M46 103.6C48 105 50 106 52 106.6',
};

function seatedSide(handParts: Part[], woman: boolean): Part[] {
  const a: Pt[] = [[50.4, 64], [52.6, 81.4], [64.2, 91.2]];
  const base: Part[] = [
    sideMat(28, 90),
    // right foot upright behind, toes bent towards the qibla
    { d: 'M39.8 93.4C37.9 93.8 37.5 97 37.9 100C38.3 103 39.1 106 40.5 107.4C41.7 108.3 45.6 108.4 48 108L48 104.2C45.6 103.2 44.4 100 44.2 96.6C44 94.4 42 93 39.8 93.4Z', o: woman ? TONE.robe : TONE.skin },
    ...(woman ? [] : [{ d: limb([[51.2, 61.4], [52.2, 54]], [5.6, 5]), o: TONE.skin }]),
    SIDE_SIT_THOBE,
  ];
  return assemble(
    base,
    sideHead(54, 47.6, 7, { style: woman ? 'hijab' : 'kufi' }),
    [{ d: limb(a, [6.2, 5.3, 4.5]), o: TONE.robe, lines: across(a[1], a[2], 0.82, 4.8), under: true }, ...handParts],
    woman,
  );
}

// ---- poses --------------------------------------------------------------------

interface Pose { parts: Part[]; g?: string; pg?: string; k?: number; under?: ReactNode; over?: ReactNode }

const SIDE_SIT = 'translate(-22.6 -28.3) scale(1.22)';
const FRONT_SIT = 'translate(-7.5 -25.7) scale(1.15)';

function pose(kind: FigureKind, woman: boolean): Pose {
  const feet = woman ? TONE.robe : TONE.skin;
  const farFeet = woman ? TONE.far * 1.6 : TONE.far;
  switch (kind) {
    case 'intention':
      return {
        parts: [groundShadow(), ...standing(armsAtSides(), { woman })],
        over: <HeartGlow x={55.5} y={39} />,
      };
    case 'takbir':
      return { parts: [frontMat(), ...standing(armsTakbir(), { woman })] };
    case 'qiyam':
      return { parts: [frontMat(), ...standing(armsQiyam(), { woman })] };
    case 'itidal':
      return { parts: [frontMat(), ...standing(armsAtSides(), { woman })] };

    case 'ruku': {
      // back level, hands on the knees; the woman keeps her elbows closer in
      const arm: Pt[] = woman ? [[63.4, 56.6], [51, 64.4], [41.4, 77.2]] : [[63.4, 56.6], [52.2, 67.2], [41.4, 77.2]];
      return {
        g: 'translate(-11.6 -26) scale(1.1)',
        k: 1.1,
        parts: assemble(
          [
            sideMat(16, 90),
            { d: 'M31.8 104C31 105.6 31 107.4 32 108.2L44 108.2C45.8 108.2 46 106.4 44.4 105.8C41.4 104.8 38.8 103.6 37.8 102.4Z', o: farFeet },
            { d: 'M33.4 104C32.6 105.6 32.6 107.4 33.6 108.2L45.6 108.2C47.4 108.2 47.6 106.4 46 105.8C43 104.8 40.4 103.6 39.4 102.4Z', o: feet },
            ...(woman ? [] : [{ d: limb([[64.4, 55.6], [70.6, 55.2]], [5.8, 5.2]), o: TONE.skin }]),
            {
              d: woman
                ? 'M68 52.2C60 51.2 46 51 36 51.4C31.6 51.6 29.2 54 29.2 58C29.2 62 30.4 66 30.8 72L30.8 106.6C35 107.6 40 107.6 44.2 106.6L42 88C41.8 85 42.2 82 41.6 78C41.2 74 40.8 70 41.4 66.8C43 64.4 47 63.4 52 63C57 62.6 62 61.6 65.6 59.8C67.4 58.8 68.8 57.2 69 55.4C69.1 54 68.8 52.8 68 52.2Z'
                : 'M68 52.2C60 51.2 46 51 36 51.4C31.6 51.6 29.2 54 29.2 58C29.2 62 30.6 66 31.2 72L32.2 104.8C35.4 105.6 39.2 105.6 42.4 104.8L41.6 88C41.6 85 42.2 82 41.6 78C41.2 74 40.8 70 41.4 66.8C43 64.4 47 63.4 52 63C57 62.6 62 61.6 65.6 59.8C67.4 58.8 68.8 57.2 69 55.4C69.1 54 68.8 52.8 68 52.2Z',
              o: TONE.robe,
              lines: woman ? 'M31.2 102.6C35 103.6 40 103.6 43.6 102.6' : 'M32.6 101.6C35.6 102.4 39 102.4 42 101.6',
            },
          ],
          sideHead(76.6, 55.6, 90, { style: woman ? 'hijabShort' : 'kufi' }),
          [
            { d: limb(arm, [6.2, 5.3, 4.6]), o: TONE.robe, lines: across(arm[1], arm[2], 0.82, 4.9), under: true },
            hand(41.4, 77, 172, { L: 10.4, W: 4.3 }),
          ],
          woman,
        ),
      };
    }

    case 'sujood': {
      const toes = (dx: number, o: number): Part => ({
        d: 'M11.2 95.4C9.6 96 9.4 98.4 9.8 101C10.2 103.8 11 106.4 12.4 107.6C13.4 108.4 17.6 108.4 20 108.2L20 105.4C17.8 105 16.4 103.4 15.8 101C15.4 98.8 14.6 96.2 13.6 95.4C12.8 94.8 11.8 94.9 11.2 95.4Z',
        t: dx ? `translate(${dx} 0)` : undefined,
        o,
      });
      if (woman) {
        // same seven points on the ground, body more gathered: belly nearer the
        // thighs and elbows closer to the sides (still lifted off the floor)
        return {
          g: 'translate(-1.75 -41.8) scale(1.15)',
          k: 1.15,
          parts: assemble(
            [
              sideMat(6, 84),
              toes(-1.6, farFeet),
              toes(0, feet),
              {
                d: 'M61 98C59.6 95.6 57.6 93.8 55 92.6C50 90 44 87 38 83.4C34.6 81.2 31.6 79.6 29.2 80C26.8 80.4 26 83 26.4 86C27 90 28 93.6 29.4 96.4C26 98.4 21 99.6 15.8 100.6L15.4 107.9L39.4 108C41.8 108 42.8 106.6 42.6 104.8C42.4 101.4 41 97 39.6 92.6C42.4 94 46 96.4 50 98.6C53.4 100.4 56.4 102 59 102.6C60.8 103 62 102 62.2 100.6C62.3 99.6 61.8 98.6 61 98Z',
                o: TONE.robe,
                lines: 'M18.6 101L18.4 107.6 M31.6 98.6C34.4 100.6 36.6 103 37.8 106',
              },
            ],
            sideHead(67.6, 101.2, 112, { style: 'hijabShort' }),
            [
              { d: limb([[55.6, 97], [47.8, 99.8]], [5.6, 5]), o: TONE.robe, under: true },
              { d: limb([[47.6, 100.2], [53.6, 105.4]], [5, 4.4]), o: TONE.robe, lines: across([47.6, 100.2], [53.6, 105.4], 0.8, 4.6) },
              hand(53.4, 105.7, 93, { L: 9.8, W: 3.1 }),
            ],
            true,
          ),
        };
      }
      return {
        g: 'translate(-1.75 -41.8) scale(1.15)',
        k: 1.15,
        parts: [
          sideMat(6, 84),
          toes(-1.6, farFeet),
          toes(0, feet),
          { d: limb([[58.6, 92.4], [64.4, 97.6]], [5.8, 5.2]), o: TONE.skin },
          {
            d: 'M64 93.2C62.4 90.6 60.2 88.6 57.6 87.4C52 84.4 44 80 37 76C33 73.8 29.8 72.8 27.2 73.4C24.6 74 23.6 76.8 24 80C24.6 85 26 90 27.4 94.2C25 96.8 20.6 98.2 15.8 99.6L15.4 107.9L38.6 108C41 108 42 106.6 41.8 104.6C41.4 100 39.6 94 38.4 88.4C42 89.4 46 91.4 50 93.6C53.6 95.6 57.4 97.6 60.6 98.8C62.6 99.4 64.2 98.2 64.6 96.4C64.8 95.2 64.6 94.2 64 93.2Z',
            o: TONE.robe,
            lines: 'M18.6 100.2L18.4 107.6 M30 96.6C33 99 35.6 102 37 106',
          },
          ...sideHead(70.2, 101.2, 112),
          // upper arm out and back, forearm lifted clear of the floor, palm flat
          { d: limb([[58.4, 92.2], [46.6, 97.4]], [5.8, 5.2]), o: TONE.robe },
          { d: limb([[46.4, 97.8], [54.2, 105.4]], [5.2, 4.5]), o: TONE.robe, lines: across([46.4, 97.8], [54.2, 105.4], 0.8, 4.7) },
          hand(54, 105.7, 93, { L: 9.4, W: 3.1 }),
        ],
      };
    }

    case 'julus':
      return { g: SIDE_SIT, k: 1.22, parts: seatedSide([hand(64.2, 91.6, 102.5, { L: 10.4, W: 3.4 })], woman) };

    case 'tashahhud':
      return {
        g: SIDE_SIT,
        k: 1.22,
        parts: seatedSide([
          // loosely closed hand resting on the thigh…
          { d: 'M-2.5 0C-2.8 -2.4 -2.7 -5 -1.8 -6.2C-0.8 -7.2 1.6 -7 2.4 -5.6C3 -4.4 2.9 -2 2.5 0Z', t: tr(64.2, 91.6, 102.5), o: TONE.skin },
          // …with the index finger raised, pointing towards the qibla
          { d: limb([[69.6, 90.6], [75.6, 85.4]], [2.1, 1.8]), o: TONE.skin },
        ], woman),
      };

    case 'salawat':
      return { g: FRONT_SIT, k: 1.15, parts: seatedFront(frontHead(50, 47, 1, woman ? 'hijab' : 'kufi'), woman) };

    case 'tasleem':
      return {
        g: FRONT_SIT,
        k: 1.15,
        parts: seatedFront(woman ? frontHead(50, 47, 1, 'hijab', -2.2) : sideHead(49.4, 47.2, 0, { flip: true }), woman),
        over: (
          <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
            <path d="M37.6 38.4C33.4 36.6 29.6 38 27.8 41.6" strokeWidth={1.5} />
            <path d="M27.6 37.6L27.6 41.9L31.7 41.4" strokeWidth={1.5} />
            <path d="M62.4 38.4C66.6 36.6 70.4 38 72.2 41.6" strokeWidth={1.1} strokeOpacity={0.4} strokeDasharray="1.6 2" />
          </g>
        ),
      };

    // ---- wudu / ghusl close-ups -------------------------------------------

    case 'hands': {
      const lf: Pt[] = [[6, 112], [30, 84]];
      const rf: Pt[] = [[94, 112], [70, 84]];
      return {
        under: <Tap />,
        parts: [
          { d: limb([[-2, 122], [22, 94]], [15, 13.6]), o: TONE.robe, lines: across([-2, 122], [22, 94], 0.94, 13) },
          { d: limb(lf, [10, 8.6]), o: TONE.skin },
          hand(30, 84, 56, { L: 24, W: 11.4, thumb: 1, fingers: true }),
          { d: limb([[102, 122], [78, 94]], [15, 13.6]), o: TONE.robe, lines: across([102, 122], [78, 94], 0.94, 13) },
          { d: limb(rf, [10, 8.6]), o: TONE.skin },
          hand(70, 84, -56, { L: 24, W: 11.4, thumb: -1, fingers: true }),
        ],
        over: (
          <>
            <Drop x={36} y={92} delay={0.2} />
            <Drop x={64} y={94} delay={0.9} />
            <Drop x={50} y={98} delay={0.5} />
          </>
        ),
      };
    }

    case 'mouth':
    case 'nose': {
      const atNose = kind === 'nose';
      const ht = atNose ? 'translate(4.6 -9.6) rotate(-8 62 70)' : '';
      return {
        parts: [
          { d: 'M4 122C5 108 12 100 23 97C29 95.4 34 95 37 95C43 95 48 96.4 53 99C59 103 62 110 63 122Z', o: TONE.robe, lines: 'M30 96.4C34 99.6 40 100 45 97' },
          { d: limb([[35.6, 100], [36.8, 76]], [15, 14]), o: TONE.skin },
          ...sideHead(40, 56, 0, { s: 3, style: woman ? 'hijab' : 'kufi' }),
          { d: limb([[83.4, 85.6], [106, 106]], [7.8, 9.4]), o: TONE.skin, t: ht },
          { d: limb([[93, 94.6], [112, 112]], [11, 12.4]), o: TONE.robe, t: ht, lines: across([93, 94.6], [112, 112], 0.04, 10.6) },
          {
            d: 'M60.2 69.4C66 71.6 73 74.6 79.6 77.8C81.6 78.8 83 80.6 83.4 82.6L82.2 88.6C76 89.8 68 86.6 63 80.6C60.8 77.8 59.4 73.6 59.6 70.6Z',
            o: TONE.skin, t: ht,
            lines: 'M71 74.2C72.6 71.8 75.8 71.4 78 72.6',
          },
          { d: 'M62.4 71.6C67 73.6 72.6 76 77.6 78.6C72 80.6 66 78.4 62.4 71.6Z', o: TONE.water, t: ht, sw: 1 },
        ],
        over: atNose ? (
          <>
            <path d="M70.6 52.4C68.2 53.6 67.8 56.4 69.4 58.4M74.2 50.2C70.6 52 70 56.6 72.6 59.8" fill="none" stroke="currentColor" strokeWidth={1.2} strokeOpacity={0.55} strokeLinecap="round" />
            <Drop x={74} y={84} delay={0.3} />
          </>
        ) : (
          <>
            <Drop x={70} y={92} delay={0.2} />
            <Drop x={77} y={94} delay={0.9} />
          </>
        ),
      };
    }

    case 'face':
      return {
        parts: [
          { d: 'M6 122C7 107 15 99 28 96.4C34 95.2 40 94.4 44 93.4C46 96 48 96.8 50 96.8C52 96.8 54 96 56 93.4C60 94.4 66 95.2 72 96.4C85 99 93 107 94 122Z', o: TONE.robe, lines: 'M50 97L50 122' },
          { d: limb([[50, 94], [50, 70]], 15), o: TONE.skin },
          ...frontHead(50, 50, 2.6, woman ? 'hijab' : 'kufi'),
          { d: limb([[8, 132], [22, 104]], [16, 14.4]), o: TONE.robe, lines: across([8, 132], [22, 104], 0.97, 13.8) },
          { d: limb([[18, 108], [28, 84]], [10, 9]), o: TONE.skin },
          hand(28, 84, 16, { L: 25, W: 11.6, thumb: -1 }),
          { d: limb([[92, 132], [78, 104]], [16, 14.4]), o: TONE.robe, lines: across([92, 132], [78, 104], 0.97, 13.8) },
          { d: limb([[82, 108], [72, 84]], [10, 9]), o: TONE.skin },
          hand(72, 84, -16, { L: 25, W: 11.6, thumb: 1 }),
        ],
        over: (
          <>
            <Drop x={41} y={88} delay={0.1} />
            <Drop x={59} y={88} delay={0.8} />
            <Drop x={50} y={86} r={1.3} delay={0.45} />
          </>
        ),
      };

    case 'arm':
      return {
        under: <Stream x={44} y1={2} y2={55} />,
        parts: [
          { d: limb([[74, 60], [83, 30]], [12.4, 13.4]), o: TONE.skin },
          {
            d: 'M68 -2L104 -2L104 40C100 43.6 94 44.2 88 42.4C82 40.6 76.6 37.6 74.6 33C72.6 28 71 22 70.4 14C70 8 69 3 68 -2Z',
            o: TONE.robe,
            lines: 'M75.6 32.4C80 35.6 88 38 96 37.8 M72.6 22C78 26 86 28.4 94 28 M74 12C80 15 88 16.4 96 15.6',
          },
          { d: limb([[30, 63.6], [74, 60]], [9.6, 12.4]), o: TONE.skin },
          hand(30, 63.6, -94, { L: 20, W: 10, thumb: 1 }),
        ],
        over: (
          <>
            <Drop x={40} y={74} delay={0.1} />
            <Drop x={56} y={74} delay={0.7} />
            <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeOpacity={0.6}>
              <path d="M24 84C40 90 58 88 74 78" strokeWidth={1.2} strokeDasharray="2 2.4" />
              <path d="M69.4 77.6L74.4 77.6L72.6 82.4" strokeWidth={1.4} />
            </g>
          </>
        ),
      };

    case 'head':
      return {
        parts: [
          { d: 'M2 122C3 110 10 103 21 100C27 98.4 32 98 35 98C41 98 46 99.4 51 102C57 106 60 112 61 122Z', o: TONE.robe, lines: 'M28 99.4C32 102.6 38 103 43 100' },
          { d: limb([[33.6, 103], [34.8, 80]], [14, 13]), o: TONE.skin },
          ...sideHead(38, 61, 0, { s: 2.7, style: woman ? 'bun' : 'hair' }),
          { d: limb([[93, 6], [104, -6]], [12, 13]), o: TONE.robe },
          { d: limb([[63.4, 35.6], [93, 8]], [8, 9.6]), o: TONE.skin },
          { d: limb([[88, 12.6], [106, -3]], [12, 13]), o: TONE.robe, lines: across([88, 12.6], [106, -3], 0.04, 11.4) },
          hand(63.4, 35.4, -101, { L: 25, W: 7.4 }),
        ],
        over: (
          <>
            <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeOpacity={0.6}>
              <path d="M64 22C54 14 34 14 22 25" strokeWidth={1.2} strokeDasharray="2 2.4" />
              <path d="M21.4 20.4L21.6 25.6L26.6 25" strokeWidth={1.4} />
            </g>
            <Drop x={16} y={62} delay={0.2} />
            <Drop x={20} y={76} r={1.3} delay={0.9} />
          </>
        ),
      };

    case 'feet':
      return {
        under: <Stream x={62} y1={2} y2={80} />,
        parts: [
          { d: limb([[38, -4], [39, 70]], [16, 14.4]), o: TONE.skin },
          {
            d: 'M24 -2L54 -2L54 22C51 27 45 29.6 39 29.6C33 29.6 27 27 24 22Z',
            o: TONE.robe,
            lines: 'M24.6 17.6C31 21.6 47 21.6 53.4 17.6 M25 8C31 11 47 11 53 8',
          },
          {
            d: 'M31 64C29.6 72 29 81 30 87C30.8 92 34 94.6 38.6 95L72 96C78 96.2 81.4 94.6 81.4 91.2C81.4 88 79 86.2 75.4 85.4C68 83.6 60 80.4 53 76C49 73.4 46.6 69 46.4 64Z',
            o: TONE.skin,
            lines: `${ell(40.6, 77.6, 2.6, 2.2)} M72.6 87.6C74 89.6 74.2 92.6 73.2 95.8 M77 86.6C78.4 88.6 78.6 91.6 77.8 95.4`,
            lw: 0.8, lo: 0.5,
          },
        ],
        over: (
          <>
            <path d="M26 66L52 66" fill="none" stroke="currentColor" strokeWidth={1.2} strokeOpacity={0.5} strokeDasharray="2 2.2" strokeLinecap="round" />
            <path d="M14 105L90 105" fill="none" stroke="currentColor" strokeWidth={1} strokeOpacity={0.25} strokeLinecap="round" />
            <Drop x={56} y={100} delay={0.15} />
            <Drop x={70} y={100} delay={0.75} />
          </>
        ),
      };

    case 'body':
      return {
        pg: 'translate(8 22) scale(0.84)',
        k: 0.84,
        under: <Shower />,
        parts: [groundShadow(), ...standing(armsAtSides(), { style: 'plain', plain: true })],
      };

    case 'water':
    default:
      return {
        parts: [
          { d: limb([[41.6, 61.4], [27.6, 64], [25.4, 76], [32.6, 86.6]], 3.8), o: TONE.metal },
          { d: limb([[57.8, 88], [68, 78.4], [74, 66.6], [80.4, 56.4]], [6.2, 4.8, 3.8, 3.2]), o: TONE.metal },
          {
            d: 'M40 106C40 103 41.8 101 44 99.6C35 96 31 89 31 81C31 72 37 66 42.4 62L42.4 56C40.6 55 39.6 53.6 39.6 52L54.4 52C54.4 53.6 53.4 55 51.6 56L51.6 62C57 66 63 72 63 81C63 89 59 96 50 99.6C52.2 101 54 103 54 106Z',
            o: TONE.metal,
            lines: 'M31.8 76C38 79.2 56 79.2 62.2 76 M33.6 90C40 92.4 54 92.4 60.4 90 M42.4 58.6L51.6 58.6',
          },
          { d: 'M40.6 52C40.6 46.4 43.4 44 47 44C50.6 44 53.4 46.4 53.4 52Z', o: TONE.metal },
          { d: ell(47, 41.6, 2.2, 2.2), o: TONE.metal },
        ],
        over: (
          <>
            <Drop x={83} y={70} delay={0} fall={26} />
            <Drop x={83} y={70} delay={0.7} fall={26} />
            <path d="M74 106.6C78 104.6 88 104.6 92 106.6M77.6 109.6C80.6 108.6 85.4 108.6 88.4 109.6" fill="none" stroke="currentColor" strokeWidth={1.1} strokeOpacity={0.45} strokeLinecap="round" />
          </>
        ),
      };
  }
}

// ---- water & effects ---------------------------------------------------------

function Drop({ x, y, r = 1.7, delay = 0, fall = 9 }: { x: number; y: number; r?: number; delay?: number; fall?: number }) {
  const reduce = useReducedMotion();
  const d = dropPath(x, y, r);
  const style = { fill: 'currentColor', fillOpacity: 0.35, stroke: 'currentColor', strokeWidth: 1 };
  if (reduce) return <path d={d} {...style} />;
  return (
    <motion.path
      d={d}
      {...style}
      initial={{ y: 0, opacity: 0 }}
      animate={{ y: [0, fall * 0.35, fall], opacity: [0, 1, 0] }}
      transition={{ duration: 1.5, repeat: Infinity, delay, ease: 'easeIn', times: [0, 0.35, 1] }}
    />
  );
}

function Stream({ x, y1, y2 }: { x: number; y1: number; y2: number }) {
  const reduce = useReducedMotion();
  const d = `M${x} ${y1}L${x} ${y2}`;
  return (
    <g fill="none" stroke="currentColor" strokeLinecap="round">
      <path d={d} strokeWidth={4.2} strokeOpacity={0.14} />
      {reduce ? (
        <path d={d} strokeWidth={1.2} strokeOpacity={0.7} strokeDasharray="3 3.4" />
      ) : (
        <motion.path
          d={d} strokeWidth={1.2} strokeOpacity={0.7} strokeDasharray="3 3.4"
          initial={{ strokeDashoffset: 0 }}
          animate={{ strokeDashoffset: -12.8 }}
          transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
        />
      )}
    </g>
  );
}

function Tap() {
  return (
    <>
      <g fill="currentColor" fillOpacity={TONE.metal} stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round">
        <path d="M14 8L40 8C45.5 8 49 11.5 49 17L49 22L41 22L41 18C41 16.9 40.1 16 39 16L14 16Z" />
        <path d="M24 8L24 4.6C24 3.7 24.7 3 25.6 3L32.4 3C33.3 3 34 3.7 34 4.6L34 8" />
        <path d="M14 5L14 19" strokeLinecap="round" />
      </g>
      <Stream x={45} y1={24} y2={68} />
    </>
  );
}

function Shower() {
  return (
    <>
      <g fill="currentColor" fillOpacity={TONE.metal} stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round">
        <path d="M86 2L86 8C86 11 84 12 81 12L56 12" fill="none" />
        <path d="M40 22L60 22L57 14.6C56.6 13.6 55.8 13 54.8 13L45.2 13C44.2 13 43.4 13.6 43 14.6Z" />
      </g>
      <Stream x={44} y1={25} y2={36} />
      <Stream x={50} y1={25} y2={33} />
      <Stream x={56} y1={25} y2={36} />
      <Stream x={31} y1={34} y2={108} />
      <Stream x={69} y1={34} y2={108} />
    </>
  );
}

function HeartGlow({ x, y }: { x: number; y: number }) {
  const reduce = useReducedMotion();
  return (
    <g>
      <circle cx={x} cy={y} r={2.4} fill="currentColor" fillOpacity={0.55} />
      {reduce ? (
        <circle cx={x} cy={y} r={5.4} fill="none" stroke="currentColor" strokeWidth={1} strokeOpacity={0.35} />
      ) : (
        <motion.circle
          cx={x} cy={y} r={5.4} fill="none" stroke="currentColor" strokeWidth={1}
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          initial={{ scale: 0.7, opacity: 0.6 }}
          animate={{ scale: [0.7, 1.5], opacity: [0.6, 0] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeOut' }}
        />
      )}
    </g>
  );
}

// ---- renderer ---------------------------------------------------------------

function Layers({ parts, k = 1 }: { parts: Part[]; k?: number }) {
  const uid = `pf${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const last = parts.length - 1;
  return (
    <>
      <defs>
        {parts.slice(0, last).map((_, i) => (
          <mask key={i} id={`${uid}-${i}`} maskUnits="userSpaceOnUse" x="-60" y="-60" width="220" height="260">
            <rect x="-60" y="-60" width="220" height="260" fill="white" />
            {parts.slice(i + 1).map((q, j) => (
              <path
                key={j} d={q.d} transform={q.t} fill="black" stroke="black" strokeLinejoin="round"
                strokeWidth={((q.sw ?? 1.5) + GAP * 2) / ((q.k ?? 1) * k)}
              />
            ))}
          </mask>
        ))}
      </defs>
      {parts.map((p, i) => (
        <g key={i} mask={i < last ? `url(#${uid}-${i})` : undefined}>
          <path
            d={p.d} transform={p.t} fill="currentColor" fillOpacity={p.o ?? TONE.robe}
            stroke="currentColor" strokeWidth={(p.sw ?? 1.5) / ((p.k ?? 1) * k)} strokeLinejoin="round" strokeLinecap="round"
          />
          {p.lines && (
            <path
              d={p.lines} transform={p.t} fill="none" stroke="currentColor"
              strokeWidth={(p.lw ?? 0.8) / ((p.k ?? 1) * k)} strokeOpacity={p.lo ?? 0.55} strokeLinecap="round" strokeLinejoin="round"
            />
          )}
        </g>
      ))}
    </>
  );
}

export function Figure({ kind, gender = 'man' }: { kind: FigureKind; gender?: FigureGender }) {
  const p = pose(kind, gender === 'woman');
  return (
    <svg width="100%" height="100%" viewBox="0 0 100 120" fill="none" aria-hidden="true" overflow="hidden">
      <g transform={p.g}>
        {p.under}
        <g transform={p.pg}>
          <Layers parts={p.parts} k={p.k} />
        </g>
        {p.over}
      </g>
    </svg>
  );
}
