// The shot plan of "El huerfanito" (adapted from Pablo Palacio). One shot per script line (timing.json, made by
// tools/timing.py from the voice's word times). Everything that must land on a word uses W("word").
import timing from "./timing.json";
import { Key } from "../cuento/camera";
import { LightName } from "../cuento/look";
import { getLook, StyleName } from "../cuento/style";
import { Env } from "../cuento/scenes";
import { clamp, smooth, lerp, rng } from "../cuento/rand";
import { PPose, Who, wreath, rose } from "./people";
import { personaje, dibujar, Pose, Gesto } from "../../personajes";

// el reparto, descrito con la fábrica de personajes (src/personajes)
const PONCHO = { camisa: "#f7f1e3", poncho: "#b8343a", ponchoFranja: "#e8b64a" };
const REPARTO: Record<Who, ReturnType<typeof personaje>> = {
  nino: personaje({ nombre: "Juanito (3 años)", edad: 3, sexo: "h", pelo: { estilo: "corto" }, ropa: { ...PONCHO, pantalon: "#4b3b3a", calzado: "descalzo" } }),
  joven: personaje({ nombre: "Juanito (15 años)", edad: 15, sexo: "h", pelo: { estilo: "corto" }, ropa: { ...PONCHO, pantalon: "#45383a", calzado: "alpargatas" } }),
  madre: personaje({ nombre: "La madre", edad: 25, sexo: "m", pelo: { estilo: "trenza", lado: 1 }, ropa: { camisa: "#fbf4e6", chalina: "#3f6aa8", chalinaFranja: "#c9d6ee", anaco: "#2e2638", anacoFranja: "#c0504a", calzado: "alpargatas" } }),
};
type PP = PPose & { manoI?: [number, number]; manoD?: [number, number]; abiertaI?: boolean; abiertaD?: boolean; respira?: number };
const GESTO: Record<string, Gesto> = { neutral: "neutral", sad: "triste", cry: "llora", closed: "cerrados", lost: "perdido", soft: "tierno" };
function aPose(p: PP): Pose {
  return {
    base: p.kneel ? "rodillas" : p.sit ? "sentado" : p.walk !== undefined ? "camina" : "pie", fase: p.walk,
    giro: p.turn, mirada: [p.lookX ?? 0, p.lookY ?? 0], arriba: p.headUp, inclina: p.headTilt,
    gesto: GESTO[p.expr ?? "neutral"], parpadeo: p.blink, boca: p.mouth, lagrimas: p.tears,
    palidez: p.pale, canas: p.whiteHair, viento: p.wind, t: p.t, corona: p.wreath,
    manoI: p.manoI, manoD: p.manoD, abiertaI: p.abiertaI, abiertaD: p.abiertaD, respira: p.respira,
  };
}
import { petals } from "./scenes";

/** the look of this story: "anime" | "vangogh" (can be overridden at render time with --props) */
export const STYLE: StyleName = "anime";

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
/** last frame of the n-th occurrence of a word */
function WE(word: string, n = 0) {
  const hits = timing.words.filter((w) => norm(w.w) === norm(word));
  if (!hits.length) throw new Error(`word not in timing.json: ${word}`);
  return hits[Math.min(n, hits.length - 1)].fe;
}

export type CastFn = (ctx: CanvasRenderingContext2D, e: Env, lf: number, zp: number) => void;
export type Shot = {
  scene: string; light: LightName;
  keys: Key[];
  wind?: (lf: number) => number; windDir?: number;
  blur?: Record<string, number>;
  cast?: CastFn;
  over?: (ctx: CanvasRenderingContext2D, e: Env, lf: number) => void;
  kicks?: number[]; xfade?: number; flash?: number; fadeOut?: number; hide?: string[];
  post?: { halation?: number; vignette?: number; grain?: number };
};

export function aim(p: number, wx: number, wy: number, zp: number, sx = 0, sy = 0): { x: number; y: number; z: number } {
  return { x: (wx - sx / zp) / p, y: (wy - sy / zp) / p, z: Math.pow(zp, 1 / p) };
}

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
/** mouth flapping while a character speaks (global frames a..b) */
const talk = (g: number, a: number, b: number) => (g >= a && g <= b ? 0.25 + 0.45 * Math.abs(Math.sin(g * 0.55)) : 0);

/** place a person: feet at world (x, y) on the slot plane, scale s */
function person(ctx: CanvasRenderingContext2D, e: Env, who: Who, x: number, y: number, s: number, zp: number, pose: PP, flip = false, ld?: number, seed = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -s : s, s);
  const light = ld ?? (e.L.sun.x >= 0.5 ? 1 : -1);
  dibujar(ctx, e.L, REPARTO[who], aPose({ blink: blinkAt(e.t, seed), t: e.t, wind: e.wind, ...pose }), flip ? -light : light, s * zp);
  ctx.restore();
}

const S = timing.shots;
const A = (i: number) => S[i].a;
const len = (i: number) => S[i].b - S[i].a;
const ramp = (lf: number, a: number, b: number) => smooth((lf - a) / Math.max(1, b - a));

// the road out of the valley (same curve as P.path in scenes.ts "near" layer)
const road = (t: number): [number, number] => [-60 + 580 * t + Math.sin(t * Math.PI) * 120, 1700 - 1100 * Math.pow(t, 0.7)];
// the path to the church (scenes.ts "field" layer)
const toChurch = (t: number): [number, number] => [-300 + 530 * t + Math.sin(t * Math.PI) * -160, 1700 - 1125 * Math.pow(t, 0.7)];

const DOOR_X = -300, GROUND = 712;

// ------------------------------------------------------------------------------------------------ the shots
export const SHOTS: Shot[] = [
  // 0 "Tres años tenía Juanito cuando su madre se fue para siempre."  tilt down from the sky to the little house
  {
    scene: "valle", light: "day",
    keys: [{ f: 0, x: 0, y: -1350, z: 1.0 }, { f: Math.round(len(0) * 0.8), ...aim(0.8, -150, 560, 1.35, 0, 0) }],
    cast: (c, e, lf, zp) => {
      const g = A(0) + lf;
      person(c, e, "nino", DOOR_X + 140, GROUND + 18, 0.27, zp, { expr: g > W("siempre") - 10 ? "sad" : "neutral", turn: 0.5, lookX: 0.8, armL: [0.1, 0.1], armR: [0.1, 0.1] });
    },
  },
  // 1 "Ella estaba enferma, y la llevaron de la casita de campo a la ciudad."  she walks away down the road
  {
    scene: "valle", light: "tarde", xfade: 12,
    keys: [{ f: 0, ...aim(0.8, -60, 560, 1.25, 0, 0) }, { f: len(1), ...aim(0.8, 220, 560, 1.15, 0, 0), ease: "linear" }],
    cast: (c, e, lf, zp) => {
      const u = clamp(lf / len(1));
      const [x, y] = road(0.7 + 0.16 * u);
      const s = lerp(0.42, 0.28, u);
      person(c, e, "nino", DOOR_X + 140, GROUND + 18, 0.27, zp, { expr: "sad", turn: 0.6, lookX: 1, manoD: [260, -560], abiertaD: true }, false, undefined, 3);
      person(c, e, "madre", x, y, s, zp, { walk: lf / 22, expr: "sad", pale: 0.6, turn: 0.6, headUp: -0.2, armL: [0.2, 0.1], armR: [0.3, -0.6] });
    },
  },
  // 2 "—¿A dónde vas, madre? —le preguntó. —Voy a volver, hijito —le respondió entre sollozos."  close two-shot
  {
    scene: "valle", light: "tarde", xfade: 8,
    keys: [{ f: 0, ...aim(0.8, -60, 520, 2.6, 0, 60) }, { f: len(2), ...aim(0.8, -40, 500, 2.9, 0, 60) }],
    blur: { sky: 6, andes: 8, slope: 7, near: 3 }, hide: ["grassFG"],
    cast: (c, e, lf, zp) => {
      const g = A(2) + lf;
      const kid = talk(g, W("donde"), WE("madre", 1));
      const mom = talk(g, W("voy"), WE("hijito"));
      const crying = g >= W("respondio") - 4;
      person(c, e, "madre", 60, GROUND + 30, 0.5, zp, {
        kneel: true, expr: "cry", tears: crying ? 1 : 0.5 * ramp(lf, 0, 40), pale: 0.5, turn: -0.45, lookX: -0.8, lookY: 0.4, headUp: -0.15,
        mouth: mom, manoI: [-330, -600], abiertaI: true, manoD: [90, -330],
      }, false, -1, 5);
      person(c, e, "nino", -170, GROUND + 40, 0.36, zp, {
        expr: "sad", tears: crying ? 0.6 * ramp(g, W("sollozos"), W("sollozos") + 20) : 0, turn: 0.55, lookX: 0.9, lookY: -0.5, headUp: 0.3,
        mouth: kid, manoD: [250, -560], abiertaD: true,
      }, false, -1, 7);
    },
  },
  // 3 "Pero aquel día nunca llegó."  the empty road at sunset, the small boy at the door
  {
    scene: "valle", light: "golden", xfade: 18,
    keys: [{ f: 0, ...aim(0.8, 80, 560, 1.3, 0, 0) }, { f: len(3), ...aim(0.8, 60, 520, 1.12, 0, 0) }],
    cast: (c, e, lf, zp) => {
      person(c, e, "nino", DOOR_X + 160, GROUND + 18, 0.27, zp, { expr: "sad", turn: 0.7, lookX: 1, headUp: -0.1 }, false, undefined, 9);
    },
  },
  // 4 "Juanito creció con la carita triste, los grandes ojos negros y la cabeza baja."  the boy is fifteen now
  {
    scene: "sendero", light: "day", xfade: 14,
    keys: [{ f: 0, x: -360, y: 40, z: 1.35 }, { f: W("ojos") - A(4) - 6, x: -160, y: 20, z: 1.45, ease: "linear" },
      { f: W("negros") - A(4) + 14, ...aim(0.85, -110, 190, 3.6, 0, 120) }, { f: len(4), ...aim(0.85, -100, 205, 3.4, 0, 110) }],
    blur: { sky: 3, andes: 4, village: 4 },
    cast: (c, e, lf, zp) => {
      const g = A(4) + lf;
      const x = lerp(-420, -90, clamp(lf / (W("negros") - A(4) + 14)));
      const down = g >= W("cabeza") - 6;
      person(c, e, "joven", x, 720, 0.5, zp, { walk: lf / 18, expr: "sad", turn: 0.55, lookX: 0.4, lookY: down ? 0.7 : 0.3, headUp: down ? -0.6 : -0.15, armL: [0.1, 0.1], armR: [0.1, 0.1] }, false, undefined, 11);
    },
  },
  // 5 "Y cuando miraba el cielo, parecía decir: «Vuelve, madre querida, ¡cuánto tardas!»."  tilt up into the sky
  {
    scene: "loma", light: "tarde", xfade: 16,
    keys: [{ f: 0, ...aim(0.8, 0, 500, 2.2, 0, 140) }, { f: W("cielo") - A(5) + 6, ...aim(0.8, 0, 480, 2.0, 0, 160) },
      { f: W("vuelve") - A(5), x: 0, y: -900, z: 1.0 }, { f: len(5), x: 0, y: -1650, z: 1.05 }],
    cast: (c, e, lf, zp) => {
      const g = A(5) + lf;
      const looks = g >= W("miraba") - 4;
      person(c, e, "joven", 0, 640, 0.55, zp, { sit: true, manoI: [40, -250], manoD: [-40, -250], expr: "sad", headUp: looks ? 0.75 : 0, lookY: looks ? -0.9 : 0.3, lookX: 0.1, turn: 0.15, tears: g > W("querida") ? 0.6 : 0 }, false, undefined, 13);
    },
  },
  // 6 "Al cumplir quince años, caminó una tarde hasta el cementerio, con una corona de rosas blancas."
  {
    scene: "sendero", light: "golden", xfade: 18,
    keys: [{ f: 0, x: -120, y: 80, z: 1.12 }, { f: W("cementerio") - A(6), x: 60, y: -40, z: 1.3 },
      { f: W("corona") - A(6) - 8, x: 60, y: -40, z: 1.32 }, { f: W("blancas") - A(6) + 6, ...aim(0.85, 5, 640, 2.8, 0, 120) }, { f: len(6), ...aim(0.85, 10, 640, 2.9, 0, 120) }],
    cast: (c, e, lf, zp) => {
      const u = clamp(lf / len(6));
      const [x, y] = toChurch(0.62 + 0.14 * u);
      person(c, e, "joven", x, y, lerp(0.34, 0.24, u), zp, { walk: lf / 18, wreath: 1, expr: "sad", turn: 0.4, lookY: 0.4, headUp: -0.2, manoI: [-60, -480], manoD: [60, -480] }, false, undefined, 15);
    },
  },
  // 7 "Buscó y buscó… pero la tumba de su madre ya no existía."  the empty place among the crosses
  {
    scene: "cementerio", light: "golden", xfade: 14,
    keys: [{ f: 0, x: -520, y: 40, z: 1.25 }, { f: W("tumba") - A(7), x: 120, y: 30, z: 1.25, ease: "linear" },
      { f: W("existia") - A(7) + 10, ...aim(0.8, 60, 520, 2.8, 0, 120) }, { f: len(7), ...aim(0.8, 60, 520, 3.0, 0, 120) }],
    cast: (c, e, lf, zp) => {
      const g = A(7) + lf;
      const search = Math.sin(lf * 0.12);
      const lost = g >= W("existia") - 6;
      person(c, e, "joven", 60, 720, 0.48, zp, {
        wreath: 1, expr: lost ? "lost" : "sad", turn: lost ? 0.05 : 0.6 * search, lookX: lost ? 0 : search, lookY: lost ? 0.6 : 0.2, headUp: lost ? -0.2 : 0,
        manoI: [-60, -480], manoD: [60, -480],
      }, false, undefined, 17);
    },
  },
  // 8 "«Todo se acaba», dijo, y cayó de rodillas mientras el sol teñía de rojo la vieja iglesia."  wide, red sky
  {
    scene: "cementerio", light: "ocaso", xfade: 20,
    keys: [{ f: 0, ...aim(0.8, 60, 560, 1.9, 0, 0) }, { f: W("rodillas") - A(8) + 10, ...aim(0.8, 40, 540, 1.6, 0, 0) },
      { f: len(8), x: 120, y: -140, z: 1.05 }],
    kicks: [W("rodillas") - A(8)],
    cast: (c, e, lf, zp) => {
      const g = A(8) + lf;
      const down = g >= W("cayo") + 4;
      const talking = talk(g, W("todo"), WE("acaba"));
      if (down) wreath(c, e.L, 60 + 130, 728, 46, 0.7, 2);
      person(c, e, "joven", 60, 720, 0.48, zp, down
        ? { kneel: true, turn: -0.35, expr: "lost", headUp: 0.2, lookY: -0.2, mouth: 0.3, manoI: [-110, -230], manoD: [120, -230], pale: 0.2 }
        : { wreath: 1, expr: "lost", mouth: talking, lookY: 0.5, manoI: [-60, -480], manoD: [60, -480] }, false, -1, 19);
    },
  },
  // 9 "Llegó la noche. Las estrellas titilaban «como vírgenes con sueño», y su rostro parecía más pálido que ellas."
  {
    scene: "cementerio", light: "night", xfade: 26,
    keys: [{ f: 0, x: 0, y: -1150, z: 1.0 }, { f: W("titilaban") - A(9) + 30, x: 0, y: -900, z: 1.02 },
      { f: W("rostro") - A(9), ...aim(0.8, 60, 380, 3.0, 0, 60) }, { f: len(9), ...aim(0.8, 60, 370, 3.3, 0, 60) }],
    cast: (c, e, lf, zp) => {
      const g = A(9) + lf;
      const hands = g >= W("estrellas") ? 0.5 + 0.5 * Math.sin(e.t * 3) : 0; // "sus manos se agitaban ante el espacio inmenso"
      wreath(c, e.L, 60 + 130, 728, 46, 0.5, 2);
      person(c, e, "joven", 60, 720, 0.48, zp, {
        kneel: true, expr: "lost", headUp: 0.8, lookY: -0.9, pale: 0.4 + 0.6 * ramp(g, W("rostro"), W("ellas")), tears: 0.7,
        manoI: [-280 + 25 * hands, -880 - 30 * hands], manoD: [230 - 25 * (1 - hands), -910 - 30 * (1 - hands)], abiertaI: true, abiertaD: true,
      }, false, 1, 21);
    },
  },
  // 10 "Al amanecer lo encontraron entre las cruces, con el cabello blanco: en una sola noche había envejecido."
  {
    scene: "cementerio", light: "alba", xfade: 36,
    keys: [{ f: 0, ...aim(0.8, 60, 560, 1.5, 0, 0) }, { f: W("cabello") - A(10), ...aim(0.8, 60, 560, 1.75, 0, 0) },
      { f: W("blanco") - A(10) + 20, ...aim(0.8, 60, 520, 2.6, 0, 90) }, { f: len(10), ...aim(0.8, 60, 520, 2.75, 0, 90) }],
    cast: (c, e, lf, zp) => {
      wreath(c, e.L, 60 + 130, 728, 46, 0.3, 2);
      person(c, e, "joven", 60, 720, 0.48, zp, {
        kneel: true, turn: 0.3, expr: "closed", headUp: -0.6, headTilt: 0.12, pale: 1, whiteHair: 1, manoI: [-100, -220], manoD: [130, -220], respira: 0,
      }, false, 1, 23);
    },
  },
  // 11 "Los campesinos lo cubrieron con rosas blancas. «Así murió el tierno huerfanito, porque amaba a la pobrecita muerta»."
  {
    scene: "cementerio", light: "alba", xfade: 12, fadeOut: 60, post: { halation: 0.4 },
    keys: [{ f: 0, ...aim(0.8, 60, 560, 1.9, 0, 0) }, { f: Math.round(len(11) * 0.45), ...aim(0.8, 60, 540, 1.6, 0, 0) },
      { f: len(11), x: 160, y: -700, z: 1.0 }],
    cast: (c, e, lf, zp) => {
      const g = A(11) + lf;
      const covered = clamp((g - W("cubrieron")) / 50);
      wreath(c, e.L, 60 + 130, 728, 46, 0.3, 2);
      person(c, e, "joven", 60, 720, 0.48, zp, { kneel: true, turn: 0.3, expr: "closed", headUp: -0.6, headTilt: 0.12, pale: 1, whiteHair: 1, manoI: [-100, -220], manoD: [130, -220], respira: 0 }, false, 1, 23);
      // white roses laid around and on him by the villagers
      const r = rng(41);
      for (let i = 0; i < 26; i++) {
        const at = i / 26;
        if (at > covered) break;
        const a = r() * Math.PI * 2, d = 60 + r() * 140;
        rose(c, e.L, 60 + Math.cos(a) * d * 1.3, 715 + Math.sin(a) * d * 0.22 - (i % 5 === 0 ? 120 + r() * 60 : 0), 13 + r() * 5, 1.6, r() * 3);
      }
    },
    over: (c, e, lf) => petals(c, e.L, e.t, 40, clamp(lf / 60), 9),
  },
];

if (SHOTS.length !== S.length) console.warn(`story.ts: ${SHOTS.length} shots but timing.json has ${S.length} lines`);
