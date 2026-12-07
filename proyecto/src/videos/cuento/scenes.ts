// Scenes = stacks of multiplane layers. Static layers are painted ONCE per (scene, light, resolution, blur) and cached;
// dynamic items (grass in the wind, windmill sails, laundry, fx, the characters) are drawn every frame.
// Coordinates: each layer paints in WORLD units of its own plane (design px; the frame is 1080 x 1920 centred on 0,0
// when the camera is at x=0, y=0, z=1). `rect` = the area the layer covers [x, y, w, h]; make it big enough for every
// camera move that uses the scene (camera x*p, y*p, and zoom-out).
import { Look, LightName } from "./look";
import { getLook, getStyle, stylizeLayer } from "./style";
import { canvas, blurCanvas } from "./brush";
import * as P from "./paint";
import * as FX from "./fx";
import { fbm1, alpha, shade, mix } from "./rand";

export type Env = { t: number; f: number; L: Look; light: LightName; wind: number; windDir: number; k: number };
export type Item =
  | { kind: "layer"; id: string; p: number; rect: [number, number, number, number]; paint: (ctx: CanvasRenderingContext2D, L: Look, light: LightName) => void }
  | { kind: "dyn"; id: string; p: number; draw: (ctx: CanvasRenderingContext2D, e: Env) => void }
  | { kind: "slot"; id: string; p: number };       // where story.ts puts the characters of a shot
export type Scene = { id: string; items: Item[] };

const night = (l: LightName) => l === "night";

// ============================================================================================== COLINA
// The hook: tilt down from a big sky to the valley, the old tree on its hill, the village far away.
const colina: Scene = {
  id: "colina",
  items: [
    { kind: "layer", id: "sky", p: 0.1, rect: [-700, -1500, 1400, 2600], paint: (c, L, l) => {
      P.sky(c, L, [-700, -1500, 1400, 2600], 380);
      P.sunDisc(c, L, 420, -1180, 34);
      P.cumulus(c, L, -260, -700, 760, 420, 101);
      P.cumulus(c, L, 360, -260, 520, 300, 102);
      P.cumulus(c, L, -420, 120, 420, 190, 103);
      P.cumulus(c, L, 120, 230, 300, 110, 104);
      P.streaks(c, L, -1050, 1400, 6, 105);
    } },
    { kind: "layer", id: "mount", p: 0.2, rect: [-700, 0, 1400, 900], paint: (c, L) => {
      P.mountains(c, L, 1400, 400, 230, 7, mix(L.far, L.haze, 0.35), mix(L.farShade, L.haze, 0.3), 0.8);
      P.mountains(c, L, 1400, 470, 150, 9);
    } },
    { kind: "layer", id: "far", p: 0.35, rect: [-750, 200, 1500, 900], paint: (c, L, l) => {
      P.hill(c, L, 1500, 1100, (x) => 500 + 40 * Math.sin(x * 0.004 + 1) + 22 * fbm1(x * 0.01, 3), 31, { tex: 0.6, dark: 0.15 });
      // tiny village on the far hill
      for (const [x, s, rf] of [[-330, 0.22, "#c4553f"], [-270, 0.18, "#5a7fa8"], [-215, 0.2, "#c4553f"], [-160, 0.16, "#8a6a9a"]] as [number, number, string][])
        P.cottage(c, L, x, 520 + 30 * Math.sin(x * 0.004 + 1), 300 * s, 200 * s, 40 + x, { roof: rf, night: night(l), chimney: false });
      P.windmillTower(c, L, -110, 530, 70, 44);
      P.windmillTower(c, L, -395, 520, 60, 45);
      for (let i = 0; i < 8; i++) P.clump(c, L, -600 + i * 160 + (i % 2) * 40, 560 + (i % 3) * 14, 26, 300 + i, 1, 0.1);
    } },
    { kind: "dyn", id: "farSails", p: 0.35, draw: (c, e) => {
      const a = e.wind > 0 ? e.t * 2.0 : 0.35;
      P.sails(c, e.L, -110, 530 - 70, 48, a); P.sails(c, e.L, -395, 520 - 60, 42, a + 0.5);
    } },
    { kind: "layer", id: "mid", p: 0.65, rect: [-850, -300, 1700, 1500], paint: (c, L) => {
      const crest = (x: number) => 760 - 230 * Math.exp(-Math.pow((x - 280) / 420, 2)) + 14 * fbm1(x * 0.01, 5);
      P.hill(c, L, 1700, 1200, crest, 51, { flowers: 120 });
      P.tree(c, L, 300, crest(300) + 6, 210, 77);
      P.bush(c, L, -520, crest(-520) + 10, 160, 78);
    } },
    { kind: "slot", id: "cast", p: 0.65 },
    { kind: "dyn", id: "grassFG", p: 1.0, draw: (c, e) => {
      FX.grass(c, e.L, -700, 700, 860, 1080, 520, [70, 170], e.t, e.wind, e.windDir, 61);
    } },
  ],
};

// ============================================================================================== PUEBLO
// Valle Quieto: two rows of cottages, two windmills, a laundry line, the tree hill behind.
const pueblo: Scene = {
  id: "pueblo",
  items: [
    { kind: "layer", id: "sky", p: 0.06, rect: [-800, -1100, 1600, 1500], paint: (c, L, l) => {
      P.sky(c, L, [-800, -1100, 1600, 1500], 260);
      if (night(l)) { P.stars(c, [-800, -1100, 1600, 1500], 150); P.sunDisc(c, L, 330, -330, 46, true); P.streaks(c, L, -150, 1600, 5, 7); }
      else { P.cumulus(c, L, -300, -160, 640, 360, 201); P.cumulus(c, L, 380, 40, 420, 220, 202); P.streaks(c, L, -500, 1600, 4, 203); }
    } },
    { kind: "layer", id: "treeHill", p: 0.2, rect: [-800, -300, 1600, 900], paint: (c, L) => {
      P.mountains(c, L, 1600, 260, 140, 12, mix(L.far, L.haze, 0.3), mix(L.farShade, L.haze, 0.25), 0.7);
      const crest = (x: number) => 330 - 190 * Math.exp(-Math.pow((x - 260) / 300, 2)) + 8 * fbm1(x * 0.01, 2);
      P.hill(c, L, 1600, 600, crest, 21, { tex: 0.5, dark: 0.1 });
      P.tree(c, L, 270, crest(270) + 4, 70, 77); // the same old tree, far away on top of the hill
    } },
    { kind: "layer", id: "back", p: 0.5, rect: [-900, -200, 1800, 900], paint: (c, L, l) => {
      P.hill(c, L, 1800, 700, (x) => 470 + 10 * Math.sin(x * 0.01), 23, { tex: 0.7 });
      P.windmillTower(c, L, -380, 440, 300, 61);
      P.windmillTower(c, L, 420, 430, 260, 62);
      for (let i = 0; i < 7; i++) P.clump(c, L, -760 + i * 260, 430, 60, 500 + i, 1, 0.12);
      P.cottage(c, L, -80, 470, 180, 130, 63, { roof: "#5a7fa8", night: night(l), side: 1 });
      P.cottage(c, L, 180, 475, 160, 115, 64, { roof: "#c4553f", night: night(l), side: -1 });
      P.cottage(c, L, -640, 480, 170, 120, 65, { roof: "#8a6a9a", night: night(l), side: 1 });
      P.cottage(c, L, 680, 480, 170, 125, 66, { roof: "#c4553f", night: night(l), side: -1 });
    } },
    { kind: "dyn", id: "sails", p: 0.5, draw: (c, e) => {
      const a = e.wind > 0 ? e.t * 1.6 * e.wind : 0.4;
      P.sails(c, e.L, -380, 440 - 300, 210, a);
      P.sails(c, e.L, 420, 430 - 260, 180, -a * 1.1 + 0.3);
      if (night(e.light)) FX.fireflies(c, e.t, 14, [-800, 250, 800, 520], 23, 0.8);
    } },
    { kind: "layer", id: "front", p: 0.8, rect: [-1100, -300, 2200, 1900], paint: (c, L, l) => {
      // ground: packed earth square
      c.fillStyle = L.ground; c.fillRect(-1100, 640, 2200, 1000);
      P.hill(c, L, 2200, 1600, (x) => 660 + 6 * Math.sin(x * 0.02), 71, { tex: 0.9, flowers: 60 });
      P.path(c, L, -60, 1600, 900, 40, 650, 160, 60, 72);
      P.cottage(c, L, -560, 700, 380, 300, 73, { roof: "#c4553f", night: night(l), side: 1, flowers: true });
      P.cottage(c, L, 620, 705, 360, 280, 74, { roof: "#5a7fa8", night: night(l), side: -1, flowers: true });
      P.fence(c, L, -340, 760, -100, 720, 5, 70);
      P.bush(c, L, -820, 720, 200, 75); P.bush(c, L, 860, 720, 220, 76);
    } },
    { kind: "dyn", id: "laundry", p: 0.8, draw: (c, e) => { P.laundry(c, e.L, 120, 470, 450, e.t, e.wind, 81); } },
    { kind: "slot", id: "cast", p: 0.8 },
    { kind: "dyn", id: "grassFG", p: 1.15, draw: (c, e) => {
      FX.grass(c, e.L, -800, 800, 900, 1060, 260, [40, 120], e.t, e.wind, e.windDir, 91);
      if (night(e.light)) FX.fireflies(c, e.t, 10, [-600, 300, 600, 900], 29, 1);
    } },
  ],
};

// ============================================================================================== CAMINO
// The walk: path through the still grass toward the hill with the old tree, afternoon light.
const camino: Scene = {
  id: "camino",
  items: [
    { kind: "layer", id: "sky", p: 0.05, rect: [-800, -1100, 1600, 1600], paint: (c, L) => {
      P.sky(c, L, [-800, -1100, 1600, 1600], 330);
      P.sunDisc(c, L, 520, -60, 30);
      P.cumulus(c, L, -320, -320, 700, 400, 301); P.cumulus(c, L, 300, -40, 480, 240, 302); P.cumulus(c, L, -60, 120, 320, 110, 303);
    } },
    { kind: "layer", id: "mount", p: 0.15, rect: [-800, -100, 1600, 800], paint: (c, L) => { P.mountains(c, L, 1600, 300, 190, 17); } },
    { kind: "layer", id: "treeHill", p: 0.35, rect: [-1000, -900, 2000, 1800], paint: (c, L) => {
      const crest = (x: number) => 420 - 300 * Math.exp(-Math.pow((x - 150) / 520, 2)) + 10 * fbm1(x * 0.01, 4);
      P.hill(c, L, 2000, 900, crest, 33, { tex: 0.8 });
      P.tree(c, L, 150, crest(150) + 6, 260, 77);
    } },
    { kind: "layer", id: "field", p: 0.7, rect: [-1300, -100, 2600, 1800], paint: (c, L) => {
      P.hill(c, L, 2600, 1700, (x) => 560 + 25 * Math.sin(x * 0.003) + 10 * fbm1(x * 0.02, 8), 35, { flowers: 200, tex: 1.1 });
      P.path(c, L, -300, 1700, 700, 260, 575, 60, -160, 36);
      for (let i = 0; i < 6; i++) P.bush(c, L, -1200 + i * 470, 600 + (i % 2) * 40, 150, 340 + i);
    } },
    { kind: "slot", id: "cast", p: 0.85 },
    { kind: "dyn", id: "grassFG", p: 1.2, draw: (c, e) => {
      FX.grass(c, e.L, -1300, 1300, 880, 1080, 700, [90, 220], e.t, e.wind, e.windDir, 41);
      FX.motes(c, e.t, 40, [-600, -400, 600, 700], e.L.sun.color, 5, 0.7);
    } },
  ],
};

// ============================================================================================== CIMA
// The hilltop at sunset: a huge sky, the sun on the horizon, the valley below, one bush, Lía.
const cima: Scene = {
  id: "cima",
  items: [
    { kind: "layer", id: "sky", p: 0.05, rect: [-800, -1300, 1600, 2000], paint: (c, L) => {
      P.sky(c, L, [-800, -1300, 1600, 2000], 300);
      P.sunDisc(c, L, 60, 250, 60);
      P.cumulus(c, L, -380, -420, 760, 460, 401); P.cumulus(c, L, 420, -120, 560, 300, 402); P.cumulus(c, L, -480, 120, 420, 160, 403);
      P.cumulus(c, L, 360, 200, 360, 110, 404);
      P.streaks(c, L, -820, 1600, 7, 405); P.streaks(c, L, 30, 1600, 5, 406);
    } },
    { kind: "layer", id: "valley", p: 0.15, rect: [-800, 100, 1600, 800], paint: (c, L) => {
      P.mountains(c, L, 1600, 330, 120, 27, mix(L.far, L.haze, 0.45), mix(L.farShade, L.haze, 0.4), 0.9);
      P.mountains(c, L, 1600, 400, 90, 28);
      P.hill(c, L, 1600, 900, (x) => 430 + 18 * Math.sin(x * 0.006), 29, { tex: 0.5, dark: 0.25 });
    } },
    { kind: "layer", id: "top", p: 0.8, rect: [-1100, 0, 2200, 1700], paint: (c, L) => {
      const crest = (x: number) => 600 + 0.00028 * x * x + 8 * fbm1(x * 0.01, 6);
      P.hill(c, L, 2200, 1700, crest, 47, { flowers: 140 });
      P.bush(c, L, -640, crest(-640) + 6, 220, 48);
      P.bush(c, L, 760, crest(760) + 10, 260, 49);
    } },
    { kind: "dyn", id: "rays", p: 0.05, draw: (c, e) => { FX.rays(c, e.L, 60, 250, e.t, 0.9); } },
    { kind: "slot", id: "cast", p: 0.8 },
    { kind: "dyn", id: "grassMid", p: 0.8, draw: (c, e) => { FX.grass(c, e.L, -1000, 1000, 600, 760, 520, [30, 70], e.t, e.wind, e.windDir, 57); } },
    { kind: "dyn", id: "grassFG", p: 1.0, draw: (c, e) => {
      FX.grass(c, e.L, -1000, 1000, 820, 1100, 560, [110, 240], e.t, e.wind, e.windDir, 58);
      FX.motes(c, e.t, 50, [-600, -300, 600, 800], "#fff0c0", 9, 0.8);
    } },
  ],
};

// ============================================================================================== VENTANA
// Night, outside Lía's window: warm room behind her, the jar on the sill, moonlit wall, fireflies.
const ventana: Scene = {
  id: "ventana",
  items: [
    { kind: "layer", id: "room", p: 0.9, rect: [-700, -1100, 1400, 2200], paint: (c, L) => {
      // warm lamplit interior seen through the window
      const g = c.createRadialGradient(-120, -200, 40, -120, -200, 900);
      g.addColorStop(0, "#ffd9a0"); g.addColorStop(0.5, "#c98a5e"); g.addColorStop(1, "#5a3a3e");
      c.fillStyle = g; c.fillRect(-700, -1100, 1400, 2200);
      c.fillStyle = "rgba(90,50,40,.5)"; c.fillRect(-700, 120, 1400, 30); // shelf
      for (let i = 0; i < 9; i++) { c.fillStyle = ["#a6533f", "#5f7f9f", "#d9b25a", "#7a9a5a"][i % 4]; c.fillRect(-520 + i * 52, 30, 36, 90 - (i % 3) * 18); }
      c.fillStyle = "rgba(255,230,170,.9)"; c.beginPath(); c.arc(-120, -320, 26, 0, Math.PI * 2); c.fill(); // lamp
    } },
    { kind: "slot", id: "cast", p: 1.0 },
    { kind: "layer", id: "wall", p: 1.0, rect: [-900, -1500, 1800, 3000], paint: (c, L) => {
      // moonlit plaster wall with a window opening (the hole is cut out so the room + Lía show through)
      c.fillStyle = L.wall; c.fillRect(-900, -1500, 1800, 3000);
      const g = c.createLinearGradient(-900, 0, 900, 0); g.addColorStop(0, alpha(L.wallShade, 0.8)); g.addColorStop(1, alpha(L.wallShade, 0));
      c.fillStyle = g; c.fillRect(-900, -1500, 1800, 3000);
      // warm light spilling on the wall around the window (before the hole is cut)
      const w = c.createRadialGradient(0, -100, 300, 0, -100, 900); w.addColorStop(0, "rgba(255,200,120,.35)"); w.addColorStop(1, "rgba(255,200,120,0)");
      c.globalCompositeOperation = "screen"; c.fillStyle = w; c.fillRect(-900, -1100, 1800, 2000);
      c.globalCompositeOperation = "destination-out"; c.fillStyle = "#000"; c.fillRect(-330, -560, 660, 880); c.globalCompositeOperation = "source-over";
      // window frame, open shutters, sill, flower box
      c.strokeStyle = L.wood; c.lineWidth = 34; c.strokeRect(-347, -577, 694, 914);
      c.fillStyle = mix(L.wood, "#4f6f8a", 0.5);
      c.fillRect(-720, -560, 330, 880); c.fillRect(390, -560, 330, 880);
      c.strokeStyle = alpha(L.line, 0.6); c.lineWidth = 6;
      for (const x0 of [-720, 390]) for (let y = -520; y < 300; y += 70) { c.beginPath(); c.moveTo(x0 + 20, y); c.lineTo(x0 + 310, y); c.stroke(); }
      c.fillStyle = shade(L.wood, 1.1); c.fillRect(-400, 320, 800, 44); // sill
      c.fillStyle = shade(L.wood, 0.75); c.fillRect(-400, 364, 800, 18);
      // flower box under the sill
      c.fillStyle = shade(L.wood, 0.9); c.fillRect(-360, 400, 720, 90);
      for (let i = 0; i < 14; i++) P.clump(c, L, -330 + i * 50, 400 + (i % 2) * 8, 34, 600 + i, 1, 0);
      for (let i = 0; i < 22; i++) { c.fillStyle = i % 3 ? "#e8707a" : "#f6e9b0"; c.beginPath(); c.arc(-340 + i * 32, 380 + (i % 4) * 9, 9, 0, Math.PI * 2); c.fill(); }
    } },
    { kind: "dyn", id: "fx", p: 1.05, draw: (c, e) => { FX.fireflies(c, e.t, 16, [-540, -900, 540, 900], 33, 1); } },
  ],
};

export const SCENES: Record<string, Scene> = { colina, pueblo, camino, cima, ventana };

// ---------------------------------------------------------------------------------------------- cache
// key = scene | layer | style | light | resolution | blur | boil variant. Painted once, stylized once, blurred once.
const CACHE = new Map<string, HTMLCanvasElement>();
const ORDER: string[] = [];
function put(key: string, c: HTMLCanvasElement) { CACHE.set(key, c); ORDER.push(key); while (ORDER.length > 30) CACHE.delete(ORDER.shift()!); }
export function layerCanvas(scene: string, it: Extract<Item, { kind: "layer" }>, light: LightName, k: number, blur: number, variant = 0) {
  const base = `${scene}|${it.id}|${getStyle()}|${light}|${k.toFixed(3)}|${variant}`;
  const key = `${base}|${blur.toFixed(1)}`;
  const hit = CACHE.get(key);
  if (hit) return hit;
  let c = CACHE.get(`${base}|0.0`);
  if (!c) {
    const [x, y, w, h] = it.rect;
    c = canvas(w * k, h * k);
    const ctx = c.getContext("2d")!;
    ctx.setTransform(k, 0, 0, k, -x * k, -y * k);
    it.paint(ctx, getLook(light), light);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    c = stylizeLayer(c, scene, it.id, k, variant);
    put(`${base}|0.0`, c);
  }
  if (blur > 0) { c = blurCanvas(c, blur * k); put(key, c); }
  return c;
}
