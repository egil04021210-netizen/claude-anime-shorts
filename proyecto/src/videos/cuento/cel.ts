// Cel-animation characters drawn with Canvas2D, retro-anime style:
// - thin warm-brown line (never black), constant width on screen
// - flat base colour + ONE hard-edged shadow tone on the side away from the light (the "cel" shadow), + rim light at
//   golden hour / night, + a hair highlight band
// - big eyes with two highlights, small nose and mouth, hatched blush
// Character design units: standing height 1000, origin at the feet (y up is negative). Poses are plain numbers so the
// story can key them; draw on twos (story.ts passes time quantized to 2 frames) for the cel look.
import { Look } from "./look";
import { hex, rgb, mix, alpha, clamp, lerp, noise1 } from "./rand";
import { charStyle, onStyle, brushTile } from "./style";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

export type Expr = "neutral" | "smile" | "determined" | "surprised" | "tired" | "wonder" | "sad" | "closed";
export type Pose = {
  turn?: number;            // -1..1: 3/4 turn of the head and body (+ = looks toward screen right)
  walk?: number;            // walk-cycle phase in cycles (undefined = not walking)
  sit?: boolean;            // sitting on the ground, knees up
  armL?: [number, number];  // [shoulder, elbow] angles (rad) of the arm on screen-left; 0 = hanging down, + = outward
  armR?: [number, number];
  lookX?: number; lookY?: number; // eye direction -1..1
  headTilt?: number;        // rad
  headUp?: number;          // -1..1 raise chin (look up)
  expr?: Expr;
  blink?: number;           // 0 open .. 1 closed
  mouth?: number;           // 0 closed .. 1 open (surprise / talking)
  wind?: number;            // 0..1 strength (hair, dress)
  windDir?: number;         // +1 blows toward screen right
  t?: number;               // seconds (hair flutter)
  jar?: "" | "closed" | "open"; jarGlow?: number; jarHand?: "both" | "R";
  breath?: number;          // idle breathing phase
};

const LIA0 = {
  skin: "#f6d9c2", skinSh: "#e2b2a0", hair: "#5b3026", hairHi: "#8a5241",
  blouse: "#fbf6ea", dress: "#4f8fa8", dressTrim: "#2f6077", scarf: "#cf4b3f", socks: "#fbf8ef", boots: "#7a4b33",
  clip: "#f0c84a", iris: "#6a3a28", irisDeep: "#3a1d17",
};
export const LIA: typeof LIA0 = { ...LIA0 };
onStyle(() => Object.assign(LIA, LIA0, charStyle().colors)); // costume colours follow the style

/** approximate bounding box of a path function (records the coordinates it passes to the context) */
function bbox(ctx: Ctx, path: () => void) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x: number, y: number) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  const c = ctx as any;
  const saved: Record<string, any> = {};
  const rec: Record<string, (...a: number[]) => void> = {
    moveTo: (x, y) => add(x, y), lineTo: (x, y) => add(x, y),
    quadraticCurveTo: (a, b, x, y) => { add(a, b); add(x, y); },
    bezierCurveTo: (a, b, c2, d, x, y) => { add(a, b); add(c2, d); add(x, y); },
    ellipse: (x, y, rx, ry) => { add(x - rx, y - ry); add(x + rx, y + ry); },
    arc: (x, y, r) => { add(x - r, y - r); add(x + r, y + r); },
    roundRect: (x, y, w, h) => { add(x, y); add(x + w, y + h); },
    rect: (x, y, w, h) => { add(x, y); add(x + w, y + h); },
    closePath: () => {},
  };
  for (const k of Object.keys(rec)) { saved[k] = c[k]; c[k] = rec[k]; }
  try { path(); } finally { for (const k of Object.keys(rec)) delete c[k]; }
  return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
}

// ---------------------------------------------------------------------------------------------- colour helpers
const mul = (c: string, m: string) => { const a = hex(c), b = hex(m); return rgb(a[0] * b[0] / 255, a[1] * b[1] / 255, a[2] * b[2] / 255); };
const toHexs = (c: string) => { const m = c.match(/\d+(\.\d+)?/g); return m ? "#" + m.slice(0, 3).map((v) => Math.round(+v).toString(16).padStart(2, "0")).join("") : c; };
export function litC(L: Look, base: string) { return toHexs(mul(base, L.celLight)); }
export function shC(L: Look, base: string) { return toHexs(mix(mul(base, L.celShadow), mul(base, L.celShadow), 0)); }

/**
 * Cel-shade a shape. `path` must add sub-paths only (no beginPath). Light comes from `ld` (+1 right, -1 left).
 * off = width of the shadow crescent in design units. rim = rim-light width (0 = none).
 */
export function cel(ctx: Ctx, L: Look, path: () => void, base: string, ld: number, off: number, lw: number, rim = 0, line = true) {
  const CS = charStyle();
  const lit = litC(L, base), sh = shC(L, base);
  ctx.beginPath(); path();
  ctx.fillStyle = lit; ctx.fill();
  ctx.save(); ctx.clip();
  if (CS.shadow === "planes") {
    // cubist planes: the shape is cut by straight lines through its centre into a lit, a shadow and a pale facet
    const b = bbox(ctx, path);
    const R = Math.max(b.w, b.h) * 2 + 10;
    const t = -ld * 0.35 + Math.PI / 2;           // near-vertical cut, leaning with the light
    const nx = Math.cos(t), ny = Math.sin(t);
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.moveTo(b.cx + nx * R, b.cy + ny * R); ctx.lineTo(b.cx - nx * R, b.cy - ny * R);
    ctx.lineTo(b.cx - nx * R - ld * R, b.cy - ny * R); ctx.lineTo(b.cx + nx * R - ld * R, b.cy + ny * R); ctx.closePath(); ctx.fill();
    if (b.w > 40) { // a pale wedge on the lit side
      ctx.fillStyle = alpha(toHexs(mix(lit, "#ffffff", 0.35)), 0.8);
      ctx.beginPath(); ctx.moveTo(b.cx + ld * b.w * 0.1, b.y0 - 5); ctx.lineTo(b.cx + ld * b.w * 0.6, b.y0 - 5); ctx.lineTo(b.cx + ld * b.w * 0.15, b.cy + b.h * 0.15); ctx.closePath(); ctx.fill();
    }
  } else {
    // shadow = shape minus (shape shifted toward the light)
    ctx.beginPath(); ctx.rect(-5000, -5000, 10000, 10000);
    ctx.save(); ctx.translate(ld * off, -off * 0.45); path(); ctx.restore();
    ctx.fillStyle = sh; ctx.fill("evenodd");
    if (rim > 0) { // rim = shape minus (shape shifted away from the light)
      ctx.beginPath(); ctx.rect(-5000, -5000, 10000, 10000);
      ctx.save(); ctx.translate(-ld * rim, rim * 0.3); path(); ctx.restore();
      ctx.fillStyle = alpha(toHexs(mix(lit, L.rim, 0.7)), 0.9); ctx.fill("evenodd");
    }
    if (CS.shadow === "brush") { // van gogh: visible brush strokes in every fill
      const a = Math.abs(ctx.getTransform().a) || 1;
      const pat = ctx.createPattern(brushTile(), "repeat")!;
      pat.setTransform(new DOMMatrix().scale(2.2 / a));
      ctx.fillStyle = pat; ctx.globalAlpha = 0.85;
      ctx.fillRect(-5000, -5000, 10000, 10000); ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
  if (line) { ctx.beginPath(); path(); ctx.lineWidth = lw; ctx.strokeStyle = L.line; ctx.lineJoin = "round"; ctx.stroke(); }
}

/** a two-segment limb drawn as outlined round strokes; returns the hand position */
function limb(ctx: Ctx, L: Look, x: number, y: number, a1: number, l1: number, a2: number, l2: number, w1: number, w2: number,
  col: string, lw: number, ld: number, side: number): [number, number] {
  const ex = x + Math.sin(a1) * l1 * side, ey = y + Math.cos(a1) * l1;
  const hx = ex + Math.sin(a1 + a2) * l2 * side, hy = ey + Math.cos(a1 + a2) * l2;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.strokeStyle = L.line;
  ctx.lineWidth = w1 + lw * 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.lineWidth = w2 + lw * 2; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.strokeStyle = litC(L, col);
  ctx.lineWidth = w1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.lineWidth = w2; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
  // shadow side stripe
  ctx.strokeStyle = shC(L, col); ctx.lineWidth = Math.min(w1, w2) * 0.3;
  const o = -ld * w2 * 0.33;
  ctx.beginPath(); ctx.moveTo(x + o, y); ctx.lineTo(ex + o, ey); ctx.lineTo(hx + o, hy); ctx.stroke();
  return [hx, hy];
}

function hand(ctx: Ctx, L: Look, x: number, y: number, r: number, lw: number, ld: number) {
  cel(ctx, L, () => { ctx.moveTo(x + r, y); ctx.ellipse(x, y, r, r * 1.1, 0, 0, TAU); }, LIA.skin, ld, r * 0.35, lw);
}

// ---------------------------------------------------------------------------------------------- the jar
export function jar(ctx: Ctx, L: Look, x: number, y: number, s: number, state: "closed" | "open", glowA: number, lw: number, t: number) {
  // y = bottom of the jar; s = height
  const w = s * 0.72;
  if (glowA > 0) {
    const g = ctx.createRadialGradient(x, y - s * 0.5, 0, x, y - s * 0.5, s * 2.4);
    g.addColorStop(0, `rgba(230,250,255,${(0.75 * glowA).toFixed(3)})`);
    g.addColorStop(0.3, `rgba(170,225,255,${(0.35 * glowA).toFixed(3)})`);
    g.addColorStop(1, "rgba(150,210,255,0)");
    ctx.fillStyle = g; ctx.fillRect(x - s * 2.4, y - s * 2.9, s * 4.8, s * 4.8);
  }
  const body = () => { ctx.roundRect(x - w / 2, y - s * 0.86, w, s * 0.86, w * 0.2); };
  ctx.beginPath(); body();
  ctx.fillStyle = `rgba(205,232,240,${0.35 + 0.3 * glowA})`; ctx.fill();
  // wind swirl inside when glowing
  if (glowA > 0) {
    ctx.save(); ctx.beginPath(); body(); ctx.clip();
    ctx.strokeStyle = `rgba(255,255,255,${(0.8 * glowA).toFixed(3)})`; ctx.lineWidth = lw * 1.1; ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      const ph = t * 2.2 + i * 2.1;
      ctx.beginPath();
      for (let k = 0; k <= 20; k++) {
        const u = k / 20, a = ph + u * 5;
        const px = x + Math.cos(a) * w * 0.32 * (1 - u * 0.4), py = y - s * 0.12 - u * s * 0.62 + Math.sin(a) * s * 0.05;
        k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  // glass highlights
  ctx.fillStyle = "rgba(255,255,255,.75)";
  ctx.beginPath(); ctx.roundRect(x - w * 0.36, y - s * 0.74, w * 0.1, s * 0.55, w * 0.05); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.45)";
  ctx.beginPath(); ctx.roundRect(x + w * 0.22, y - s * 0.7, w * 0.05, s * 0.3, w * 0.03); ctx.fill();
  ctx.beginPath(); body(); ctx.strokeStyle = L.line; ctx.lineWidth = lw; ctx.stroke();
  // neck + cork
  ctx.fillStyle = `rgba(205,232,240,.6)`;
  ctx.beginPath(); ctx.roundRect(x - w * 0.36, y - s * 0.98, w * 0.72, s * 0.14, w * 0.05); ctx.fill(); ctx.stroke();
  if (state === "closed") cel(ctx, L, () => { ctx.roundRect(x - w * 0.3, y - s * 1.14, w * 0.6, s * 0.18, w * 0.06); }, "#b98552", 1, w * 0.1, lw);
}

// ---------------------------------------------------------------------------------------------- Lía
/**
 * Draw Lía. ctx must be translated to her feet and scaled so 1 unit = 1 design unit; `px` = screen pixels per unit
 * (keeps the line ~2.4-4 px on screen at any size). ld = light side (+1 = light from screen right).
 */
export function drawLia(ctx: Ctx, L: Look, p: Pose, ld: number, px: number) {
  const CS = charStyle();
  const lw = clamp(1.6 + 1.6 * px, 2.0, 4.2) * CS.lineMul / px;
  const t = p.t ?? 0, wind = p.wind ?? 0, wd = p.windDir ?? 1, turn = p.turn ?? 0;
  const rimW = L.grade.halation > 0.3 ? 7 : 0;
  const walking = p.walk !== undefined;
  const ph = (p.walk ?? 0) * TAU;
  const bob = walking ? -Math.abs(Math.sin(ph)) * 14 : Math.sin((p.breath ?? t) * 2.4) * 3;
  const sit = !!p.sit;
  const hipY = -430;                         // top of the legs
  const lift = sit ? 395 : 0;                // kneeling: the upper body drops, the skirt spreads on the ground
  const B = (y: number) => y + lift + bob;    // body y with sitting + bob
  const sway = (amt: number, y: number, i = 0) => wd * wind * amt * (0.75 + 0.25 * Math.sin(t * 11 + i * 1.7 + y * 0.01));

  // ------------------------------------------------------------------ contact shadow
  ctx.fillStyle = alpha(L.line, 0.22);
  ctx.beginPath(); ctx.ellipse(0, 4, sit ? 190 : 120, 22, 0, 0, TAU); ctx.fill();

  const hx = turn * 14, hy = B(-858); // head centre
  const HW = 214, HH = 236;

  // ------------------------------------------------------------------ back hair
  const backHair = () => {
    const pts: [number, number, number][] = [ // x, y, wind weight
      [hx - HW * 0.56, hy + HH * 0.36, 1], [hx - HW * 0.48, hy + HH * 0.28, 0.85], [hx - HW * 0.6, hy + HH * 0.05, 0.6],
      [hx - HW * 0.6, hy - HH * 0.25, 0.3], [hx - HW * 0.35, hy - HH * 0.58, 0.1], [hx + HW * 0.05, hy - HH * 0.66, 0.05],
      [hx + HW * 0.42, hy - HH * 0.55, 0.1], [hx + HW * 0.62, hy - HH * 0.22, 0.3], [hx + HW * 0.62, hy + HH * 0.08, 0.6],
      [hx + HW * 0.5, hy + HH * 0.28, 0.85], [hx + HW * 0.58, hy + HH * 0.38, 1], [hx + HW * 0.3, hy + HH * 0.3, 0.8],
      [hx, hy + HH * 0.34, 0.7], [hx - HW * 0.3, hy + HH * 0.3, 0.8],
    ];
    const q = pts.map(([x, y, w], i) => [x + sway(HW * 0.32 * w, y, i), y - wind * w * 18 * Math.abs(Math.sin(t * 7 + i))]);
    ctx.moveTo(q[0][0], q[0][1]);
    for (let i = 0; i < q.length; i++) {
      const a = q[i], b = q[(i + 1) % q.length];
      ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
    ctx.closePath();
  };
  cel(ctx, L, backHair, LIA.hair, ld, 26, lw, rimW);

  // ------------------------------------------------------------------ legs
  const legW = 56;
  const leg = (side: number) => {
    const x0 = side * 44;
    if (sit) { // kneeling: only the boot tips peek out under the spread skirt
      cel(ctx, L, () => { ctx.ellipse(side * 150, -14, 46, 24, side * 0.2, 0, TAU); }, LIA.boots, ld, 10, lw);
      return;
    }
    const swing = walking ? Math.sin(ph + (side > 0 ? 0 : Math.PI)) : 0;
    const liftY = walking ? Math.max(0, swing) * 46 : 0;
    const kneeBend = walking ? Math.max(0, swing) * 26 : 0;
    const fx = x0 + side * 4, fy = -liftY;
    const kx = x0 + side * (6 + kneeBend * 0.2), ky = B(-215) - liftY * 0.5;
    ctx.lineCap = "round";
    ctx.strokeStyle = L.line; ctx.lineWidth = legW + lw * 2;
    ctx.beginPath(); ctx.moveTo(x0, B(hipY)); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy - 40); ctx.stroke();
    ctx.strokeStyle = litC(L, LIA.skin); ctx.lineWidth = legW;
    ctx.beginPath(); ctx.moveTo(x0, B(hipY)); ctx.lineTo(kx, ky); ctx.stroke();
    ctx.strokeStyle = litC(L, LIA.socks); ctx.lineWidth = legW;
    ctx.beginPath(); ctx.moveTo(kx, ky + 20); ctx.lineTo(fx, fy - 40); ctx.stroke();
    ctx.strokeStyle = shC(L, LIA.skin); ctx.lineWidth = legW * 0.3;
    ctx.beginPath(); ctx.moveTo(x0 - ld * 12, B(hipY)); ctx.lineTo(kx - ld * 12, ky); ctx.stroke();
    ctx.strokeStyle = shC(L, LIA.socks);
    ctx.beginPath(); ctx.moveTo(kx - ld * 12, ky + 20); ctx.lineTo(fx - ld * 12, fy - 40); ctx.stroke();
    // boot
    cel(ctx, L, () => { ctx.moveTo(fx - 30, fy - 62); ctx.lineTo(fx + 26, fy - 62); ctx.quadraticCurveTo(fx + 36 + side * 10, fy - 10, fx + side * 16 + 10, fy); ctx.lineTo(fx - 36 + side * 10, fy); ctx.quadraticCurveTo(fx - 38, fy - 30, fx - 30, fy - 62); ctx.closePath(); },
      LIA.boots, ld, 12, lw);
  };
  if (!sit) { leg(-1); leg(1); }

  // ------------------------------------------------------------------ dress (pinafore over blouse)
  const hemY = sit ? -8 : B(-405), hemW = (sit ? 250 : 172) + wind * 20;
  const dress = () => {
    const hs = (i: number) => sway(60, hemY, i);
    ctx.moveTo(-74, B(-758));
    ctx.lineTo(74, B(-758));
    ctx.quadraticCurveTo(92, B(-640), 98, B(-600));
    ctx.quadraticCurveTo(hemW * (sit ? 0.55 : 0.9) + hs(1) * 0.6, sit ? B(-500) : B(-480), hemW + hs(2), hemY);
    // wavy hem
    const n = 6;
    for (let i = n; i >= 0; i--) {
      const x = -hemW + (2 * hemW * i) / n + hs(i) * (0.4 + 0.6 * Math.abs(i / n - 0.5) * 2);
      const y = hemY + (i % 2 ? 10 : -4) + wind * Math.sin(t * 10 + i) * 6;
      ctx.lineTo(x, y);
    }
    ctx.quadraticCurveTo(-hemW * (sit ? 0.55 : 0.9) + hs(5) * 0.6, sit ? B(-500) : B(-480), -98, B(-600));
    ctx.quadraticCurveTo(-92, B(-640), -74, B(-758));
    ctx.closePath();
  };
  // blouse torso under the straps
  cel(ctx, L, () => { ctx.roundRect(-82, B(-770), 164, 175, 40); }, LIA.blouse, ld, 18, lw, rimW);
  cel(ctx, L, dress, LIA.dress, ld, 34, lw, rimW);
  // dress folds
  ctx.strokeStyle = alpha(shC(L, LIA.dress), 0.9); ctx.lineWidth = lw * 1.2; ctx.lineCap = "round";
  for (const fx of [-60, 10, 70]) { ctx.beginPath(); ctx.moveTo(fx * 0.6, B(-560)); ctx.quadraticCurveTo(fx * 0.9 + sway(20, 0), B(-480), fx * 1.25 + sway(40, 0), hemY - 6); ctx.stroke(); }
  // trim + pocket
  ctx.strokeStyle = litC(L, LIA.dressTrim); ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(-hemW + 12 + sway(60, hemY, 0) * 0.5, hemY - 18); ctx.lineTo(hemW - 12 + sway(60, hemY, 6) * 0.5, hemY - 18); ctx.stroke();
  cel(ctx, L, () => { ctx.roundRect(22, B(-560), 52, 44, 10); }, LIA.dressTrim, ld, 8, lw);
  // straps over the blouse
  ctx.strokeStyle = litC(L, LIA.dress); ctx.lineWidth = 22;
  ctx.beginPath(); ctx.moveTo(-50, B(-758)); ctx.lineTo(-56, B(-786)); ctx.moveTo(50, B(-758)); ctx.lineTo(56, B(-786)); ctx.stroke();

  if (sit) { leg(-1); leg(1); }

  // ------------------------------------------------------------------ arms (over the dress)
  const shY = B(-742);
  const armL = p.armL ?? [0.12, 0.15], armR = p.armR ?? [0.12, 0.15];
  const wSwing = walking ? Math.sin(ph) * 0.35 : 0;
  const drawArm = (side: number, a: [number, number]) => {
    const sx = side * 82;
    const a1 = a[0] + (walking ? side * wSwing * 0.5 : 0);
    const [hxx, hyy] = limb(ctx, L, sx, shY + 22, a1, 150, a[1], 140, 40, 34, LIA.skin, lw, ld, side);
    hand(ctx, L, hxx, hyy, 22, lw, ld);
    // puff sleeve
    cel(ctx, L, () => { ctx.ellipse(sx + side * 6 + Math.sin(a1) * 34 * side, shY + 36, 38, 44, -side * a1 * 0.8, 0, TAU); }, LIA.blouse, ld, 10, lw, rimW * 0.7);
    return [hxx, hyy];
  };
  const handL = drawArm(-1, armL);
  const handR = drawArm(1, armR);

  // ------------------------------------------------------------------ neck, collar, scarf
  cel(ctx, L, () => { ctx.roundRect(hx * 0.5 - 30, B(-800), 60, 70, 14); }, LIA.skin, ld, 14, lw);
  ctx.fillStyle = shC(L, LIA.skin); ctx.beginPath(); ctx.ellipse(hx * 0.6, B(-762), 32, 14, 0, 0, Math.PI); ctx.fill();
  cel(ctx, L, () => { // peter-pan collar
    ctx.moveTo(-6, B(-776)); ctx.quadraticCurveTo(-60, B(-788), -72, B(-752)); ctx.quadraticCurveTo(-36, B(-730), -6, B(-750)); ctx.closePath();
    ctx.moveTo(6, B(-776)); ctx.quadraticCurveTo(60, B(-788), 72, B(-752)); ctx.quadraticCurveTo(36, B(-730), 6, B(-750)); ctx.closePath();
  }, LIA.blouse, ld, 8, lw, rimW * 0.5);
  cel(ctx, L, () => { // scarf bow, ends flutter in the wind
    ctx.ellipse(0, B(-752), 16, 14, 0, 0, TAU);
    const e1 = sway(50, 0, 1), e2 = sway(55, 0, 2);
    ctx.moveTo(-6, B(-742)); ctx.lineTo(-26 + e1, B(-690) - wind * 20); ctx.lineTo(-6 + e1, B(-694) - wind * 18); ctx.closePath();
    ctx.moveTo(6, B(-742)); ctx.lineTo(28 + e2, B(-688) - wind * 24); ctx.lineTo(10 + e2, B(-686) - wind * 20); ctx.closePath();
  }, LIA.scarf, ld, 6, lw);

  // ------------------------------------------------------------------ jar in the hands
  if (p.jar) {
    const both = (p.jarHand ?? "both") === "both";
    const jx = both ? (handL[0] + handR[0]) / 2 : handR[0], jy = both ? (handL[1] + handR[1]) / 2 + 52 : handR[1] + 50;
    jar(ctx, L, jx, jy, 128, p.jar === "open" ? "open" : "closed", p.jarGlow ?? 0, lw, t);
    if (both) { hand(ctx, L, handL[0] + 6, handL[1] + 4, 22, lw, ld); hand(ctx, L, handR[0] - 6, handR[1] + 4, 22, lw, ld); }
    else hand(ctx, L, handR[0] - 4, handR[1] + 6, 22, lw, ld);
  }

  // ------------------------------------------------------------------ head
  ctx.save();
  ctx.translate(hx, hy + 60); ctx.rotate(p.headTilt ?? 0); ctx.translate(-hx, -(hy + 60));
  const up = p.headUp ?? 0;
  const fy = hy - up * 16; // features move up when looking up
  const headPath = () => {
    const tx = turn * 22;
    ctx.moveTo(hx - HW / 2, hy);
    ctx.bezierCurveTo(hx - HW / 2, hy - HH * 0.66, hx + HW / 2, hy - HH * 0.66, hx + HW / 2, hy);
    ctx.bezierCurveTo(hx + HW / 2, hy + HH * 0.26, hx + HW * 0.2 + tx, hy + HH * (0.47 - up * 0.04), hx + tx, hy + HH * (0.5 - up * 0.04));
    ctx.bezierCurveTo(hx - HW * 0.2 + tx, hy + HH * (0.47 - up * 0.04), hx - HW / 2, hy + HH * 0.26, hx - HW / 2, hy);
    ctx.closePath();
  };
  cel(ctx, L, headPath, LIA.skin, ld, 24, lw, rimW * 0.8);

  // eyes
  const ex = HW * 0.215, ey = fy + HH * 0.07;
  const expr = p.expr ?? "neutral";
  const blink = clamp(p.blink ?? 0);
  const eye = (side: number) => {
    const far = Math.sign(turn) === -side ? 1 - Math.abs(turn) * 0.35 : 1;
    const cx = hx + side * ex + turn * HW * 0.14, cy = ey;
    const w = 36 * far * (expr === "surprised" ? 1.08 : 1), h = 48 * (expr === "surprised" ? 1.1 : 1);
    const lidDrop = clamp(blink + (expr === "tired" ? 0.42 : 0) + (expr === "determined" ? 0.18 : 0));
    if (lidDrop > 0.85 || expr === "closed" || expr === "smile") {
      ctx.strokeStyle = L.line; ctx.lineWidth = lw * 2.2; ctx.lineCap = "round";
      ctx.beginPath();
      if (expr === "smile") { ctx.moveTo(cx - w, cy + 6); ctx.quadraticCurveTo(cx, cy - h * 0.55, cx + w, cy + 6); }
      else { ctx.moveTo(cx - w, cy + 2); ctx.quadraticCurveTo(cx, cy + h * 0.35, cx + w, cy + 2); }
      ctx.stroke();
      return;
    }
    const top = cy - h * 0.62 + lidDrop * h * 1.0;
    const shape = () => {
      ctx.moveTo(cx - w, cy - h * 0.1);
      ctx.quadraticCurveTo(cx - w * 0.8, top, cx + w * 0.15, top - 2);
      ctx.quadraticCurveTo(cx + w * 0.95, top + 4, cx + w * 1.02, cy - h * 0.05);
      ctx.quadraticCurveTo(cx + w * 0.9, cy + h * 0.62, cx, cy + h * 0.62);
      ctx.quadraticCurveTo(cx - w * 0.92, cy + h * 0.6, cx - w, cy - h * 0.1);
      ctx.closePath();
    };
    ctx.beginPath(); shape(); ctx.fillStyle = "#fffdf8"; ctx.fill();
    ctx.save(); ctx.clip();
    const lx = (p.lookX ?? 0) * w * 0.3 + turn * w * 0.25, ly = (p.lookY ?? 0) * h * 0.22 - up * h * 0.12;
    const ir = expr === "surprised" ? 0.56 : 0.66;
    const g = ctx.createLinearGradient(0, cy - h * 0.5, 0, cy + h * 0.5);
    g.addColorStop(0, LIA.irisDeep); g.addColorStop(0.55, LIA.iris); g.addColorStop(1, mix(LIA.iris, "#c98a5a", 0.5));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx + lx, cy + ly + h * 0.05, w * ir, h * 0.48, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = LIA.irisDeep; ctx.beginPath(); ctx.ellipse(cx + lx, cy + ly + h * 0.06, w * ir * 0.45, h * 0.25, 0, 0, TAU); ctx.fill();
    // lid shadow on the eye white
    ctx.fillStyle = alpha(L.celShadow, 0.55); ctx.beginPath(); ctx.ellipse(cx, top - h * 0.02, w * 1.1, h * 0.18, 0, 0, TAU); ctx.fill();
    // highlights: one big, one small (the retro sparkle); bigger when in wonder
    const hs = expr === "wonder" ? 1.35 : 1;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.ellipse(cx + lx - w * 0.24, cy + ly - h * 0.14, w * 0.2 * hs, h * 0.14 * hs, -0.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + lx + w * 0.22, cy + ly + h * 0.22, w * 0.08 * hs, 0, TAU); ctx.fill();
    ctx.restore();
    // upper lid: thick line with a lash flick at the outer corner
    ctx.strokeStyle = L.line; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.lineWidth = lw * 2.6;
    ctx.beginPath(); ctx.moveTo(cx - w * 1.02, cy - h * 0.06); ctx.quadraticCurveTo(cx - w * 0.8, top, cx + w * 0.15, top - 2); ctx.quadraticCurveTo(cx + w * 0.95, top + 4, cx + w * 1.05, cy - h * 0.06);
    ctx.stroke();
    const oc = side; // outer corner direction
    ctx.lineWidth = lw * 1.6;
    ctx.beginPath(); ctx.moveTo(cx + oc * w * 0.98, cy - h * 0.12); ctx.lineTo(cx + oc * w * 1.28, cy - h * 0.3); ctx.stroke();
    ctx.lineWidth = lw * 0.9;
    ctx.beginPath(); ctx.moveTo(cx - w * 0.3, cy + h * 0.64); ctx.lineTo(cx + w * 0.35, cy + h * 0.62); ctx.stroke();
  };
  if (CS.face === "cubist") {
    // cubist face (the period style, not any particular painting): one eye seen from the front, the other
    // from the side and higher, the nose in profile breaking out of the cheek line, an off-centre mouth
    const sideX = ld; // the profile is turned toward the light
    const closed = blink > 0.6 || expr === "closed" || expr === "smile";
    ctx.lineCap = "round"; ctx.lineJoin = "miter"; ctx.strokeStyle = L.line;
    // frontal almond eye (shadow side)
    const fx1 = hx - sideX * HW * 0.2, fy1 = ey + 6;
    if (closed) { ctx.lineWidth = lw * 1.6; ctx.beginPath(); ctx.moveTo(fx1 - 34, fy1); ctx.quadraticCurveTo(fx1, fy1 + (expr === "smile" ? -20 : 16), fx1 + 34, fy1); ctx.stroke(); }
    else {
      ctx.fillStyle = "#f6efe0"; ctx.lineWidth = lw * 1.4;
      ctx.beginPath(); ctx.moveTo(fx1 - 38, fy1); ctx.quadraticCurveTo(fx1, fy1 - 34, fx1 + 38, fy1); ctx.quadraticCurveTo(fx1, fy1 + 26, fx1 - 38, fy1); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = L.line; ctx.beginPath(); ctx.arc(fx1 + (p.lookX ?? 0) * 10, fy1 - 2 + (p.lookY ?? 0) * 6, expr === "surprised" ? 9 : 12, 0, TAU); ctx.fill();
    }
    // profile eye (lit side, higher): a sideways triangle with a dot
    const fx2 = hx + sideX * HW * 0.22, fy2 = ey - 22;
    ctx.fillStyle = "#f6efe0"; ctx.lineWidth = lw * 1.4;
    ctx.beginPath(); ctx.moveTo(fx2 - sideX * 26, fy2 - 16); ctx.lineTo(fx2 + sideX * 30, fy2); ctx.lineTo(fx2 - sideX * 26, fy2 + (closed ? -12 : 16)); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!closed) { ctx.fillStyle = L.line; ctx.beginPath(); ctx.arc(fx2 + sideX * 4, fy2, 7, 0, TAU); ctx.fill(); }
    // profile nose: a long wedge that leaves the face outline on the lit side
    const n0x = hx + sideX * 8, n0y = ey - 30;
    cel(ctx, L, () => { ctx.moveTo(n0x, n0y); ctx.lineTo(hx + sideX * HW * 0.62, fy + HH * 0.25); ctx.lineTo(hx + sideX * HW * 0.3, fy + HH * 0.3); ctx.closePath(); }, LIA.skin, -ld, 10, lw);
    // mouth: two flat lips, off centre toward the frontal side
    const mx2 = hx - sideX * 14, my2 = fy + HH * 0.37;
    const op = clamp((p.mouth ?? 0) + (expr === "surprised" ? 0.8 : 0) + (expr === "wonder" ? 0.4 : 0));
    ctx.fillStyle = "#a8463f"; ctx.lineWidth = lw * 1.2;
    ctx.beginPath(); ctx.moveTo(mx2 - 26, my2); ctx.lineTo(mx2, my2 - 10 - op * 8); ctx.lineTo(mx2 + 24, my2 - 2); ctx.lineTo(mx2, my2 + 9 + op * 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (expr === "smile" || expr === "wonder") { ctx.beginPath(); ctx.moveTo(mx2 - 26, my2); ctx.lineTo(mx2 + 24, my2 - 2); ctx.stroke(); }
    // one geometric rose cheek
    ctx.fillStyle = "rgba(214,120,100,.55)"; ctx.beginPath(); ctx.arc(hx - sideX * HW * 0.28, fy + HH * 0.26, 20, 0, TAU); ctx.fill();
  } else {
  eye(-1); eye(1);

  // blush (soft + three hatch lines)
  if (CS.blush) for (const side of [-1, 1]) {
    const bx = hx + side * HW * 0.3 + turn * HW * 0.12, by = fy + HH * 0.27;
    ctx.fillStyle = "rgba(240,130,130,.28)"; ctx.beginPath(); ctx.ellipse(bx, by, 26, 11, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = "rgba(220,100,110,.55)"; ctx.lineWidth = lw * 0.8;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(bx + i * 11 - 4, by + 6); ctx.lineTo(bx + i * 11 + 4, by - 6); ctx.stroke(); }
  }
  // nose: a small shadow tick on the shade side
  ctx.strokeStyle = alpha(L.line, 0.75); ctx.lineWidth = lw * 1.1;
  const nx = hx + turn * HW * 0.2, ny = fy + HH * 0.22;
  ctx.beginPath(); ctx.moveTo(nx - ld * 2, ny - 8); ctx.lineTo(nx - ld * 6, ny + 4); ctx.stroke();
  // mouth
  const mx = hx + turn * HW * 0.17, my = fy + HH * 0.35;
  const open = clamp((p.mouth ?? 0) + (expr === "surprised" ? 0.8 : 0) + (expr === "wonder" ? 0.35 : 0));
  ctx.strokeStyle = L.line; ctx.lineWidth = lw * 1.4; ctx.lineCap = "round";
  if (open > 0.15) {
    ctx.fillStyle = "#a8463f"; ctx.beginPath(); ctx.ellipse(mx, my, 10 + 4 * open, 4 + 12 * open, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#e98a80"; ctx.beginPath(); ctx.ellipse(mx, my + 5 * open, 6 * open, 3 * open, 0, 0, TAU); ctx.fill();
  } else {
    ctx.beginPath();
    if (expr === "smile" || expr === "wonder") { ctx.moveTo(mx - 16, my - 3); ctx.quadraticCurveTo(mx, my + 10, mx + 16, my - 3); }
    else if (expr === "sad" || expr === "tired") { ctx.moveTo(mx - 12, my + 3); ctx.quadraticCurveTo(mx, my - 4, mx + 12, my + 3); }
    else if (expr === "determined") { ctx.moveTo(mx - 14, my); ctx.lineTo(mx + 12, my - 1); }
    else { ctx.moveTo(mx - 10, my); ctx.quadraticCurveTo(mx, my + 3, mx + 10, my); }
    ctx.stroke();
  }

  }

  // front hair: bangs + side locks (over the forehead)
  const bangs = () => {
    const y0 = hy - HH * 0.42, yb = fy - HH * 0.03 - up * 4;
    const locks = 7;
    const L0 = hx - HW * 0.56, R0 = hx + HW * 0.56;
    ctx.moveTo(L0, hy + HH * 0.32 + sway(14, 0, 9));
    ctx.quadraticCurveTo(L0 - 8, y0, hx + turn * 10, hy - HH * 0.62);
    ctx.quadraticCurveTo(R0 + 8, y0, R0, hy + HH * 0.32 + sway(14, 0, 10));
    // right side lock down, then the bang points from right to left
    ctx.quadraticCurveTo(R0 - 12, hy, R0 - 26, yb - 6);
    for (let i = locks; i >= 0; i--) {
      const u = i / locks;
      const x = hx - HW * 0.46 + u * HW * 0.92 + turn * 12;
      const tipY = yb + (i % 2 ? 8 : -14) + (i === 3 ? 18 : 0);
      const sw = sway(16, 0, i);
      if (i === locks) continue;
      const midX = x + HW * 0.065;
      ctx.quadraticCurveTo(midX + sw * 0.3, tipY - 40, x + sw, tipY);
    }
    ctx.quadraticCurveTo(L0 + 12, hy, L0, hy + HH * 0.32 + sway(14, 0, 9));
    ctx.closePath();
  };
  cel(ctx, L, bangs, LIA.hair, ld, 20, lw, rimW);
  // hair highlight band (angel ring), clipped to the bangs
  ctx.save(); ctx.beginPath(); bangs(); ctx.clip();
  ctx.strokeStyle = alpha(litC(L, LIA.hairHi), 0.95); ctx.lineWidth = 16;
  ctx.setLineDash([34, 12]);
  ctx.beginPath(); ctx.ellipse(hx + ld * 8, hy - HH * 0.18, HW * 0.42, HH * 0.24, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  // hair clip
  cel(ctx, L, () => { ctx.roundRect(hx + HW * 0.24, hy - HH * 0.3, 46, 14, 6); }, LIA.clip, ld, 4, lw);

  // brows (over the bangs, retro style)
  ctx.strokeStyle = L.line; ctx.lineWidth = lw * 1.5; ctx.lineCap = "round";
  if (CS.face === "cubist") {
    for (const side of [-1, 1]) {
      const bx = hx + side * HW * 0.21, by = ey - 64 - (side === ld ? 22 : 0);
      ctx.beginPath(); ctx.moveTo(bx - 26, by + (expr === "determined" ? side * 8 : 4)); ctx.lineTo(bx + 26, by - (expr === "determined" ? side * 8 : 4)); ctx.stroke();
    }
  } else for (const side of [-1, 1]) {
    const bx = hx + side * ex + turn * HW * 0.14, by = ey - 58;
    const inner = expr === "determined" ? 10 : expr === "sad" || expr === "tired" ? -10 : expr === "surprised" || expr === "wonder" ? -8 : 0;
    ctx.beginPath(); ctx.moveTo(bx - side * 20, by + inner); ctx.quadraticCurveTo(bx, by - 8 - (expr === "surprised" ? 8 : 0), bx + side * 24, by + 2); ctx.stroke();
  }
  ctx.restore();
}

export { lerp, noise1 };
