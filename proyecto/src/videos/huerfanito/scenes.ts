// Scenes of "El huerfanito": the Andean valley with the little country house, the path between the fields, the hill
// where he looks at the sky, and the old churchyard (crosses, cypresses, adobe wall, the parish church).
// Same multiplane rules as ../cuento/scenes.ts: static layers painted once and cached, dynamic items every frame.
import { Look, LightName } from "../cuento/look";
import { Scene, Env } from "../cuento/scenes";
import { canvas } from "../cuento/brush";
import * as P from "../cuento/paint";
import * as FX from "../cuento/fx";
import { glow, dabs } from "../cuento/brush";
import { rng, range, fbm1, alpha, shade, mix, clamp } from "../cuento/rand";
import { rose } from "./people";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const lit = (l: LightName) => l === "night" || l === "ocaso"; // windows lit
const side = (L: Look) => (L.sun.x >= 0.5 ? 1 : -1);

// ---------------------------------------------------------------------------------------------- painters
/** patchwork of small fields (chacras) on a far Andean slope: the look of the valleys around Loja */
function chacras(c: Ctx, L: Look, W: number, crest: (x: number) => number, bottom: number, seed: number) {
  const r = rng(seed);
  c.save();
  c.beginPath(); c.moveTo(-W / 2, bottom); for (let x = -W / 2; x <= W / 2; x += 8) c.lineTo(x, crest(x)); c.lineTo(W / 2, bottom); c.closePath(); c.clip();
  const cols = [L.hillLit, L.hillMid, mix(L.hillLit, L.ground, 0.5), mix(L.hillMid, L.ground, 0.3), shade(L.hillLit, 1.08), mix(L.hillShade, L.hillMid, 0.5)];
  for (let i = 0; i < 260; i++) {
    const x = range(r, -W / 2, W / 2), y = range(r, crest(x) + 10, bottom);
    const w = range(r, 40, 110) * (0.6 + (y - crest(x)) / 500), h = w * range(r, 0.25, 0.45), a = range(r, -0.25, 0.25);
    c.save(); c.translate(x, y); c.rotate(a);
    c.fillStyle = alpha(cols[(r() * cols.length) | 0], 0.55);
    c.beginPath(); c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2, -h / 2 + range(r, -4, 4)); c.lineTo(w / 2, h / 2); c.lineTo(-w / 2, h / 2 + range(r, -4, 4)); c.closePath(); c.fill();
    c.strokeStyle = alpha(L.hillShade, 0.35); c.lineWidth = 1.5; c.stroke();
    c.restore();
  }
  c.restore();
}

/** a tall eucalyptus: thin pale trunk, loose drooping crown (the tree of the Andean roads) */
function eucalyptus(c: Ctx, L: Look, x: number, ground: number, h: number, seed: number) {
  const r = rng(seed);
  c.strokeStyle = mix(L.trunk, L.wall, 0.35); c.lineCap = "round";
  c.lineWidth = h * 0.035; c.beginPath(); c.moveTo(x, ground); c.quadraticCurveTo(x + h * 0.05, ground - h * 0.5, x - h * 0.02, ground - h * 0.95); c.stroke();
  c.lineWidth = h * 0.015;
  for (let i = 0; i < 5; i++) { const y = ground - h * (0.45 + i * 0.1); c.beginPath(); c.moveTo(x, y); c.lineTo(x + (i % 2 ? 1 : -1) * h * 0.16, y - h * 0.12); c.stroke(); }
  for (let i = 0; i < 14; i++) {
    const cy = ground - h * range(r, 0.45, 1.0), cx = x + range(r, -h * 0.2, h * 0.2);
    P.clump(c, L, cx, cy, h * range(r, 0.07, 0.12), seed * 7 + i, side(L), 0.2 + r() * 0.2);
  }
}

/** an Italian cypress: dark flame shape, lit edge toward the light */
function cypress(c: Ctx, L: Look, x: number, ground: number, h: number, seed: number) {
  const r = rng(seed), w = h * 0.16, sd = side(L);
  const shape = () => {
    c.beginPath(); c.moveTo(x, ground - h);
    for (let i = 0; i <= 16; i++) { const u = i / 16; c.lineTo(x + w * Math.sin(u * Math.PI * 0.92) * (1 + 0.12 * Math.sin(u * 23 + seed)), ground - h + u * h); }
    for (let i = 16; i >= 0; i--) { const u = i / 16; c.lineTo(x - w * Math.sin(u * Math.PI * 0.92) * (1 + 0.12 * Math.sin(u * 19 + seed * 2)), ground - h + u * h); }
    c.closePath();
  };
  shape(); c.fillStyle = L.leafDeep; c.fill();
  c.save(); shape(); c.clip();
  dabs(c, r, Math.round(h * 0.8), (r) => [x + range(r, -w, w), ground - range(r, 0, h)], [4, 10], [L.leafShade, L.leafMid], [0.3, 0.6], -1.4, 3);
  dabs(c, r, Math.round(h * 0.4), (r) => [x + sd * range(r, w * 0.2, w), ground - range(r, h * 0.05, h * 0.95)], [3, 8], [L.leafLit, L.leafMid], [0.35, 0.7], -1.3, 3);
  c.restore();
  c.fillStyle = L.trunkShade; c.fillRect(x - w * 0.08, ground - h * 0.04, w * 0.16, h * 0.05);
}

/** a grave cross: wood (dark) or whitewashed, optionally leaning, on a small mound */
function cross(c: Ctx, L: Look, x: number, ground: number, h: number, white: boolean, lean: number, mound = true) {
  if (mound) {
    c.fillStyle = mix(L.ground, L.hillMid, 0.5);
    c.beginPath(); c.ellipse(x, ground, h * 0.42, h * 0.1, 0, Math.PI, 0); c.fill();
    c.fillStyle = alpha(L.groundShade, 0.6); c.beginPath(); c.ellipse(x - side(L) * h * 0.06, ground, h * 0.4, h * 0.07, 0, Math.PI, 0); c.fill();
  }
  c.save(); c.translate(x, ground); c.rotate(lean);
  const w = h * 0.09, col = white ? L.wall : L.wood, sh = white ? L.wallShade : shade(L.wood, 0.7);
  const body = () => { c.beginPath(); c.rect(-w / 2, -h, w, h); c.rect(-h * 0.3, -h * 0.78, h * 0.6, w); };
  body(); c.fillStyle = col; c.fill();
  c.save(); body(); c.clip(); c.fillStyle = sh; c.fillRect(side(L) > 0 ? -w / 2 : 0, -h, w / 2, h); c.fillRect(-h * 0.3, -h * 0.78 + w * 0.55, h * 0.6, w * 0.45); c.restore();
  c.strokeStyle = alpha(L.line, 0.5); c.lineWidth = 1.5; body(); c.stroke();
  c.restore();
}

/** the parish church: whitewashed adobe facade, one bell tower with a dome, arched door, tiled nave roof */
function church(c: Ctx, L: Look, x: number, ground: number, s: number, light: LightName) {
  const sd = side(L);
  const wall = light === "ocaso" ? mix(L.wall, "#7a4a8a", 0.45) : L.wall; // "un color morado obscuro"
  const wsh = light === "ocaso" ? mix(L.wallShade, "#3a1e4a", 0.4) : L.wallShade;
  const W = s, H = s * 0.9;
  // nave (side wall receding)
  c.fillStyle = wsh; c.beginPath(); c.moveTo(x + W / 2, ground); c.lineTo(x + W / 2 + s * 0.9, ground - s * 0.12); c.lineTo(x + W / 2 + s * 0.9, ground - H * 0.62 - s * 0.12); c.lineTo(x + W / 2, ground - H * 0.62); c.closePath(); c.fill();
  c.fillStyle = shade(L.roof, 0.8); c.beginPath(); c.moveTo(x, ground - H * 0.95); c.lineTo(x + s * 0.9, ground - H * 0.95 - s * 0.12); c.lineTo(x + W / 2 + s * 0.95, ground - H * 0.62 - s * 0.14); c.lineTo(x + W / 2 + 10, ground - H * 0.6); c.closePath(); c.fill();
  for (let i = 0; i < 4; i++) { c.fillStyle = alpha(L.line, 0.5); c.fillRect(x + W / 2 + s * (0.18 + i * 0.2), ground - H * 0.45 - s * 0.03 * i, s * 0.04, s * 0.12); }
  // facade with a curved gable
  c.fillStyle = wall;
  c.beginPath(); c.moveTo(x - W / 2, ground); c.lineTo(x - W / 2, ground - H * 0.62);
  c.quadraticCurveTo(x - W * 0.3, ground - H * 0.66, x - W * 0.18, ground - H * 0.88);
  c.quadraticCurveTo(x, ground - H * 1.02, x + W * 0.18, ground - H * 0.88);
  c.quadraticCurveTo(x + W * 0.3, ground - H * 0.66, x + W / 2, ground - H * 0.62);
  c.lineTo(x + W / 2, ground); c.closePath(); c.fill();
  c.fillStyle = alpha(wsh, sd > 0 ? 0.25 : 0.5); c.fill();
  c.strokeStyle = alpha(L.line, 0.35); c.lineWidth = 2; c.stroke();
  // cornice + door + round window + niche
  c.fillStyle = shade(wall, 0.85); c.fillRect(x - W / 2 - 6, ground - H * 0.63, W + 12, s * 0.025);
  c.fillStyle = L.wood; c.beginPath(); c.moveTo(x - W * 0.13, ground); c.lineTo(x - W * 0.13, ground - H * 0.3); c.arc(x, ground - H * 0.3, W * 0.13, Math.PI, 0); c.lineTo(x + W * 0.13, ground); c.closePath(); c.fill();
  c.strokeStyle = alpha(L.line, 0.5); c.lineWidth = 2; c.beginPath(); c.moveTo(x, ground); c.lineTo(x, ground - H * 0.42); c.stroke();
  c.fillStyle = lit(light) ? L.window : shade(L.window, 0.8); c.beginPath(); c.arc(x, ground - H * 0.72, W * 0.065, 0, TAU); c.fill();
  if (lit(light)) glow(c, x, ground - H * 0.72, W * 0.2, L.window, 0.4);
  // cross on top
  c.strokeStyle = shade(wall, 0.7); c.lineWidth = s * 0.018; c.lineCap = "round";
  c.beginPath(); c.moveTo(x, ground - H * 0.98); c.lineTo(x, ground - H * 1.14); c.moveTo(x - s * 0.05, ground - H * 1.09); c.lineTo(x + s * 0.05, ground - H * 1.09); c.stroke();
  // bell tower (screen left)
  const tx = x - W / 2 - s * 0.14, tw = s * 0.28, tH = H * 1.35;
  c.fillStyle = wall; c.fillRect(tx - tw / 2, ground - tH, tw, tH);
  c.fillStyle = alpha(wsh, 0.55); c.fillRect(sd > 0 ? tx - tw / 2 : tx, ground - tH, tw / 2, tH);
  c.fillStyle = shade(wall, 0.85); c.fillRect(tx - tw / 2 - 5, ground - tH * 0.62, tw + 10, s * 0.02); c.fillRect(tx - tw / 2 - 5, ground - tH, tw + 10, s * 0.02);
  // belfry arch with a bell
  c.fillStyle = mix(L.line, L.skyMid, 0.35); c.beginPath(); c.moveTo(tx - tw * 0.28, ground - tH * 0.66); c.lineTo(tx - tw * 0.28, ground - tH * 0.86); c.arc(tx, ground - tH * 0.86, tw * 0.28, Math.PI, 0); c.lineTo(tx + tw * 0.28, ground - tH * 0.66); c.closePath(); c.fill();
  c.fillStyle = "#b08a3a"; c.beginPath(); c.moveTo(tx - tw * 0.14, ground - tH * 0.7); c.quadraticCurveTo(tx - tw * 0.12, ground - tH * 0.85, tx, ground - tH * 0.86); c.quadraticCurveTo(tx + tw * 0.12, ground - tH * 0.85, tx + tw * 0.14, ground - tH * 0.7); c.closePath(); c.fill();
  // dome + lantern + cross
  c.fillStyle = shade(L.roof, 0.95); c.beginPath(); c.arc(tx, ground - tH, tw * 0.48, Math.PI, 0); c.fill();
  c.fillStyle = alpha(L.roofShade, 0.5); c.beginPath(); c.arc(tx, ground - tH, tw * 0.48, sd > 0 ? Math.PI : Math.PI * 1.5, sd > 0 ? Math.PI * 1.5 : 0); c.lineTo(tx, ground - tH); c.fill();
  c.strokeStyle = shade(wall, 0.7); c.lineWidth = s * 0.015;
  c.beginPath(); c.moveTo(tx, ground - tH - tw * 0.48); c.lineTo(tx, ground - tH - tw * 0.85); c.moveTo(tx - s * 0.04, ground - tH - tw * 0.72); c.lineTo(tx + s * 0.04, ground - tH - tw * 0.72); c.stroke();
}

/** low adobe wall with a tiled coping */
function adobeWall(c: Ctx, L: Look, x0: number, x1: number, ground: number, h: number, seed: number) {
  const r = rng(seed);
  c.fillStyle = mix(L.wall, L.ground, 0.45); c.fillRect(x0, ground - h, x1 - x0, h);
  c.save(); c.beginPath(); c.rect(x0, ground - h, x1 - x0, h); c.clip();
  dabs(c, r, Math.round((x1 - x0) * h / 300), (r) => [range(r, x0, x1), range(r, ground - h, ground)], [5, 14], [L.groundShade, L.wallShade, shade(L.wall, 1.05)], [0.1, 0.25], 0, 2);
  c.fillStyle = alpha(L.groundShade, 0.4); c.fillRect(x0, ground - h * 0.3, x1 - x0, h * 0.3);
  c.restore();
  c.fillStyle = L.roof; c.fillRect(x0 - 8, ground - h - 14, x1 - x0 + 16, 16);
  c.fillStyle = L.roofShade; c.fillRect(x0 - 8, ground - h + 2, x1 - x0 + 16, 5);
}

const night = (l: LightName) => l === "night";
const skyLayer = (R: [number, number, number, number], horizon: number, sun: [number, number, number] | null, clouds: [number, number, number, number, number][]) =>
  (c: Ctx, L: Look, l: LightName) => {
    P.sky(c, L, R, horizon);
    if (night(l)) { P.stars(c, R, horizon - 60, 9); P.sunDisc(c, L, R[0] + R[2] * 0.76, R[1] + 260, 40, true); P.streaks(c, L, horizon - 200, R[2], 4, 7); return; }
    if (sun) P.sunDisc(c, L, sun[0], sun[1], sun[2]);
    for (const [x, y, w, h, s] of clouds) P.cumulus(c, L, x, y, w, h, s);
    P.streaks(c, L, horizon - 160, R[2], 5, 11);
  };

// ============================================================================================== VALLE
// The little country house high in an Andean valley; a dirt road winds away toward the far town (the city).
const valle: Scene = {
  id: "valle",
  items: [
    { kind: "layer", id: "sky", p: 0.08, rect: [-800, -1700, 1600, 2300], paint: skyLayer([-800, -1700, 1600, 2300], 380, [430, -950, 36],
      [[-280, -900, 720, 420, 701], [360, -420, 540, 300, 702], [-430, -60, 420, 190, 703], [200, 120, 320, 120, 704]]) },
    { kind: "layer", id: "andes", p: 0.18, rect: [-800, -200, 1600, 1100], paint: (c, L) => {
      P.mountains(c, L, 1600, 300, 330, 31, mix(L.far, L.haze, 0.3), mix(L.farShade, L.haze, 0.25), 0.75);
      P.mountains(c, L, 1600, 420, 230, 33);
    } },
    { kind: "layer", id: "slope", p: 0.35, rect: [-900, 200, 1800, 900], paint: (c, L, l) => {
      const crest = (x: number) => 470 + 60 * Math.sin(x * 0.003 + 2) + 20 * fbm1(x * 0.01, 3);
      P.hill(c, L, 1800, 1100, crest, 35, { tex: 0.5, dark: 0.12 });
      chacras(c, L, 1800, crest, 1100, 36);
      // the far town where they took her: a church tower and roofs
      for (let i = 0; i < 9; i++) P.cottage(c, L, 330 + i * 34 - (i % 3) * 8, 560 + (i % 2) * 8, 30, 20, 800 + i, { roof: "#b5523b", night: lit(l), chimney: false });
      church(c, L, 470, 566, 44, l);
      for (let i = 0; i < 10; i++) eucalyptus(c, L, -700 + i * 150 + (i % 3) * 30, crest(-700 + i * 150) + 30, 60 + (i % 2) * 20, 37 + i);
    } },
    { kind: "layer", id: "near", p: 0.8, rect: [-1200, -400, 2400, 2100], paint: (c, L, l) => {
      const crest = (x: number) => 660 + 30 * Math.sin(x * 0.004) + 10 * fbm1(x * 0.02, 5);
      P.hill(c, L, 2400, 1700, crest, 41, { flowers: 140, tex: 1 });
      P.path(c, L, -60, 1700, 520, 520, 600, 40, 120, 42);  // the road leaving to the right, into the distance
      eucalyptus(c, L, 470, 700, 640, 43);
      eucalyptus(c, L, 720, 690, 520, 44);
      // the casita: whitewashed adobe, tile roof, wooden door, a bench, geraniums
      P.cottage(c, L, -330, 700, 420, 300, 45, { roof: "#b5523b", night: lit(l), side: -1, flowers: true, chimney: true });
      c.fillStyle = L.wood; c.fillRect(-200, 640, 150, 14); c.fillRect(-190, 654, 10, 46); c.fillRect(-70, 654, 10, 46); // bench
      P.fence(c, L, -900, 760, -580, 730, 7, 80);
      P.bush(c, L, -980, 760, 220, 46);
    } },
    { kind: "slot", id: "cast", p: 0.8 },
    { kind: "dyn", id: "grassFG", p: 1.15, draw: (c, e) => {
      FX.grass(c, e.L, -900, 900, 900, 1080, 300, [50, 140], e.t, Math.max(0.12, e.wind), e.windDir, 47);
      if (e.light === "golden" || e.light === "tarde") FX.motes(c, e.t, 24, [-600, -300, 600, 800], e.L.sun.color, 48, 0.6);
    } },
  ],
};

// ============================================================================================== SENDERO
// The path between the fields; far away on its hill, the village church and the churchyard cypresses.
const sendero: Scene = {
  id: "sendero",
  items: [
    { kind: "layer", id: "sky", p: 0.05, rect: [-800, -1200, 1600, 1700], paint: skyLayer([-800, -1200, 1600, 1700], 320, [-420, -40, 34],
      [[-260, -420, 700, 400, 711], [320, -120, 480, 240, 712], [40, 120, 300, 110, 713]]) },
    { kind: "layer", id: "andes", p: 0.14, rect: [-800, -100, 1600, 800], paint: (c, L) => { P.mountains(c, L, 1600, 300, 260, 51); } },
    { kind: "layer", id: "village", p: 0.33, rect: [-1000, -500, 2000, 1600], paint: (c, L, l) => {
      const crest = (x: number) => 440 - 120 * Math.exp(-Math.pow((x - 230) / 420, 2)) + 8 * fbm1(x * 0.01, 4);
      P.hill(c, L, 2000, 1100, crest, 52, { tex: 0.7 });
      chacras(c, L, 2000, crest, 1100, 53);
      for (const [x, h] of [[120, 120], [160, 150], [330, 130], [370, 110]]) cypress(c, L, x, crest(x) + 6, h, x);
      church(c, L, 240, crest(240) + 8, 120, l);
      adobeWall(c, L, 80, 420, crest(250) + 20, 18, 54);
    } },
    { kind: "layer", id: "field", p: 0.7, rect: [-1400, -100, 2800, 1800], paint: (c, L) => {
      P.hill(c, L, 2800, 1700, (x) => 560 + 25 * Math.sin(x * 0.003) + 10 * fbm1(x * 0.02, 8), 55, { flowers: 220, tex: 1.1 });
      P.path(c, L, -300, 1700, 700, 230, 575, 60, -160, 56);
      for (let i = 0; i < 6; i++) P.bush(c, L, -1300 + i * 480, 610 + (i % 2) * 40, 150, 560 + i);
      for (let i = 0; i < 4; i++) eucalyptus(c, L, -1100 + i * 700, 600 + (i % 2) * 30, 380, 570 + i);
    } },
    { kind: "slot", id: "cast", p: 0.85 },
    { kind: "dyn", id: "grassFG", p: 1.2, draw: (c, e) => {
      FX.grass(c, e.L, -1300, 1300, 880, 1080, 700, [90, 220], e.t, Math.max(0.15, e.wind), e.windDir, 57);
      FX.motes(c, e.t, 40, [-600, -400, 600, 700], e.L.sun.color, 58, 0.7);
    } },
  ],
};

// ============================================================================================== LOMA
// A grassy hilltop under a huge sky: he sits and looks up ("parecía interrogar al infinito").
const loma: Scene = {
  id: "loma",
  items: [
    { kind: "layer", id: "sky", p: 0.05, rect: [-800, -2600, 1600, 3300], paint: skyLayer([-800, -2600, 1600, 3300], 380, [380, -560, 34],
      [[-300, -2000, 760, 460, 721], [380, -1500, 560, 320, 722], [-420, -1000, 620, 340, 723], [300, -500, 520, 260, 724], [-200, 80, 420, 170, 725], [380, 230, 300, 110, 726]]) },
    { kind: "layer", id: "valley", p: 0.15, rect: [-800, 100, 1600, 900], paint: (c, L) => {
      P.mountains(c, L, 1600, 360, 220, 61, mix(L.far, L.haze, 0.4), mix(L.farShade, L.haze, 0.35), 0.85);
      const crest = (x: number) => 450 + 18 * Math.sin(x * 0.006);
      P.hill(c, L, 1600, 1000, crest, 62, { tex: 0.5, dark: 0.2 });
      chacras(c, L, 1600, crest, 1000, 63);
    } },
    { kind: "layer", id: "top", p: 0.8, rect: [-1100, 0, 2200, 1700], paint: (c, L) => {
      const crest = (x: number) => 600 + 0.00028 * x * x + 8 * fbm1(x * 0.01, 6);
      P.hill(c, L, 2200, 1700, crest, 64, { flowers: 160 });
      P.bush(c, L, -660, crest(-660) + 6, 200, 65);
      eucalyptus(c, L, 720, crest(720) + 10, 520, 66);
    } },
    { kind: "slot", id: "cast", p: 0.8 },
    { kind: "dyn", id: "grassFG", p: 1.0, draw: (c, e) => {
      FX.grass(c, e.L, -1000, 1000, 820, 1100, 560, [110, 240], e.t, Math.max(0.2, e.wind), e.windDir, 67);
    } },
  ],
};

// ============================================================================================== CEMENTERIO
// The old churchyard: the parish church behind, adobe wall, cypresses, crosses in the grass. The empty place where
// his mother's grave was is at x = 0 on the cast plane (bare earth, a few weeds).
const CROSSES: [number, number, number, boolean, number][] = [ // x, ground y, height, white, lean (cast plane)
  [-760, 700, 190, true, 0.04], [-520, 690, 230, false, -0.06], [-300, 705, 170, true, 0.02], [300, 700, 200, false, 0.08],
  [520, 695, 240, true, -0.03], [760, 705, 180, false, 0.05], [980, 700, 210, true, 0.0], [-980, 695, 220, false, -0.04],
];
const cementerio: Scene = {
  id: "cementerio",
  items: [
    { kind: "layer", id: "sky", p: 0.05, rect: [-800, -1500, 1600, 2100], paint: (c, L, l) => {
      const R: [number, number, number, number] = [-800, -1500, 1600, 2100];
      P.sky(c, L, R, 330);
      if (night(l)) { P.stars(c, R, 260, 21); P.stars(c, R, 120, 22); P.streaks(c, L, 120, 1600, 4, 23); return; }
      if (l === "ocaso") { P.sunDisc(c, L, -260, 380, 70); P.streaks(c, L, 120, 1600, 8, 24); P.streaks(c, L, 260, 1600, 6, 25); P.cumulus(c, L, 300, -200, 560, 260, 731); P.cumulus(c, L, -380, -560, 600, 300, 732); return; }
      if (l === "alba") { P.sunDisc(c, L, 260, 330, 46); P.streaks(c, L, 200, 1600, 6, 26); P.cumulus(c, L, -320, -300, 560, 240, 733); return; }
      P.sunDisc(c, L, -260, 220, 54);
      P.cumulus(c, L, -380, -420, 700, 420, 734); P.cumulus(c, L, 400, -120, 520, 280, 735); P.streaks(c, L, 60, 1600, 6, 27);
    } },
    { kind: "dyn", id: "starsTwinkle", p: 0.05, draw: (c, e) => {
      if (!night(e.light)) return;
      const r = rng(91);
      for (let i = 0; i < 60; i++) { // the "continuo parpadeo": stars that breathe
        const x = range(r, -800, 800), y = range(r, -1500, 200), ph = r() * TAU, sp = 1.5 + r() * 2.5;
        const a = clamp(0.25 + 0.75 * (0.5 + 0.5 * Math.sin(e.t * sp + ph)));
        const s = 2 + r() * 2.5;
        c.fillStyle = `rgba(255,250,230,${a.toFixed(2)})`; c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill();
        c.strokeStyle = `rgba(255,250,230,${(a * 0.55).toFixed(2)})`; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(x - s * 5 * a, y); c.lineTo(x + s * 5 * a, y); c.moveTo(x, y - s * 5 * a); c.lineTo(x, y + s * 5 * a); c.stroke();
      }
    } },
    { kind: "layer", id: "andes", p: 0.14, rect: [-800, -100, 1600, 900], paint: (c, L) => { P.mountains(c, L, 1600, 330, 220, 71); } },
    { kind: "layer", id: "church", p: 0.4, rect: [-1000, -900, 2000, 1900], paint: (c, L, l) => {
      P.hill(c, L, 2000, 1000, (x) => 470 + 10 * Math.sin(x * 0.01), 72, { tex: 0.7 });
      for (const [x, h] of [[-640, 300], [-560, 360], [560, 330], [660, 280], [-140, 240]]) cypress(c, L, x, 480, h, 700 + x);
      church(c, L, 150, 480, 330, l);
      adobeWall(c, L, -1000, 1000, 520, 46, 73);
    } },
    { kind: "layer", id: "ground", p: 0.8, rect: [-1300, -200, 2600, 1900], paint: (c, L) => {
      P.hill(c, L, 2600, 1700, (x) => 600 + 8 * Math.sin(x * 0.01) + 6 * fbm1(x * 0.02, 9), 74, { flowers: 120, tex: 1 });
      for (const [x, y, h, w, l] of CROSSES) cross(c, L, x, y, h, w, l);
      // the place where her grave was: bare earth, weeds
      c.fillStyle = alpha(L.ground, 0.75); c.beginPath(); c.ellipse(60, 712, 150, 30, 0, 0, TAU); c.fill();
      const r = rng(75); c.strokeStyle = alpha(L.hillShade, 0.8); c.lineWidth = 2.5;
      for (let i = 0; i < 40; i++) { const x = range(r, -80, 200), y = range(r, 695, 735); c.beginPath(); c.moveTo(x, y); c.lineTo(x + range(r, -8, 8), y - range(r, 8, 26)); c.stroke(); }
      cypress(c, L, -1150, 690, 620, 76);
      cypress(c, L, 1180, 700, 560, 77);
    } },
    { kind: "slot", id: "cast", p: 0.8 },
    { kind: "dyn", id: "front", p: 1.2, draw: (c, e) => {
      FX.grass(c, e.L, -1000, 1000, 930, 1080, 300, [35, 95], e.t, Math.max(0.12, e.wind), e.windDir, 78);
      if (night(e.light)) FX.fireflies(c, e.t, 10, [-700, 300, 700, 900], 79, 0.7);
      if (e.light === "alba") { // ground mist
        const g = c.createLinearGradient(0, 500, 0, 1000); g.addColorStop(0, "rgba(240,236,246,0)"); g.addColorStop(0.5, "rgba(240,236,246,.35)"); g.addColorStop(1, "rgba(240,236,246,.15)");
        c.fillStyle = g; c.fillRect(-1300, 500, 2600, 500);
      }
    } },
  ],
};

export const SCENES: Record<string, Scene> = { valle, sendero, loma, cementerio };

/** falling white rose petals (screen space overlay) */
export function petals(c: Ctx, L: Look, t: number, n: number, amount: number, seed = 5) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x0 = range(r, -600, 600), sp = range(r, 90, 160), ph = r() * 20, s = range(r, 9, 18);
    const y = -1100 + ((t * sp + ph * 100) % 2300);
    const x = x0 + Math.sin(t * 1.3 + ph) * 60;
    if (r() > amount) continue;
    c.save(); c.translate(x, y); c.rotate(t * 1.7 + ph); c.scale(1, 0.5 + 0.5 * Math.sin(t * 2.3 + ph));
    c.fillStyle = "rgba(255,252,246,.92)"; c.beginPath(); c.ellipse(0, 0, s, s * 0.7, 0, 0, TAU); c.fill();
    c.fillStyle = alpha(L.celShadow, 0.5); c.beginPath(); c.ellipse(s * 0.25, s * 0.15, s * 0.6, s * 0.35, 0, 0, TAU); c.fill();
    c.restore();
  }
}
export { rose };
