// Seeded randomness and smooth noise. Everything in a frame must be deterministic (Remotion renders frames in any
// order, in several browser tabs at once), so never use Math.random() anywhere in the video code.

export type Rnd = () => number;

export function rng(seed: number): Rnd {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (t: number) => {
  t = clamp(t);
  return t * t * t * (t * (t * 6 - 15) + 10); // smootherstep
};
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = (t: number) => Math.pow(clamp(t), 2.2);
export const range = (r: Rnd, a: number, b: number) => a + (b - a) * r();
export const pick = <T,>(r: Rnd, xs: T[]) => xs[Math.floor(r() * xs.length) % xs.length];

function hash(i: number, seed: number) {
  let h = Math.imul(i ^ 0x27d4eb2d, 0x9e3779b1) ^ Math.imul(seed, 0x85ebca6b);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
  return ((h >>> 0) % 100000) / 100000;
}

/** 1D value noise in [-1, 1], smooth. */
export function noise1(x: number, seed = 0) {
  const i = Math.floor(x), f = x - i;
  const a = hash(i, seed), b = hash(i + 1, seed);
  return (lerp(a, b, f * f * (3 - 2 * f)) - 0.5) * 2;
}

/** fractal 1D noise in about [-1, 1] */
export function fbm1(x: number, seed = 0, oct = 4) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let o = 0; o < oct; o++) { s += a * noise1(x * f, seed + o * 17); n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}

/** colour helpers: "#rrggbb" <-> rgb, mixing, alpha */
export function hex(c: string): [number, number, number] {
  if (c.startsWith("rgb")) { const m = c.match(/[\d.]+/g)!.map(Number); return [m[0], m[1], m[2]]; }
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgb(r: number, g: number, b: number, a = 1) {
  return a >= 1 ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${a.toFixed(3)})`;
}
export function mix(c1: string, c2: string, t: number, a = 1) {
  const p = hex(c1), q = hex(c2);
  return rgb(lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t), a);
}
export function alpha(c: string, a: number) {
  const p = hex(c);
  return rgb(p[0], p[1], p[2], a);
}
export function toHex(c: string) {
  const m = c.match(/\d+(\.\d+)?/g)!.map(Number);
  return "#" + [m[0], m[1], m[2]].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
}
/** shift a colour: mul brightness, add saturation (-1..1) */
export function shade(c: string, bright: number, sat = 0) {
  let [r, g, b] = hex(c);
  const l = (r + g + b) / 3;
  r = l + (r - l) * (1 + sat); g = l + (g - l) * (1 + sat); b = l + (b - l) * (1 + sat);
  return rgb(clamp(r * bright, 0, 255), clamp(g * bright, 0, 255), clamp(b * bright, 0, 255));
}
