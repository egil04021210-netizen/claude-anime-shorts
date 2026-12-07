// The shot plan of "El frasco del viento". One shot per script line (timing.json, made by tools/timing.py from the
// voice's word times). Everything that must land on a word uses W("word") so it re-times itself with the real voice.
// Per shot: scene, light, camera keys (local frames), wind curve, depth-of-field blur per layer, the cast drawn in the
// scene's "cast" slot, screen-space overlays, impact kicks, crossfade in.
import timing from "./timing.json";
import { Key } from "./camera";
import { LightName, LOOKS } from "./look";
import { getLook, StyleName } from "./style";

/** the look of this story: "anime" | "vangogh" | "picasso" (can be overridden at render time with --props) */
export const STYLE: StyleName = "anime";
import { Env } from "./scenes";
import { drawLia, Pose, jar } from "./cel";
import * as FX from "./fx";
import { clamp, smooth, lerp, rng, easeOut } from "./rand";

export const FPS = 30;
export const TOTAL: number = timing.total;
export const SHOT_RANGES: { a: number; b: number }[] = timing.shots.map((s) => ({ a: s.a, b: s.b }));

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
/** global frame of the n-th occurrence of a word (accents and punctuation ignored) */
export function W(word: string, n = 0) {
  const hits = timing.words.filter((w) => norm(w.w) === norm(word));
  if (!hits.length) throw new Error(`word not in timing.json: ${word}`);
  return hits[Math.min(n, hits.length - 1)].f;
}

export type CastFn = (ctx: CanvasRenderingContext2D, e: Env, lf: number, zp: number) => void;
export type Shot = {
  scene: string; light: LightName;
  keys: Key[];
  wind?: (lf: number) => number; windDir?: number;
  blur?: Record<string, number>;        // layer id -> blur px (design px at 1080x1920): depth of field
  cast?: CastFn;
  over?: (ctx: CanvasRenderingContext2D, e: Env, lf: number) => void; // screen space, after the scene (centre = 0,0)
  kicks?: number[];                     // local frames of impact shakes
  xfade?: number;                       // crossfade in from the previous shot (frames)
  flash?: number;                       // local frame of a soft white flash
  fadeOut?: number;                     // fade to dark over the last n frames
  hide?: string[];                      // scene item ids not drawn in this shot (e.g. tall foreground grass in a close-up)
  post?: { halation?: number; vignette?: number; grain?: number };
};

/** where to put the camera so world point (wx, wy) on plane p shows at screen offset (sx, sy) with plane zoom zp */
export function aim(p: number, wx: number, wy: number, zp: number, sx = 0, sy = 0): { x: number; y: number; z: number } {
  return { x: (wx - sx / zp) / p, y: (wy - sy / zp) / p, z: Math.pow(zp, 1 / p) };
}

/** blinks: closed for 4 frames every 2-4 s, deterministic */
function blinkAt(t: number, seed = 1) {
  const r = rng(seed);
  let at = 0.6;
  while (at < 200) {
    const d = t - at;
    if (d >= 0 && d < 4 / FPS) return d < 2 / FPS ? 1 : 0.6;
    at += 2 + r() * 2.2;
  }
  return 0;
}

/** place Lía: feet at world (x, y) on the slot plane, scale s (1000 units tall * s = world height) */
function lia(ctx: CanvasRenderingContext2D, e: Env, x: number, y: number, s: number, zp: number, pose: Pose, flip = false, ld?: number, look?: LightName) {
  if (look) e = { ...e, L: { ...getLook(look), line: e.L.line } };
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -s : s, s);
  const light = ld ?? (e.L.sun.x >= 0.5 ? 1 : -1);
  drawLia(ctx, e.L, { blink: blinkAt(e.t), t: e.t, wind: e.wind, windDir: (flip ? -1 : 1) * e.windDir, ...pose }, flip ? -light : light, s * zp);
  ctx.restore();
}

const S = timing.shots;
const A = (i: number) => S[i].a;
const len = (i: number) => S[i].b - S[i].a;
const ramp = (lf: number, a: number, b: number) => smooth((lf - a) / Math.max(1, b - a));

// ------------------------------------------------------------------------------------------------ the shots
export const SHOTS: Shot[] = [
  // 0 "En el pueblo de Valle Quieto, hacía cien años que no soplaba el viento."  hook: tilt from the sky to the valley
  {
    scene: "colina", light: "day",
    keys: [{ f: 0, x: -40, y: -1250, z: 1.0 }, { f: Math.round(len(0) * 0.78), x: 0, y: 40, z: 1.08 }],
  },
  // 1 "Los molinos estaban dormidos, y la ropa colgaba sin moverse ni un poquito."  pan across the still village
  {
    scene: "pueblo", light: "day",
    keys: [{ f: 0, x: -330, y: 20, z: 1.12 }, { f: len(1), x: 300, y: 60, z: 1.16, ease: "linear" }],
  },
  // 2 "Pero Lía, que tenía nueve años y muchísimas preguntas, no se conformaba."  close-up, she frowns, decides
  {
    scene: "pueblo", light: "day",
    keys: [{ f: 0, ...aim(0.8, -150, 410, 2.5, 0, 140) }, { f: len(2), ...aim(0.8, -150, 400, 3.0, 0, 120) }],
    blur: { sky: 6, treeHill: 9, back: 7, front: 4 },
    cast: (c, e, lf, zp) => {
      const g = A(2) + lf;
      const det = g >= W("conformaba") - 8;
      const ask = g >= W("preguntas") - 10 && g < W("conformaba") - 8;
      lia(c, e, -150, 930, 0.62, zp, {
        expr: det ? "determined" : ask ? "neutral" : "neutral",
        lookX: ask ? 0.6 : det ? 0 : -0.2, lookY: ask ? -0.6 : 0, headTilt: ask ? 0.08 : 0, turn: ask ? 0.25 : 0.05,
        armL: [0.15, 0.1], armR: det ? [0.35, -2.4] : [0.15, 0.1], // fist up when she decides
      });
    },
  },
  // 3 "Una mañana tomó un frasco de vidrio vacío, y salió decidida a traer el viento de vuelta."
  {
    scene: "pueblo", light: "day",
    keys: [{ f: 0, ...aim(0.8, -140, 640, 1.55, 0, 40) },
      { f: Math.round(len(3) * 0.45), ...aim(0.8, -120, 640, 1.6, 0, 40) },
      { f: len(3), ...aim(0.8, 260, 660, 1.45, 0, 40) }],
    blur: { sky: 3, treeHill: 4, back: 3 },
    cast: (c, e, lf, zp) => {
      const g = A(3) + lf;
      const walkStart = W("salio") - A(3);
      const walking = lf >= walkStart;
      const u = clamp((lf - walkStart) / (len(3) - walkStart));
      const x = lerp(-140, 470, u);
      const up = g >= W("frasco") - 6 && !walking;
      lia(c, e, x, 900, 0.62, zp, {
        expr: walking ? "determined" : up ? "wonder" : "neutral",
        jar: "closed", jarHand: walking ? "R" : "both",
        armL: walking ? [0.2, 0.2] : up ? [0.45, -2.2] : [0.3, -1.9], armR: walking ? [0.35, -1.0] : up ? [0.45, -2.2] : [0.3, -1.9],
        lookY: up ? -0.5 : 0, headUp: up ? 0.4 : 0,
        walk: walking ? (lf - walkStart) / 16 : undefined, turn: walking ? 0.55 : 0,
      });
    },
  },
  // 4 "Cruzó la hierba quieta, pasó junto al árbol más viejo, y subió hasta que el sol empezó a caer."
  {
    scene: "camino", light: "tarde",
    keys: [{ f: 0, x: -520, y: 60, z: 1.18 }, { f: len(4), x: 260, y: -20, z: 1.12, ease: "linear" }],
    cast: (c, e, lf, zp) => {
      const u = lf / len(4);
      const x = lerp(-640, 330, u), y = lerp(760, 700, u);
      lia(c, e, x, y, 0.36, zp, { jar: "closed", jarHand: "R", armR: [0.35, -1.0], walk: lf / 16, turn: 0.6, expr: "determined" });
    },
  },
  // 5 "En la cima no había nada. Solo silencio."  tiny figure, huge sunset sky
  {
    scene: "cima", light: "golden", xfade: 18,
    keys: [{ f: 0, x: 0, y: -60, z: 1.0 }, { f: len(5), x: 0, y: -40, z: 1.04 }],
    cast: (c, e, lf, zp) => {
      const g = A(5) + lf;
      lia(c, e, 0, 612, 0.26, zp, { jar: "closed", jarHand: "R", armR: [0.2, -0.6], turn: g >= W("silencio") - 6 ? -0.35 : 0.35, expr: "sad" }, false, -1);
    },
  },
  // 6 "Cansada, se sentó y destapó el frasco para beber su último sorbo de agua."
  {
    scene: "cima", light: "golden",
    keys: [{ f: 0, ...aim(0.8, 0, 470, 2.6, 0, 120) }, { f: len(6), ...aim(0.8, 0, 470, 2.85, 0, 120) }],
    blur: { sky: 4, valley: 6, top: 2 }, hide: ["grassFG"],
    cast: (c, e, lf, zp) => {
      const g = A(6) + lf;
      const open = g >= W("destapo") + 4;
      const lifting = g >= W("beber") - 4;
      lia(c, e, 0, 620, 0.62, zp, {
        sit: true, expr: open ? (lifting ? "closed" : "neutral") : "tired",
        jar: open ? "open" : "closed", armL: [0.35, -2.0], armR: lifting ? [0.5, -2.5] : [0.35, -2.0],
        headUp: lifting ? 0.25 : -0.15, lookY: open ? 0.4 : 0.2,
      }, false, -1);
    },
  },
  // 7 "Y entonces, el aire entró en el frasco con un suspiro… y la hierba se movió."  the wind wakes up
  {
    scene: "cima", light: "golden",
    keys: [{ f: 0, ...aim(0.8, 0, 470, 2.85, 0, 120) },
      { f: W("aire") - A(7), ...aim(0.8, 0, 470, 3.0, 0, 110) },
      { f: W("movio") - A(7) - 3, ...aim(0.8, 0, 460, 3.3, 0, 100) },          // slow push-in through the sigh
      { f: W("movio") - A(7) + 26, ...aim(0.8, 0, 520, 1.7, 0, 60), ease: "out" }], // the wind blows the camera back
    blur: { sky: 4, valley: 6, top: 2 }, hide: ["grassFG"],
    wind: (lf) => { const w0 = W("aire") - A(7), w1 = W("movio") - A(7); return lf < w0 ? 0 : lf < w1 ? 0.25 * ramp(lf, w0, w1) : 0.25 + 0.75 * ramp(lf, w1 - 2, w1 + 14); },
    windDir: 1,
    kicks: [W("movio") - A(7)],
    flash: W("movio") - A(7),
    cast: (c, e, lf, zp) => {
      const g = A(7) + lf;
      const breath = g >= W("aire") - 4, big = g >= W("movio") - 4;
      lia(c, e, 0, 620, 0.62, zp, {
        sit: true, expr: big ? "wonder" : breath ? "surprised" : "neutral",
        jar: "open", jarGlow: big ? 1 : breath ? 0.35 * ramp(g, W("aire"), W("suspiro")) + 0.2 : 0,
        armL: [0.35, -2.0], armR: [0.35, -2.0], lookY: big ? -0.6 : breath ? 0.5 : 0.3, headUp: big ? 0.45 : 0,
      }, false, -1);
    },
    over: (c, e, lf) => {
      FX.windLines(c, e.t, clamp(e.wind * 1.2), [-700, -700, 700, 700], 1, 13);
      FX.leaves(c, e.L, e.t, e.wind, [-700, -900, 700, 600], 1, 17, 34);
      if (e.wind > 0.3) FX.sparkles(c, 0, 80, e.t, 18, 260, e.wind, 4);
    },
  },
  // 8 "El viento no se había ido. Solo estaba esperando a que alguien subiera a buscarlo."  wide, the hill breathes
  {
    scene: "cima", light: "golden",
    keys: [{ f: 0, x: 0, y: 40, z: 1.22 }, { f: len(8), x: 30, y: -90, z: 1.02 }],
    wind: () => 0.85, windDir: 1,
    cast: (c, e, lf, zp) => {
      lia(c, e, 0, 612, 0.3, zp, { jar: "open", jarHand: "R", jarGlow: 0.9, armR: [1.05, -2.2], armL: [0.6, 0.2], expr: "smile", headUp: 0.4 }, false, -1);
    },
    over: (c, e) => {
      FX.windLines(c, e.t, 0.8, [-700, -800, 700, 500], 1, 19);
      FX.leaves(c, e.L, e.t, 0.9, [-700, -900, 700, 700], 1, 23, 40);
      FX.leaves(c, e.L, e.t, 0.6, [-700, -600, 700, 400], 1, 29, 24, true);
    },
  },
  // 9 "Esa noche, por primera vez en cien años, los molinos de Valle Quieto volvieron a girar."
  {
    scene: "pueblo", light: "night", xfade: 24,
    keys: [{ f: 0, x: 120, y: -320, z: 1.0 }, { f: Math.round(len(9) * 0.7), x: -40, y: 10, z: 1.12 }, { f: len(9), x: -60, y: 20, z: 1.16 }],
    wind: (lf) => 0.55 + 0.25 * ramp(lf, W("girar") - A(9) - 20, W("girar") - A(9) + 10), windDir: 1,
  },
  // 10 "Y Lía guardó el frasco junto a su ventana, por si el viento volvía a quedarse dormido."
  {
    scene: "ventana", light: "night", xfade: 10, fadeOut: 40, post: { halation: 0.25 },
    keys: [{ f: 0, x: 0, y: -40, z: 1.0 }, { f: len(10), x: 40, y: -110, z: 1.22 }],
    cast: (c, e, lf, zp) => {
      const g = A(10) + lf;
      const sleepy = g >= W("dormido") - 8;
      lia(c, e, -60, 900, 0.95, zp, {
        expr: sleepy ? "closed" : "smile", armL: [0.55, -1.75], armR: [0.55, -1.75], headTilt: sleepy ? -0.12 : -0.05,
        turn: 0.2, lookX: 0.6, lookY: 0.4,
      }, false, -1, "tarde"); // lit by the warm room behind her
      // the jar on the sill, softly glowing (breathing glow)
      jar(c, e.L, 240, 324, 150, "closed", 0.55 + 0.2 * Math.sin(e.t * 2.2), 3, e.t);
      FX.sparkles(c, 240, 180, e.t, 6, 90, 0.7, 12);
    },
  },
];

if (SHOTS.length !== S.length) console.warn(`story.ts: ${SHOTS.length} shots but timing.json has ${S.length} lines`);
export { LOOKS, easeOut };
