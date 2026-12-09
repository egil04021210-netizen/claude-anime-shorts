// STYLE: one engine, three painterly looks. A story picks one ("anime" | "vangogh" | "picasso") in story.ts
// (STYLE constant) or at render time with --props='{"style":"vangogh"}'.
// What a style changes:
//  1. palettes (merged over the anime LOOKS per light),
//  2. static layers: re-painted after the normal painters run (vangogh: impasto strokes along a flow field with
//     swirls and star halos; picasso: cubist facets: flat planes with tonal splits and dark contours),
//  3. characters: line colour/width, how the shadow is laid (cel crescent | brushed | split planes), the face
//     (anime | cubist: one eye frontal, one in profile, profile nose), costume colours,
//  4. film post: grain, halation, vignette, canvas / paper texture.
// Never reproduce a specific painting: these are period styles applied to OUR scenes and characters.
import { Look, LightName, LOOKS } from "./look";
import { canvas } from "./brush";
import { rng, clamp, lerp } from "./rand";

export type StyleName = "anime" | "vangogh" | "picasso";
let CUR: StyleName = "anime";
export const getStyle = () => CUR;

// ---------------------------------------------------------------------------------------------- palettes
const VG: Partial<Record<LightName, Partial<Look>>> = {
  day: {
    skyTop: "#1d4ea6", skyMid: "#4d86cf", skyHorizon: "#bfd9d6",
    cloudLit: "#f6f1d4", cloudMid: "#cfe0e4", cloudShade: "#7f9ccb", cloudRim: "#fffbe0",
    far: "#5b80b4", farShade: "#3c5e9c", haze: "#aac8d0",
    hillLit: "#dcc843", hillMid: "#8fb03e", hillShade: "#3e6c3a",
    leafLit: "#a4c24c", leafMid: "#4d8a3b", leafShade: "#2b5b3a", leafDeep: "#173a33",
    trunk: "#6e4a2c", trunkShade: "#3b2c3a", ground: "#e2b95c", groundShade: "#a57d48",
    wall: "#f0e2b4", wallShade: "#9fa6c8", roof: "#cc5a2c", roofShade: "#7a3a3a", wood: "#7a5232", window: "#2f5a9c",
    celShadow: "#a8b4e4", celLight: "#fff4cc", rim: "#fff6c0", line: "#1b2a55",
    sun: { x: 0.85, y: -0.25, color: "#fff2a8", glow: 0.3 },
    grade: { lift: "#101c48", gain: "#fffbea", sat: 1.12, vignette: 0.24, halation: 0.16 },
  },
  tarde: {
    skyTop: "#244c9e", skyMid: "#6f98d2", skyHorizon: "#f0d890",
    cloudLit: "#fff0c0", cloudMid: "#f0d8a8", cloudShade: "#8a92c4",
    far: "#6d7fb4", farShade: "#4c5e9a", haze: "#e6d8a8",
    hillLit: "#e2c440", hillMid: "#a0a83c", hillShade: "#4a663c",
    leafLit: "#b4c048", leafMid: "#5a8a3a", leafShade: "#2f583c", leafDeep: "#1c3834",
    ground: "#e8b456", wall: "#f4dcac", roof: "#d0582c", line: "#1c2852",
    celShadow: "#a8a8dc", celLight: "#ffefc0",
    grade: { lift: "#141c48", gain: "#fff4dc", sat: 1.14, vignette: 0.26, halation: 0.2 },
  },
  golden: {
    skyTop: "#283c90", skyMid: "#e08c48", skyHorizon: "#f8d858",
    cloudLit: "#ffd868", cloudMid: "#f0a04c", cloudShade: "#66589c", cloudRim: "#fff0a0",
    far: "#7a5c9c", farShade: "#4c4888", haze: "#f0b860",
    hillLit: "#ecc23c", hillMid: "#b88c38", hillShade: "#4a4880",
    leafLit: "#d0b040", leafMid: "#7a7a3c", leafShade: "#3e4470", leafDeep: "#252a58",
    ground: "#eeb050", wall: "#ffd48c", roof: "#d8562c", line: "#1f2452",
    celShadow: "#9a8cd0", celLight: "#ffdc8c", rim: "#fff0a0",
    sun: { x: 0.5, y: 0.47, color: "#fff4a0", glow: 0.8 },
    grade: { lift: "#20164a", gain: "#ffeccc", sat: 1.14, vignette: 0.3, halation: 0.3 },
  },
  night: {
    skyTop: "#071248", skyMid: "#1a3a8e", skyHorizon: "#3e6cb4",
    cloudLit: "#9ab8e8", cloudMid: "#4c72bc", cloudShade: "#1e3a80", cloudRim: "#d8e8ff",
    far: "#24408a", farShade: "#162c6c", haze: "#34589c",
    hillLit: "#2e6a78", hillMid: "#24506a", hillShade: "#142e56",
    leafLit: "#2c6a6c", leafMid: "#1c4a5c", leafShade: "#123048", leafDeep: "#0a1c38",
    trunk: "#2c3058", ground: "#4a5a8a", wall: "#7c8cc0", wallShade: "#46569a", roof: "#5a4880", window: "#f6d44a",
    celShadow: "#5468a8", celLight: "#cfdcf8", rim: "#f6e48a", line: "#0e1534",
    sun: { x: 0.78, y: 0.12, color: "#f8e46c", glow: 0.45 },
    grade: { lift: "#060e3a", gain: "#eef2ff", sat: 1.1, vignette: 0.36, halation: 0.28 },
  },
};
const PC: Partial<Record<LightName, Partial<Look>>> = {
  day: {
    skyTop: "#5f84aa", skyMid: "#9cb4c6", skyHorizon: "#e6decb",
    cloudLit: "#f0e8d6", cloudMid: "#cfc8b8", cloudShade: "#8a8aa2", cloudRim: "#fbf4e4",
    far: "#8494aa", farShade: "#5c6882", haze: "#d8d0c0",
    hillLit: "#bcae66", hillMid: "#8e8a52", hillShade: "#55583f",
    leafLit: "#9ea25e", leafMid: "#6a7446", leafShade: "#424e38", leafDeep: "#272e26",
    trunk: "#7a5436", trunkShade: "#3e3030", ground: "#d8ba86", groundShade: "#9e8466",
    wall: "#e8d8b4", wallShade: "#a69a88", roof: "#b8583a", roofShade: "#6e3a30", wood: "#6e4a32", window: "#3c5c8a",
    celShadow: "#a8a2b4", celLight: "#fff6e4", rim: "#ffffff", line: "#1c1612",
    grade: { lift: "#18161c", gain: "#fff8ea", sat: 0.94, vignette: 0.16, halation: 0 },
  },
  tarde: {
    skyTop: "#5c7aa4", skyMid: "#b0b4be", skyHorizon: "#f0d8b4",
    hillLit: "#c8ae5e", hillMid: "#9a8650", hillShade: "#5a5444", ground: "#dcb47e", wall: "#ecd4ac", line: "#1c1612",
    celShadow: "#aa9cae", celLight: "#fff0dc",
    grade: { lift: "#1a161c", gain: "#fff4e0", sat: 0.95, vignette: 0.18, halation: 0 },
  },
  golden: {
    skyTop: "#4c5888", skyMid: "#c4866a", skyHorizon: "#ecc690",
    cloudLit: "#f4cc98", cloudMid: "#d8987c", cloudShade: "#6c6488",
    far: "#7a6888", farShade: "#56506e", haze: "#e0b494",
    hillLit: "#ccaa5a", hillMid: "#9a7c4c", hillShade: "#4e4c60",
    leafLit: "#b4a050", leafMid: "#76703e", leafShade: "#44465a", leafDeep: "#2a2a3c",
    ground: "#e0aa78", wall: "#f0cc9c", roof: "#c05638", line: "#1e1514",
    celShadow: "#9a8aac", celLight: "#ffe4bc", rim: "#ffe0a8",
    grade: { lift: "#20161e", gain: "#ffeedc", sat: 0.98, vignette: 0.2, halation: 0 },
  },
  night: { // the blue period
    skyTop: "#0e1830", skyMid: "#22365a", skyHorizon: "#46628a",
    cloudLit: "#7a90b0", cloudMid: "#4e6488", cloudShade: "#2a3a5c",
    far: "#2e4266", farShade: "#1e2e4e", haze: "#3a5478",
    hillLit: "#3e5a72", hillMid: "#2c465e", hillShade: "#1a2c44",
    leafLit: "#3c5a6c", leafMid: "#28445a", leafShade: "#182c42", leafDeep: "#0e1c30",
    trunk: "#2e3448", ground: "#506078", wall: "#7c8ca4", wallShade: "#4c5a78", roof: "#4c4a66", window: "#e8b85a",
    celShadow: "#5c6a90", celLight: "#ccd8ec", rim: "#c8d8f0", line: "#0c1018",
    grade: { lift: "#0a0e1c", gain: "#eef2fa", sat: 0.9, vignette: 0.3, halation: 0.12 },
  },
};
const OVR: Record<StyleName, Partial<Record<LightName, Partial<Look>>>> = { anime: {}, vangogh: VG, picasso: PC };

const LOOK_CACHE = new Map<string, Look>();
export function getLook(light: LightName): Look {
  const key = CUR + light;
  let L = LOOK_CACHE.get(key);
  if (!L) {
    const o = OVR[CUR][light] ?? {};
    L = { ...LOOKS[light], ...o, grade: { ...LOOKS[light].grade, ...(o.grade ?? {}) }, sun: { ...LOOKS[light].sun, ...(o.sun ?? {}) } };
    LOOK_CACHE.set(key, L);
  }
  return L;
}

// ---------------------------------------------------------------------------------------------- characters
export type CharStyle = {
  lineMul: number;                       // line width multiplier
  shadow: "cel" | "brush" | "planes";    // how the shadow is laid
  face: "anime" | "cubist";
  blush: boolean;
  colors: Record<string, string>;       // costume overrides for LIA
};
const CHARS: Record<StyleName, CharStyle> = {
  anime: { lineMul: 1, shadow: "cel", face: "anime", blush: true, colors: {} },
  vangogh: { lineMul: 1.7, shadow: "brush", face: "anime", blush: false,
    colors: { dress: "#2c60b4", dressTrim: "#173a7a", hair: "#8a4222", hairHi: "#d08a3c", scarf: "#e8b820", clip: "#f2d040", boots: "#6a3c22" } },
  picasso: { lineMul: 2.3, shadow: "planes", face: "cubist", blush: false,
    colors: { dress: "#c0603e", dressTrim: "#6e2e24", blouse: "#ecdcc0", hair: "#2a2220", hairHi: "#5a5250", scarf: "#3c5c8a", clip: "#d8b048", skin: "#eccaa8", skinSh: "#c89a84", socks: "#d8d0bc", boots: "#3a2c24" } },
};
export const charStyle = () => CHARS[CUR];

// ---------------------------------------------------------------------------------------------- post
export type StylePost = { grain: number; weave: number; texture: "" | "linen" | "paper"; textureA: number };
const POSTS: Record<StyleName, StylePost> = {
  anime: { grain: 0.07, weave: 1, texture: "", textureA: 0 },
  vangogh: { grain: 0.035, weave: 0.6, texture: "linen", textureA: 0.16 },
  picasso: { grain: 0.03, weave: 0.4, texture: "paper", textureA: 0.22 },
};
export const stylePost = () => POSTS[CUR];

const listeners: ((s: StyleName) => void)[] = [];
export const onStyle = (fn: (s: StyleName) => void) => listeners.push(fn);
export function setStyle(s: StyleName) {
  if (s === CUR) return;
  CUR = s;
  listeners.forEach((fn) => fn(s));
}

// ---------------------------------------------------------------------------------------------- layer stylizers
type Px = { W: number; H: number; d: Uint8ClampedArray };
function pixels(c: HTMLCanvasElement): Px {
  const x = c.getContext("2d")!;
  return { W: c.width, H: c.height, d: x.getImageData(0, 0, c.width, c.height).data };
}
const at = (p: Px, x: number, y: number) => {
  const i = (Math.min(p.H - 1, Math.max(0, y | 0)) * p.W + Math.min(p.W - 1, Math.max(0, x | 0))) * 4;
  return [p.d[i], p.d[i + 1], p.d[i + 2], p.d[i + 3]];
};

/** a scalar grid (luma or alpha) at `step` device px, box-blurred, with central-difference gradients */
function field(p: Px, step: number, blurR: number) {
  const gw = Math.ceil(p.W / step), gh = Math.ceil(p.H / step);
  const L = new Float32Array(gw * gh), A = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const [r, g, b, a] = at(p, i * step + step / 2, j * step + step / 2);
    L[j * gw + i] = (0.3 * r + 0.59 * g + 0.11 * b) / 255 * (a / 255) + (1 - a / 255) * 0.5;
    A[j * gw + i] = a / 255;
  }
  const box = (src: Float32Array) => {
    const t = new Float32Array(src.length), o = new Float32Array(src.length);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      let s = 0, n = 0;
      for (let k = -blurR; k <= blurR; k++) { const ii = i + k; if (ii >= 0 && ii < gw) { s += src[j * gw + ii]; n++; } }
      t[j * gw + i] = s / n;
    }
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      let s = 0, n = 0;
      for (let k = -blurR; k <= blurR; k++) { const jj = j + k; if (jj >= 0 && jj < gh) { s += t[jj * gw + i]; n++; } }
      o[j * gw + i] = s / n;
    }
    return o;
  };
  const Ls = box(L);
  const g = (x: number, y: number) => {
    const i = clamp(Math.round(x / step), 1, gw - 2), j = clamp(Math.round(y / step), 1, gh - 2);
    const gx = Ls[j * gw + i + 1] - Ls[j * gw + i - 1], gy = Ls[(j + 1) * gw + i] - Ls[(j - 1) * gw + i];
    return [gx, gy, Ls[j * gw + i], A[j * gw + i]];
  };
  return { g, gw, gh, L: Ls, A, step };
}

/** VAN GOGH: thick short strokes that follow the contours (perpendicular to the luma gradient), sky vortices,
 *  concentric halos round bright lights, dark ultramarine contour strokes. variant = boil frame (0..2). */
function vangogh(src: HTMLCanvasElement, seed: number, k: number, sky: boolean, variant: number) {
  const p = pixels(src);
  const F = field(p, Math.max(3, Math.round(6 * k)), 2);
  const out = canvas(p.W, p.H);
  const o = out.getContext("2d")!;
  o.filter = `blur(${(2 * k).toFixed(1)}px)`; o.drawImage(src, 0, 0); o.filter = "none";
  const r = rng(seed * 31 + variant * 977);   // strokes: change with the boil variant
  const rs = rng(seed * 31 + 5);              // structure (vortices, stars): fixed, so they never jump
  // sky vortices (spirals) and bright lights (halos)
  const vort: { x: number; y: number; R: number; dir: number }[] = [];
  const lights: { x: number; y: number; v: number }[] = [];
  if (sky) {
    const n = 2 + Math.round((p.W * p.H) / (900 * 900 * k * k));
    for (let i = 0; i < n; i++) vort.push({ x: rs() * p.W, y: rs() * p.H * 0.6, R: (180 + rs() * 220) * k, dir: rs() < 0.5 ? 1 : -1 });
    // brightest local maxima on the field grid
    const { gw, gh, L, A, step } = F;
    const cand: { x: number; y: number; v: number }[] = [];
    for (let j = 2; j < gh - 2; j++) for (let i = 2; i < gw - 2; i++) {
      const v = L[j * gw + i];
      if (v < 0.72 || A[j * gw + i] < 0.9) continue;
      let max = true;
      for (let dj = -2; dj <= 2 && max; dj++) for (let di = -2; di <= 2; di++) if (L[(j + dj) * gw + i + di] > v) { max = false; break; }
      if (max) cand.push({ x: i * step, y: j * step, v });
    }
    cand.sort((a, b) => b.v - a.v);
    for (const c of cand) if (lights.length < 14 && lights.every((l) => Math.hypot(l.x - c.x, l.y - c.y) > 70 * k)) lights.push(c);
  }
  const ang = (x: number, y: number) => {
    const [gx, gy, , ] = F.g(x, y);
    const mag = Math.hypot(gx, gy);
    let a = mag > 0.004 ? Math.atan2(gy, gx) + Math.PI / 2 : (sky ? 0.35 * Math.sin(y * 0.006 / k + x * 0.002 / k) : -0.15 + 0.25 * Math.sin(x * 0.01 / k));
    for (const v of vort) {
      const dx = x - v.x, dy = y - v.y, d = Math.hypot(dx, dy);
      if (d < v.R) {
        const w = Math.pow(1 - d / v.R, 0.6);
        const t = Math.atan2(dy, dx) + v.dir * Math.PI / 2;
        // blend angles on the unit circle
        a = Math.atan2(lerp(Math.sin(a), Math.sin(t), w), lerp(Math.cos(a), Math.cos(t), w));
      }
    }
    return a;
  };
  // ---- layered painting after Hertzmann, "Painterly Rendering with Curved Brush Strokes of Multiple Sizes"
  // (SIGGRAPH 98): paint with a big brush first, then with smaller brushes ONLY where the canvas still differs
  // from a reference blurred to that brush size. Strokes are long curved splines that follow the contours
  // (normal to the colour gradient) and end where the reference colour departs from the stroke colour.
  // Result: broad, bold strokes in flat areas (sky, fields) and fine strokes only on edges and details.
  o.lineCap = "round"; o.lineJoin = "round";
  const radii = (sky ? [15, 8, 4.5] : [12, 6.5, 3.5]).map((v) => v * k);
  const T = 22; // approximation threshold: mean |RGB| difference (0..255) a grid cell may keep before it is repainted
  const dist = (a: number[], c: number[]) => (Math.abs(a[0] - c[0]) + Math.abs(a[1] - c[1]) + Math.abs(a[2] - c[2])) / 3;
  for (let li = 0; li < radii.length; li++) {
    const R = radii[li];
    const refC = canvas(p.W, p.H), rx = refC.getContext("2d")!;
    rx.filter = `blur(${(R * 0.6).toFixed(1)}px)`; rx.drawImage(src, 0, 0); rx.filter = "none";
    const ref = pixels(refC), cur = pixels(out);
    const g = Math.max(2, Math.round(R));
    const starts: [number, number][] = [];
    for (let y = 0; y < p.H; y += g) for (let x = 0; x < p.W; x += g) {
      if (li === 0) { // first layer covers everything (on a jittered grid)
        const x1 = x + r() * g, y1 = y + r() * g;
        if (at(ref, x1, y1)[3] >= 128) starts.push([x1, y1]);
        continue;
      }
      let err = 0, n = 0, mx = -1, bx = x, by = y;
      for (let yy = y; yy < Math.min(p.H, y + g); yy += 2) for (let xx = x; xx < Math.min(p.W, x + g); xx += 2) {
        const i = (yy * p.W + xx) * 4;
        if (ref.d[i + 3] < 128) continue;
        const e = (Math.abs(ref.d[i] - cur.d[i]) + Math.abs(ref.d[i + 1] - cur.d[i + 1]) + Math.abs(ref.d[i + 2] - cur.d[i + 2])) / 3;
        err += e; n++;
        if (e > mx) { mx = e; bx = xx; by = yy; }
      }
      if (n && err / n > T) starts.push([bx, by]); // start the stroke where the error is largest
    }
    for (let i = starts.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = starts[i]; starts[i] = starts[j]; starts[j] = t; }
    const maxLen = sky ? 14 : 9, minLen = 2;
    for (const [x0, y0] of starts) {
      const c = at(ref, x0, y0);
      const jit = 1 + (r() - 0.5) * 0.14;
      let col = [c[0] * jit, c[1] * jit, c[2] * jit];
      if (sky && li < 2 && r() < 0.1) col = [lerp(col[0], 255, 0.35), lerp(col[1], 250, 0.35), lerp(col[2], 220, 0.2)]; // pale streaks
      const pts: [number, number][] = [[x0, y0]];
      let x = x0, y = y0, dx = 0, dy = 0;
      for (let s = 1; s <= maxLen; s++) {
        if (s > minLen) {
          const rc = at(ref, x, y);
          if (rc[3] < 128 || dist(rc, col) > dist(at(cur, x, y), col) + 6) break; // colour changed: end the stroke
        }
        const a = ang(x, y);
        let nx = Math.cos(a), ny = Math.sin(a);
        if (dx * nx + dy * ny < 0) { nx = -nx; ny = -ny; }             // keep the stroke's heading
        if (s > 1) { nx = 0.65 * nx + 0.35 * dx; ny = 0.65 * ny + 0.35 * dy; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; } // curvature filter
        x += nx * R; y += ny * R; dx = nx; dy = ny;
        pts.push([x, y]);
      }
      if (pts.length < 2) { const a = ang(x0, y0); pts.push([x0 + Math.cos(a) * R, y0 + Math.sin(a) * R]); }
      o.strokeStyle = `rgb(${clamp(col[0], 0, 255) | 0},${clamp(col[1], 0, 255) | 0},${clamp(col[2], 0, 255) | 0})`;
      o.lineWidth = R * (1.5 + r() * 0.4);
      o.beginPath(); o.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) o.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
      o.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
      o.stroke();
      if (r() < 0.25) { // impasto ridge highlight
        o.strokeStyle = `rgba(255,252,236,${(0.16 + r() * 0.14).toFixed(2)})`; o.lineWidth = R * 0.45;
        o.stroke();
      }
    }
  }
  // ---- final pass: Van Gogh's signature short, separate dashes on top of the layered paint, following the
  // same flow (contours + vortices), with a wider brightness jitter so neighbouring dashes vibrate
  const sp = (sky ? 9.5 : 9) * k;
  for (let y = 0; y < p.H; y += sp) for (let x0 = 0; x0 < p.W; x0 += sp) {
    if (r() < 0.3) continue;
    const x = x0 + (r() - 0.5) * sp, yy = y + (r() - 0.5) * sp;
    const c = at(p, x, yy);
    if (c[3] < 128) continue;
    const [gx, gy] = F.g(x, yy);
    const edge = clamp(Math.hypot(gx, gy) * 18);
    if (edge > 0.6) continue; // edges are already detailed by the small brush
    const len = (sky ? 22 : 15) * k * (0.75 + r() * 0.5);
    const j = 1 + (r() - 0.5) * 0.26;
    let col = [c[0] * j, c[1] * j, c[2] * j];
    if (sky && r() < 0.14) col = [lerp(col[0], 255, 0.4), lerp(col[1], 250, 0.4), lerp(col[2], 225, 0.25)];
    o.strokeStyle = `rgb(${clamp(col[0], 0, 255) | 0},${clamp(col[1], 0, 255) | 0},${clamp(col[2], 0, 255) | 0})`;
    o.lineWidth = (sky ? 5.5 : 5) * k * (0.8 + r() * 0.4);
    const a0 = ang(x, yy);
    let px = x - Math.cos(a0) * len / 2, py = yy - Math.sin(a0) * len / 2;
    o.beginPath(); o.moveTo(px, py);
    for (let q = 0; q < 3; q++) { const a1 = ang(px, py); px += Math.cos(a1) * len / 3; py += Math.sin(a1) * len / 3; o.lineTo(px, py); }
    o.stroke();
  }
  // halos: concentric broken rings of chrome yellow / white round each light
  for (const l of lights) {
    const big = l.v > 0.85;
    const n = big ? 5 : 3, r0 = (big ? 34 : 14) * k;
    for (let i = 0; i < n; i++) {
      const rad = r0 * (1 + i * 0.65);
      o.lineWidth = (big ? 7 : 4) * k;
      for (let a = r() * 6.28; a < r() * 6.28 + 6.28; a += 0.5 + r() * 0.3) {
        o.strokeStyle = i % 2 ? `rgba(246,214,74,${(0.8 - i * 0.1).toFixed(2)})` : `rgba(255,250,220,${(0.85 - i * 0.12).toFixed(2)})`;
        o.beginPath(); o.arc(l.x, l.y, rad, a, a + 0.35 + r() * 0.2); o.stroke();
      }
    }
  }
  if (sky) {
    // signature whorls: interleaved spiral bands of pale strokes round the two biggest vortices
    for (const v of vort.slice(0, 2)) {
      for (let band = 0; band < 3; band++) {
        for (let s = 0; s < 70; s++) {
          const th = s * 0.16 + band * 2.1, rad = v.R * 0.12 + s * v.R * 0.011;
          const x = v.x + Math.cos(th * v.dir) * rad, y = v.y + Math.sin(th * v.dir) * rad * 0.8;
          const c = at(p, x, y); if (c[3] < 128) continue;
          const a = th * v.dir + v.dir * Math.PI / 2;
          const f = band === 0 ? 0.55 : 0.3;
          o.strokeStyle = `rgb(${lerp(c[0], 250, f) | 0},${lerp(c[1], 246, f) | 0},${lerp(c[2], 214, f * 0.7) | 0})`;
          o.lineWidth = 7 * k;
          o.beginPath(); o.moveTo(x - Math.cos(a) * 14 * k, y - Math.sin(a) * 11 * k); o.lineTo(x + Math.cos(a) * 14 * k, y + Math.sin(a) * 11 * k); o.stroke();
        }
      }
    }
    // a dark sky gets big starry whorls: yellow cores with concentric rings
    if (F.L.reduce((s, v) => s + v, 0) / F.L.length < 0.32) {
      for (let i = 0; i < 11; i++) {
        const x = rs() * p.W, y = rs() * p.H * 0.62, R0 = (10 + rs() * 12) * k;
        if (at(p, x, y)[3] < 200) continue;
        const gl = o.createRadialGradient(x, y, 0, x, y, R0 * 3.2);
        gl.addColorStop(0, "rgba(255,248,190,0.95)"); gl.addColorStop(0.35, "rgba(246,214,74,0.8)"); gl.addColorStop(1, "rgba(246,214,74,0)");
        o.fillStyle = gl; o.beginPath(); o.arc(x, y, R0 * 3.2, 0, 6.29); o.fill();
        for (let j = 1; j <= 3; j++) {
          o.lineWidth = 4.5 * k;
          for (let a = r() * 6.28, e = a + 6.28; a < e; a += 0.55 + r() * 0.3) {
            o.strokeStyle = j % 2 ? "rgba(250,236,150,0.75)" : "rgba(170,200,240,0.7)";
            o.beginPath(); o.arc(x, y, R0 * (1.4 + j * 0.85), a, a + 0.38); o.stroke();
          }
        }
      }
    }
  }
  // dark ultramarine contour strokes where shapes end (alpha edges and strong luma steps)
  o.strokeStyle = "rgba(20,30,78,0.72)";
  const cs = 5 * k;
  for (let y = 0; y < p.H; y += cs) for (let x = 0; x < p.W; x += cs) {
    const [gx, gy, , a] = F.g(x, y);
    const aR = F.g(x + cs, y)[3], aD = F.g(x, y + cs)[3];
    const alphaEdge = Math.abs(aR - a) + Math.abs(aD - a) > 0.4;
    const lumEdge = Math.hypot(gx, gy) > (sky ? 0.09 : 0.05);
    if (!(alphaEdge || lumEdge) || r() < 0.35) continue;
    const t = alphaEdge ? Math.atan2(aD - a, aR - a) + Math.PI / 2 : Math.atan2(gy, gx) + Math.PI / 2;
    const L2 = 9 * k * (0.7 + r() * 0.6);
    o.lineWidth = 2.6 * k;
    o.beginPath(); o.moveTo(x - Math.cos(t) * L2, y - Math.sin(t) * L2); o.lineTo(x + Math.cos(t) * L2, y + Math.sin(t) * L2); o.stroke();
  }
  // keep the layer's transparency: strokes may spill a little past the edge (painterly), not into empty sky
  const mask = canvas(p.W, p.H), m = mask.getContext("2d")!;
  m.filter = `blur(${(3 * k).toFixed(1)}px)`; m.drawImage(src, 0, 0);
  o.globalCompositeOperation = "destination-in"; o.drawImage(mask, 0, 0); o.globalCompositeOperation = "source-over";
  return out;
}

const CUBIST = ["#c8a25a", "#a8743e", "#6b4a32", "#8c8a80", "#3f5f8a", "#24365a", "#d98f7a", "#7d8c5a", "#e8dcc0", "#b5583a", "#8fb0c8", "#4e5a3a", "#d8c08a", "#5a6a7a"];
const hexRgb = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const CUB = CUBIST.map(hexRgb);

/** PICASSO: recursive splits by straight lines -> convex facets that follow the content (finer where colour
 *  changes, broad planes where it is flat), each a flat colour pulled toward a cubist palette with a tonal split,
 *  dark contours between planes. */
function picasso(src: HTMLCanvasElement, seed: number, k: number, sky: boolean) {
  const p = pixels(src);
  const r = rng(seed * 17 + 5);
  const out = canvas(p.W, p.H);
  const o = out.getContext("2d")!;
  type Poly = [number, number][];
  const area = (q: Poly) => { let s = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
  const cent = (q: Poly) => { let x = 0, y = 0; for (const v of q) { x += v[0]; y += v[1]; } return [x / q.length, y / q.length]; };
  const samplePts = (q: Poly, n: number) => {
    const pts: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const t = 1 + Math.floor(r() * (q.length - 2));
      let a = r(), b = r(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
      pts.push([q[0][0] + a * (q[t][0] - q[0][0]) + b * (q[t + 1][0] - q[0][0]), q[0][1] + a * (q[t][1] - q[0][1]) + b * (q[t + 1][1] - q[0][1])]);
    }
    return pts;
  };
  const clip = (q: Poly, nx: number, ny: number, c: number, keep: number): Poly => {
    const res: Poly = [];
    for (let i = 0; i < q.length; i++) {
      const a = q[i], b = q[(i + 1) % q.length];
      const da = (a[0] * nx + a[1] * ny - c) * keep, db = (b[0] * nx + b[1] * ny - c) * keep;
      if (da >= 0) res.push(a);
      if (da * db < 0) { const t = da / (da - db); res.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    return res;
  };
  const Amin = (46 * k) ** 2, Amax = ((sky ? 330 : 230) * k) ** 2;
  const leaves: { q: Poly; c: number[] }[] = [];
  const stack: Poly[] = [[[0, 0], [p.W, 0], [p.W, p.H], [0, p.H]]];
  const colDist = (a: number[], b: number[]) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2) / 441;
  const meanOf = (cs: number[][]) => [0, 1, 2].map((i) => cs.reduce((s, c) => s + c[i], 0) / Math.max(1, cs.length));
  let guard = 0;
  while (stack.length && guard++ < 40000) {
    const q = stack.pop()!;
    const A = area(q);
    if (A < 4) continue;
    const pos = samplePts(q, 28);
    const pts = pos.map(([x, y]) => at(p, x, y));
    const op = pts.filter((c) => c[3] > 128);
    const alpha = op.length / pts.length;
    if (alpha === 0 && A < Amax * 4) continue;
    let v = 0;
    if (op.length > 1) {
      const m = meanOf(op);
      v = op.reduce((s, c) => s + (c[0] - m[0]) ** 2 + (c[1] - m[1]) ** 2 + (c[2] - m[2]) ** 2, 0) / op.length / (255 * 255 * 3);
    }
    const mixed = alpha > 0.1 && alpha < 0.9;
    if (A > Amax || ((v > 0.014 || mixed) && A > Amin)) {
      // content-aware cut: try several lines through (near) the centre, keep the one that best separates colours
      // (alpha counts as a colour: shapes against the sky) while keeping both halves a decent size
      const [cx, cy] = cent(q);
      let best = { score: -1, nx: 1, ny: 0, c: cx };
      for (let tr = 0; tr < 9; tr++) {
        const t = tr < 5 ? Math.PI / 2 + (r() - 0.5) * 1.2 : r() * Math.PI;
        const nx = Math.cos(t), ny = Math.sin(t);
        const c = cx * nx + cy * ny + (r() - 0.5) * Math.sqrt(A) * 0.3;
        const ga: number[][] = [], gb: number[][] = [];
        pos.forEach(([x, y], i) => { const cc = pts[i]; const e = [cc[0], cc[1], cc[2], cc[3] * 1.5]; (x * nx + y * ny < c ? ga : gb).push(e); });
        if (ga.length < 5 || gb.length < 5) continue;
        const ma = [0, 1, 2, 3].map((i) => ga.reduce((s, e) => s + e[i], 0) / ga.length), mb = [0, 1, 2, 3].map((i) => gb.reduce((s, e) => s + e[i], 0) / gb.length);
        const score = (colDist(ma, mb) + Math.abs(ma[3] - mb[3]) / 380) * Math.min(ga.length, gb.length) / pos.length;
        if (score > best.score) best = { score, nx, ny, c };
      }
      if (best.score < 0) { const t = r() * Math.PI; best = { score: 0, nx: Math.cos(t), ny: Math.sin(t), c: cx * Math.cos(t) + cy * Math.sin(t) }; }
      const a1 = clip(q, best.nx, best.ny, best.c, 1), a2 = clip(q, best.nx, best.ny, best.c, -1);
      if (a1.length >= 3) stack.push(a1);
      if (a2.length >= 3) stack.push(a2);
      continue;
    }
    if (alpha < 0.5) continue;
    leaves.push({ q, c: meanOf(op) });
  }
  // the scene underneath keeps details (windows, doors, faces of houses) readable
  o.drawImage(src, 0, 0);
  o.lineJoin = "round";
  for (const L of leaves) {
    // pull toward the nearest palette colour, keep the scene readable
    let best = CUB[0], bd = 1e9;
    for (const c of CUB) { const d = (c[0] - L.c[0]) ** 2 + (c[1] - L.c[1]) ** 2 * 1.2 + (c[2] - L.c[2]) ** 2; if (d < bd) { bd = d; best = c; } }
    const col = [0, 1, 2].map((i) => lerp(L.c[i], best[i], 0.45));
    const [cx, cy] = cent(L.q);
    const t = r() * Math.PI * 2, R = Math.sqrt(area(L.q));
    const g = o.createLinearGradient(cx - Math.cos(t) * R / 2, cy - Math.sin(t) * R / 2, cx + Math.cos(t) * R / 2, cy + Math.sin(t) * R / 2);
    const hi = (f: number) => `rgb(${clamp(col[0] * f, 0, 255) | 0},${clamp(col[1] * f, 0, 255) | 0},${clamp(col[2] * f, 0, 255) | 0})`;
    if (r() < 0.55) { g.addColorStop(0, hi(1.14)); g.addColorStop(0.5, hi(1.0)); g.addColorStop(1, hi(0.84)); }
    else { g.addColorStop(0, hi(1.06)); g.addColorStop(0.499, hi(1.06)); g.addColorStop(0.501, hi(0.86)); g.addColorStop(1, hi(0.86)); } // hard tonal split
    o.fillStyle = g; o.globalAlpha = 0.8;
    o.beginPath(); L.q.forEach((v, i) => (i ? o.lineTo(v[0], v[1]) : o.moveTo(v[0], v[1]))); o.closePath(); o.fill();
    o.globalAlpha = 1;
    o.strokeStyle = "rgba(30,22,18,0.85)"; o.lineWidth = (r() < 0.25 ? 3.6 : 2.0) * k; o.stroke();
  }
  return out;
}

/** called by scenes.ts on every freshly painted static layer */
export function stylizeLayer(c: HTMLCanvasElement, sceneId: string, layerId: string, k: number, variant: number) {
  const seed = [...(sceneId + layerId)].reduce((s, ch) => s * 31 + ch.charCodeAt(0), 7) & 0xffff;
  if (CUR === "vangogh") return vangogh(c, seed, k, layerId === "sky", variant);
  if (CUR === "picasso") return picasso(c, seed, k, layerId === "sky");
  return c;
}
/** layers that "boil" (repainted variants cycled every few frames, like hand-painted animation) */
export const boils = (layerId: string) => CUR === "vangogh" && layerId === "sky";

// ---------------------------------------------------------------------------------------------- textures
let TEX: Record<string, HTMLCanvasElement> = {};
export function texture(kind: "linen" | "paper") {
  if (TEX[kind]) return TEX[kind];
  const c = canvas(256, 256), x = c.getContext("2d")!;
  const im = x.createImageData(256, 256), r = rng(kind === "linen" ? 61 : 67);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    let v = 128;
    if (kind === "linen") v += 26 * Math.sin(i * 1.9) * Math.sin(j * 0.31 + r() * 0.3) + 22 * Math.sin(j * 1.9) * Math.sin(i * 0.29) + (r() - 0.5) * 30;
    else v += (r() - 0.5) * 40 + 18 * Math.sin(i * 0.05 + j * 0.03);
    const n = (j * 256 + i) * 4;
    im.data[n] = im.data[n + 1] = im.data[n + 2] = clamp(v, 0, 255); im.data[n + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  TEX[kind] = c;
  return c;
}

/** tile of short brush strokes used to texture character fills in the van gogh style */
let BRUSH: HTMLCanvasElement | null = null;
export function brushTile() {
  if (BRUSH) return BRUSH;
  BRUSH = canvas(160, 160);
  const x = BRUSH.getContext("2d")!, r = rng(73);
  x.lineCap = "round";
  for (let i = 0; i < 260; i++) {
    const cx = r() * 160, cy = r() * 160, a = -0.6 + (r() - 0.5) * 0.9, L = 8 + r() * 10;
    x.strokeStyle = r() < 0.5 ? `rgba(255,255,240,${(0.25 + r() * 0.3).toFixed(2)})` : `rgba(20,30,80,${(0.18 + r() * 0.2).toFixed(2)})`;
    x.lineWidth = 2 + r() * 2.5;
    x.beginPath(); x.moveTo(cx - Math.cos(a) * L / 2, cy - Math.sin(a) * L / 2); x.quadraticCurveTo(cx, cy + 2, cx + Math.cos(a) * L / 2, cy + Math.sin(a) * L / 2); x.stroke();
  }
  return BRUSH;
}
