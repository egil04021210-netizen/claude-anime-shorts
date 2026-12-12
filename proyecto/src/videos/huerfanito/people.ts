// The cast of "El huerfanito", drawn with the same retro-anime cel rules as Lía (../cuento/cel.ts): warm line, flat
// colour + one hard shadow tone, rim light at sunset/night, big eyes with two highlights. Poses are plain numbers.
// Design units: origin at the feet, y up is negative. One drawing function, three people:
//   "nino"  Juanito at three: huge head, little red poncho
//   "joven" Juanito at fifteen: lean, white shirt, red poncho, dark trousers, black hair (white at dawn)
//   "madre" his mother: long dark braid, white blouse, blue shawl (chalina), long dark skirt, pale
import { Look } from "../cuento/look";
import { cel, litC, shC } from "../cuento/cel";
import { charStyle } from "../cuento/style";
import { alpha, clamp, mix } from "../cuento/rand";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

export type Who = "nino" | "joven" | "madre";
export type Expr = "neutral" | "sad" | "cry" | "closed" | "lost" | "soft";
export type PPose = {
  turn?: number;                 // -1..1 3/4 turn (+ = toward screen right)
  walk?: number;                 // walk phase in cycles
  kneel?: boolean;
  sit?: boolean;                 // sitting on the grass, knees up, arms round the knees
  armL?: [number, number]; armR?: [number, number];
  lookX?: number; lookY?: number;
  headTilt?: number; headUp?: number; // headUp < 0 = head bowed
  expr?: Expr; blink?: number; mouth?: number;
  tears?: number;                // 0..1 tear streaks
  wreath?: number;               // 0 none, 1 fresh, 0.5 wilted: the crown of white roses held in both hands
  pale?: number;                 // 0..1 skin toward cold white
  whiteHair?: number;            // 0..1
  wind?: number; t?: number;
  reach?: number;                // 0..1 one arm (R) reaching out
};

const COL = {
  skin: "#f3d3b8", hair: "#2a2026", hairHi: "#6a6a8e",
  shirt: "#f7f1e3", poncho: "#b8343a", ponchoStripe: "#e8b64a", ponchoDark: "#7a2230",
  pants: "#4b3b3a", feet: "#6a4636",
  blouse: "#fbf4e6", shawl: "#3f5f9a", shawlStripe: "#c9d6ee", skirt: "#3a2c46", skirtBand: "#c0504a",
  iris: "#2a1c20", irisDeep: "#0f0a10",
};

const P_ = {
  nino: { headY: -720, HW: 290, HH: 310, shY: -540, shW: 70, hipY: -330, arm: [118, 108], armW: [46, 40], legW: 62, lift: 0 },
  joven: { headY: -885, HW: 158, HH: 178, shY: -760, shW: 96, hipY: -470, arm: [165, 150], armW: [54, 46], legW: 64, lift: 330 },
  madre: { headY: -895, HW: 150, HH: 170, shY: -770, shW: 92, hipY: -480, arm: [160, 145], armW: [52, 44], legW: 52, lift: 330 },
};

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
  ctx.strokeStyle = shC(L, col); ctx.lineWidth = Math.min(w1, w2) * 0.3;
  const o = -ld * w2 * 0.33;
  ctx.beginPath(); ctx.moveTo(x + o, y); ctx.lineTo(ex + o, ey); ctx.lineTo(hx + o, hy); ctx.stroke();
  return [hx, hy];
}

/** the crown of white roses with a purple vine ("corona de blancas rosas y enredadera morada") */
export function wreath(ctx: Ctx, L: Look, x: number, y: number, r: number, fresh: number, lw: number, t = 0) {
  // vine ring
  ctx.lineCap = "round";
  ctx.strokeStyle = L.line; ctx.lineWidth = r * 0.34 + lw * 2;
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.78, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = litC(L, mix("#5d7a3a", "#7a6a40", 1 - fresh)); ctx.lineWidth = r * 0.34;
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.78, 0, 0, TAU); ctx.stroke();
  // purple vine twists
  ctx.strokeStyle = litC(L, mix("#7b4a9a", "#6a5060", 1 - fresh)); ctx.lineWidth = r * 0.07;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * TAU, w = Math.sin(a * 9) * r * 0.13;
    const px = x + Math.cos(a) * (r + w), py = y + Math.sin(a) * (r + w) * 0.78;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.stroke();
  // roses: white, cel-shaded, drooping when wilted
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.3;
    const rx = x + Math.cos(a) * r, ry = y + Math.sin(a) * r * 0.78 + (1 - fresh) * 6;
    const rr = r * (0.2 + 0.04 * Math.sin(i * 2.3)) * (0.75 + 0.25 * fresh);
    const rose = mix("#fffaf2", "#e8dcc0", 1 - fresh);
    cel(ctx, L, () => { ctx.moveTo(rx + rr, ry); ctx.ellipse(rx, ry, rr, rr * 0.86, 0, 0, TAU); }, rose, 1, rr * 0.35, lw);
    ctx.strokeStyle = alpha(L.line, 0.55); ctx.lineWidth = lw * 0.8;
    ctx.beginPath(); ctx.arc(rx, ry, rr * 0.45, 0.4, 4.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(rx + rr * 0.1, ry - rr * 0.05, rr * 0.18, 2, 6); ctx.stroke();
  }
}

/** white rose (single) for petals and the last shot */
export function rose(ctx: Ctx, L: Look, x: number, y: number, rr: number, lw: number, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  cel(ctx, L, () => { ctx.moveTo(rr, 0); ctx.ellipse(0, 0, rr, rr * 0.86, 0, 0, TAU); }, "#fffaf2", 1, rr * 0.35, lw);
  ctx.strokeStyle = alpha(L.line, 0.55); ctx.lineWidth = lw * 0.8;
  ctx.beginPath(); ctx.arc(0, 0, rr * 0.45, 0.4, 4.2); ctx.stroke();
  ctx.beginPath(); ctx.arc(rr * 0.1, -rr * 0.05, rr * 0.18, 2, 6); ctx.stroke();
  ctx.restore();
}

/**
 * Draw a person. ctx translated to the feet and scaled (1 unit = 1 design unit); px = screen px per unit; ld = light side.
 */
export function drawPerson(ctx: Ctx, L: Look, who: Who, p: PPose, ld: number, px: number) {
  const CS = charStyle();
  const D = P_[who];
  const lw = clamp(1.6 + 1.6 * px, 2.0, 4.2) * CS.lineMul / px;
  const t = p.t ?? 0, wind = p.wind ?? 0, turn = p.turn ?? 0;
  const rimW = L.grade.halation > 0.3 ? 6 : 0;
  const walking = p.walk !== undefined;
  const ph = (p.walk ?? 0) * TAU;
  const kneel = !!p.kneel, sit = !!p.sit;
  const bob = walking ? -Math.abs(Math.sin(ph)) * 12 : Math.sin(t * 2.1) * 2.5;
  const lift = kneel ? D.lift : sit ? D.lift + 60 : 0;
  const B = (y: number) => y + lift + bob;
  const sway = (amt: number, i = 0) => wind * amt * (0.75 + 0.25 * Math.sin(t * 9 + i * 1.7));
  const skin = mix(COL.skin, "#e9eef6", clamp(p.pale ?? 0) * 0.55);
  const hairC = mix(COL.hair, "#f2f0ec", clamp(p.whiteHair ?? 0));
  const hairHi = mix(COL.hairHi, "#ffffff", clamp(p.whiteHair ?? 0));

  // contact shadow
  ctx.fillStyle = alpha(L.line, 0.22);
  ctx.beginPath(); ctx.ellipse(0, 4, kneel || sit ? 210 : who === "nino" ? 130 : 120, 22, 0, 0, TAU); ctx.fill();

  const hx = turn * 12, hy = B(D.headY);
  const HW = D.HW, HH = D.HH;

  // ---------------------------------------------------------------- back hair (madre: long braid)
  if (who === "madre") {
    cel(ctx, L, () => {
      ctx.moveTo(hx - HW * 0.58, hy - HH * 0.1);
      ctx.quadraticCurveTo(hx - HW * 0.62, hy + HH * 0.55, hx - HW * 0.3, hy + HH * 0.62);
      ctx.lineTo(hx + HW * 0.3, hy + HH * 0.62);
      ctx.quadraticCurveTo(hx + HW * 0.62, hy + HH * 0.55, hx + HW * 0.58, hy - HH * 0.1);
      ctx.closePath();
    }, hairC, ld, 18, lw, rimW);
    // braid hanging over the shoulder (screen right)
    for (let i = 0; i < 7; i++) {
      const bx = hx + HW * 0.42 + Math.sin(i * 0.5) * 8 + sway(18, i) * (i / 7), by = hy + HH * 0.45 + i * 46;
      cel(ctx, L, () => { ctx.moveTo(bx + 24, by); ctx.ellipse(bx, by, 24 - i * 1.6, 28, 0.3, 0, TAU); }, hairC, ld, 8, lw);
    }
  } else {
    cel(ctx, L, () => { ctx.moveTo(hx + HW * 0.56, hy); ctx.ellipse(hx, hy - HH * 0.04, HW * 0.56, HH * 0.6, 0, 0, TAU); }, hairC, ld, 18, lw, rimW);
  }

  // ---------------------------------------------------------------- legs
  const legW = D.legW;
  const leg = (side: number) => {
    const x0 = side * (who === "nino" ? 40 : 36);
    if (kneel) { // kneeling: shins on the ground going back, feet peeking behind
      if (side < 0) {
        const top = B(D.hipY) - 10, col = who === "madre" ? COL.skirt : COL.pants;
        cel(ctx, L, () => { // thighs flaring to the knees on the ground, seen from the front
          ctx.moveTo(-88, top); ctx.lineTo(88, top);
          ctx.quadraticCurveTo(120, top * 0.5, 150, -30); ctx.quadraticCurveTo(150, 4, 100, 2);
          ctx.lineTo(-100, 2); ctx.quadraticCurveTo(-150, 4, -150, -30); ctx.quadraticCurveTo(-120, top * 0.5, -88, top); ctx.closePath();
        }, col, ld, 14, lw);
        ctx.strokeStyle = alpha(shC(L, col), 0.9); ctx.lineWidth = lw * 1.4;
        ctx.beginPath(); ctx.moveTo(0, top + 20); ctx.quadraticCurveTo(-6, top * 0.4, 0, -6); ctx.stroke();
      }
      return;
    }
    if (sit) return; // drawn after the poncho (knees in front of the chest)
    const swing = walking ? Math.sin(ph + (side > 0 ? 0 : Math.PI)) : 0;
    const liftY = walking ? Math.max(0, swing) * 40 : 0;
    const fx = x0 + side * 4 + (walking ? swing * 30 : 0), fy = -liftY;
    const kx = x0 + side * 4 + (walking ? swing * 18 : 0), ky = B((D.hipY) * 0.48) - liftY * 0.5;
    const pcol = who === "madre" ? COL.skin : COL.pants;
    ctx.lineCap = "round";
    ctx.strokeStyle = L.line; ctx.lineWidth = legW + lw * 2;
    ctx.beginPath(); ctx.moveTo(x0, B(D.hipY)); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy - 30); ctx.stroke();
    ctx.strokeStyle = litC(L, pcol); ctx.lineWidth = legW;
    ctx.beginPath(); ctx.moveTo(x0, B(D.hipY)); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy - 30); ctx.stroke();
    ctx.strokeStyle = shC(L, pcol); ctx.lineWidth = legW * 0.3;
    ctx.beginPath(); ctx.moveTo(x0 - ld * 10, B(D.hipY)); ctx.lineTo(kx - ld * 10, ky); ctx.lineTo(fx - ld * 10, fy - 30); ctx.stroke();
    cel(ctx, L, () => { ctx.ellipse(fx + side * 8, fy - 16, 42, 22, 0, 0, TAU); }, COL.feet, ld, 8, lw);
  };
  if (who !== "madre" || kneel) { leg(-1); leg(1); }
  else { leg(-1); leg(1); } // her ankles show under the skirt

  // ---------------------------------------------------------------- body
  const shY = B(D.shY);
  if (who === "madre") {
    // blouse torso
    cel(ctx, L, () => { ctx.roundRect(-84, shY - 14, 168, B(D.hipY - 20) - shY + 14, 36); }, COL.blouse, ld, 16, lw, rimW);
    // long skirt
    const hem = kneel ? -4 : -70, hw = kneel ? 240 : 150 + wind * 14;
    cel(ctx, L, () => {
      ctx.moveTo(-84, B(D.hipY - 60)); ctx.lineTo(84, B(D.hipY - 60));
      ctx.quadraticCurveTo(hw * 0.9 + sway(30, 1), (B(D.hipY) + hem) / 2, hw + sway(40, 2), hem);
      for (let i = 6; i >= 0; i--) ctx.lineTo(-hw + (2 * hw * i) / 6 + sway(40, i) * 0.6, hem + (i % 2 ? 8 : -3));
      ctx.quadraticCurveTo(-hw * 0.9 + sway(30, 5), (B(D.hipY) + hem) / 2, -84, B(D.hipY - 60));
      ctx.closePath();
    }, COL.skirt, ld, 30, lw, rimW);
    ctx.strokeStyle = litC(L, COL.skirtBand); ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(-hw + 14 + sway(40, 0) * 0.5, hem - 22); ctx.lineTo(hw - 14 + sway(40, 6) * 0.5, hem - 22); ctx.stroke();
  } else {
    // shirt torso
    const tw = who === "nino" ? 72 : 86;
    cel(ctx, L, () => { ctx.roundRect(-tw, shY - 12, tw * 2, B(D.hipY + 20) - shY + 12, 30); }, COL.shirt, ld, 16, lw, rimW);
  }

  // ---------------------------------------------------------------- arms
  const aL = p.armL ?? [0.1, 0.12], aR = p.armR ?? [0.1, 0.12];
  const wSwing = walking ? Math.sin(ph) * 0.35 : 0;
  const armCol = who === "madre" ? COL.blouse : COL.shirt;
  const hands: [number, number][] = [];
  const drawArm = (side: number, a: [number, number]) => {
    const a1 = a[0] + (walking ? side * wSwing * 0.5 : 0);
    const [ax, ay] = limb(ctx, L, side * D.shW, shY + 18, a1, D.arm[0], a[1], D.arm[1], D.armW[0], D.armW[1], armCol, lw, ld, side);
    hands.push([ax, ay]);
    return [ax, ay];
  };
  const handDraw = (x: number, y: number) => cel(ctx, L, () => { ctx.moveTo(x + 20, y); ctx.ellipse(x, y, 20, 22, 0, 0, TAU); }, skin, ld, 7, lw);
  if (sit) { /* arms drawn round the knees after the poncho */ } else {
    const hL = drawArm(-1, aL), hR = drawArm(1, aR);
    if (!p.wreath) { handDraw(hL[0], hL[1]); handDraw(hR[0], hR[1]); }
  }

  // ---------------------------------------------------------------- poncho / shawl over the shoulders
  if (who === "madre") {
    cel(ctx, L, () => {
      ctx.moveTo(-60, shY - 20); ctx.quadraticCurveTo(-150, shY + 10, -150 + sway(20, 1), shY + 250);
      ctx.lineTo(-40, shY + 150); ctx.lineTo(0, shY + 60); ctx.lineTo(40, shY + 150);
      ctx.lineTo(150 + sway(20, 2), shY + 250); ctx.quadraticCurveTo(150, shY + 10, 60, shY - 20); ctx.closePath();
    }, COL.shawl, ld, 20, lw, rimW);
    ctx.strokeStyle = alpha(litC(L, COL.shawlStripe), 0.8); ctx.lineWidth = 6;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 120, shY + 30); ctx.lineTo(s * 135 + sway(20, 3), shY + 225); ctx.stroke(); }
  } else {
    const pw = who === "nino" ? 140 : 150, pl = who === "nino" ? 185 : 255;
    const poncho = () => {
      ctx.moveTo(-40, shY - 22); ctx.lineTo(40, shY - 22);
      ctx.quadraticCurveTo(pw * 0.8, shY - 8, pw + sway(26, 1), shY + pl);
      ctx.quadraticCurveTo(0, shY + pl + 34 + sway(10, 2), -pw + sway(26, 3), shY + pl);
      ctx.quadraticCurveTo(-pw * 0.8, shY - 8, -40, shY - 22); ctx.closePath();
    };
    cel(ctx, L, poncho, COL.poncho, ld, 26, lw, rimW);
    ctx.save(); ctx.beginPath(); poncho(); ctx.clip();
    ctx.strokeStyle = litC(L, COL.ponchoStripe); ctx.lineWidth = 9;
    for (const dy of [pl - 46, pl - 26]) { ctx.beginPath(); ctx.moveTo(-pw - 20, shY + dy); ctx.quadraticCurveTo(0, shY + dy + 30, pw + 20, shY + dy); ctx.stroke(); }
    ctx.strokeStyle = litC(L, COL.ponchoDark); ctx.lineWidth = 5;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 30, shY); ctx.lineTo(s * pw * 0.75, shY + pl * 0.9); ctx.stroke(); }
    ctx.restore();
  }
  // sitting: knees up in front of the body, shins to the feet, arms round the knees
  if (sit) {
    for (const side of [-1, 1]) {
      const kx = side * 34, ky = B(D.hipY) - 190, hx0 = side * 46, hy0 = B(D.hipY) + 10, fx = side * 60, fy = -18;
      ctx.lineCap = "round";
      ctx.strokeStyle = L.line; ctx.lineWidth = legW * 1.25 + lw * 2;
      ctx.beginPath(); ctx.moveTo(hx0, hy0); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.strokeStyle = litC(L, COL.pants); ctx.lineWidth = legW * 1.25;
      ctx.beginPath(); ctx.moveTo(hx0, hy0); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.strokeStyle = shC(L, COL.pants); ctx.lineWidth = legW * 0.35;
      ctx.beginPath(); ctx.moveTo(kx - ld * 14, ky + 10); ctx.lineTo(fx - ld * 14, fy); ctx.stroke();
      cel(ctx, L, () => { ctx.ellipse(fx + side * 10, -14, 44, 20, 0, 0, TAU); }, COL.feet, ld, 8, lw);
    }
    for (const side of [-1, 1]) {
      const a = limb(ctx, L, side * D.shW, shY + 18, 0.15, D.arm[0], -0.75, D.arm[1] * 0.75, D.armW[0], D.armW[1], COL.shirt, lw, ld, side);
      cel(ctx, L, () => { ctx.moveTo(a[0] + 20, a[1]); ctx.ellipse(a[0], a[1], 20, 22, 0, 0, TAU); }, skin, ld, 7, lw);
    }
  }
  // forearms + hands over the poncho when they come forward
  if (!sit) {
    for (const [i, side] of [[0, -1], [1, 1]] as [number, number][]) {
      const a = side < 0 ? aL : aR;
      if (a[1] < -0.9 || a[0] > 0.6) {
        const a1 = a[0] + (walking ? side * wSwing * 0.5 : 0);
        const sx = side * D.shW, sy = shY + 18;
        const ex = sx + Math.sin(a1) * D.arm[0] * side, ey = sy + Math.cos(a1) * D.arm[0];
        limb(ctx, L, ex, ey, a1 + a[1], D.arm[1], 0, 1, D.armW[1], D.armW[1], armCol, lw, ld, side);
        if (!p.wreath) handDraw(hands[i][0], hands[i][1]);
      }
    }
  }
  // the crown held in both hands
  if (p.wreath) {
    const [l, r] = hands;
    const cx = (l[0] + r[0]) / 2, cy = (l[1] + r[1]) / 2 + 30;
    wreath(ctx, L, cx, cy, who === "nino" ? 80 : 100, p.wreath, lw, t);
    handDraw(l[0] + 4, l[1] + 6); handDraw(r[0] - 4, r[1] + 6);
  }

  // ---------------------------------------------------------------- neck + head
  cel(ctx, L, () => { ctx.roundRect(hx * 0.5 - 26, hy + HH * 0.3, 52, shY - (hy + HH * 0.3) + 10, 12); }, skin, ld, 12, lw);
  ctx.save();
  ctx.translate(hx, hy + HH * 0.4); ctx.rotate(p.headTilt ?? 0); ctx.translate(-hx, -(hy + HH * 0.4));
  const up = p.headUp ?? 0;
  const fy = hy - up * HH * 0.08;
  const headPath = () => {
    const tx = turn * HW * 0.1;
    ctx.moveTo(hx - HW / 2, hy);
    ctx.bezierCurveTo(hx - HW / 2, hy - HH * 0.66, hx + HW / 2, hy - HH * 0.66, hx + HW / 2, hy);
    const chin = who === "nino" ? 0.46 : 0.52;
    ctx.bezierCurveTo(hx + HW / 2, hy + HH * 0.28, hx + HW * 0.2 + tx, hy + HH * (chin - 0.03 - up * 0.04), hx + tx, hy + HH * (chin - up * 0.04));
    ctx.bezierCurveTo(hx - HW * 0.2 + tx, hy + HH * (chin - 0.03 - up * 0.04), hx - HW / 2, hy + HH * 0.28, hx - HW / 2, hy);
    ctx.closePath();
  };
  cel(ctx, L, headPath, skin, ld, HW * 0.11, lw, rimW * 0.8);

  // eyes: big and black ("sus grandes ojos negros")
  const expr = p.expr ?? "neutral";
  const ex = HW * 0.215, ey = fy + HH * 0.07 - up * HH * 0.05;
  const es = HW / 214; // eye scale relative to Lía's head
  const blink = clamp(p.blink ?? 0);
  const eyeOf = (side: number) => {
    const far = Math.sign(turn) === -side ? 1 - Math.abs(turn) * 0.35 : 1;
    const cx = hx + side * ex + turn * HW * 0.14, cy = ey;
    const w = 36 * es * far * (who === "nino" ? 1.12 : 1), h = 48 * es * (who === "nino" ? 1.1 : who === "madre" ? 0.9 : 1);
    const lid = clamp(blink + (expr === "sad" || expr === "cry" ? 0.1 : 0) + (expr === "soft" ? 0.35 : 0) + (expr === "lost" ? 0.1 : 0));
    if (expr === "closed" || lid > 0.85) {
      ctx.strokeStyle = L.line; ctx.lineWidth = lw * 2.2; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(cx - w, cy + 2); ctx.quadraticCurveTo(cx, cy + h * 0.35, cx + w, cy + 2); ctx.stroke();
      return [cx, cy, w, h] as const;
    }
    const top = cy - h * 0.62 + lid * h;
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
    const g = ctx.createLinearGradient(0, cy - h * 0.5, 0, cy + h * 0.5);
    g.addColorStop(0, COL.irisDeep); g.addColorStop(0.6, COL.iris); g.addColorStop(1, "#4a3a44");
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx + lx, cy + ly + h * 0.05, w * 0.7, h * 0.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = alpha(L.celShadow, 0.55); ctx.beginPath(); ctx.ellipse(cx, top - h * 0.02, w * 1.1, h * 0.18, 0, 0, TAU); ctx.fill();
    const wet = expr === "cry" || (p.tears ?? 0) > 0.3 ? 1.3 : expr === "lost" ? 0.6 : 1;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.ellipse(cx + lx - w * 0.24, cy + ly - h * 0.14, w * 0.2 * wet, h * 0.14 * wet, -0.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + lx + w * 0.22, cy + ly + h * 0.22, w * 0.08 * wet, 0, TAU); ctx.fill();
    if (wet > 1) { // brimming tears: a bright line along the lower lid
      ctx.strokeStyle = "rgba(220,240,255,.9)"; ctx.lineWidth = lw * 1.4;
      ctx.beginPath(); ctx.moveTo(cx - w * 0.8, cy + h * 0.5); ctx.quadraticCurveTo(cx, cy + h * 0.66, cx + w * 0.8, cy + h * 0.5); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = L.line; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.lineWidth = lw * 2.4;
    ctx.beginPath(); ctx.moveTo(cx - w * 1.02, cy - h * 0.06); ctx.quadraticCurveTo(cx - w * 0.8, top, cx + w * 0.15, top - 2); ctx.quadraticCurveTo(cx + w * 0.95, top + 4, cx + w * 1.05, cy - h * 0.06); ctx.stroke();
    if (who === "madre") { ctx.lineWidth = lw * 1.5; ctx.beginPath(); ctx.moveTo(cx + side * w * 0.98, cy - h * 0.12); ctx.lineTo(cx + side * w * 1.28, cy - h * 0.3); ctx.stroke(); }
    ctx.lineWidth = lw * 0.9;
    ctx.beginPath(); ctx.moveTo(cx - w * 0.3, cy + h * 0.64); ctx.lineTo(cx + w * 0.35, cy + h * 0.62); ctx.stroke();
    return [cx, cy, w, h] as const;
  };
  const eL = eyeOf(-1), eR = eyeOf(1);
  // tears rolling down the cheeks
  const tears = clamp(p.tears ?? 0);
  if (tears > 0) for (const [cx, cy, w, h] of [eL, eR]) {
    const len = HH * 0.32 * tears;
    ctx.strokeStyle = "rgba(200,230,255,.85)"; ctx.lineWidth = 7 * es + lw;
    ctx.beginPath(); ctx.moveTo(cx - w * 0.2, cy + h * 0.6); ctx.quadraticCurveTo(cx - w * 0.3, cy + h * 0.6 + len * 0.5, cx - w * 0.15, cy + h * 0.6 + len); ctx.stroke();
    ctx.fillStyle = "rgba(235,248,255,.95)"; ctx.beginPath(); ctx.arc(cx - w * 0.15, cy + h * 0.6 + len, 6 * es + lw, 0, TAU); ctx.fill();
  }
  // blush: only the child, and the mother's fever
  if (CS.blush && (who === "nino" || who === "madre")) for (const side of [-1, 1]) {
    const bx = hx + side * HW * 0.3 + turn * HW * 0.12, by = fy + HH * 0.27;
    ctx.fillStyle = who === "madre" ? "rgba(230,120,130,.3)" : "rgba(240,130,130,.25)";
    ctx.beginPath(); ctx.ellipse(bx, by, 26 * es, 11 * es, 0, 0, TAU); ctx.fill();
  }
  // nose + mouth
  ctx.strokeStyle = alpha(L.line, 0.75); ctx.lineWidth = lw * 1.1;
  const nx = hx + turn * HW * 0.2, ny = fy + HH * 0.22;
  ctx.beginPath(); ctx.moveTo(nx - ld * 2, ny - 8 * es); ctx.lineTo(nx - ld * 6 * es, ny + 4 * es); ctx.stroke();
  const mx = hx + turn * HW * 0.17, my = fy + HH * 0.35;
  const open = clamp((p.mouth ?? 0) + (expr === "cry" ? 0.25 : 0));
  ctx.strokeStyle = L.line; ctx.lineWidth = lw * 1.3; ctx.lineCap = "round";
  if (open > 0.15) {
    ctx.fillStyle = "#8a3a3a"; ctx.beginPath(); ctx.ellipse(mx, my, (9 + 4 * open) * es, (3 + 11 * open) * es, 0, 0, TAU); ctx.fill(); ctx.stroke();
  } else {
    ctx.beginPath();
    if (expr === "soft") { ctx.moveTo(mx - 13 * es, my - 2); ctx.quadraticCurveTo(mx, my + 7 * es, mx + 13 * es, my - 2); }
    else if (expr === "sad" || expr === "cry" || expr === "lost") { ctx.moveTo(mx - 12 * es, my + 3 * es); ctx.quadraticCurveTo(mx, my - 4 * es, mx + 12 * es, my + 3 * es); }
    else { ctx.moveTo(mx - 10 * es, my); ctx.quadraticCurveTo(mx, my + 3 * es, mx + 10 * es, my); }
    ctx.stroke();
  }

  // front hair
  const fringe = () => {
    const y0 = hy - HH * 0.42, yb = fy - HH * 0.05;
    const L0 = hx - HW * 0.56, R0 = hx + HW * 0.56;
    if (who === "madre") { // middle parting, hair pulled back behind the ears
      ctx.moveTo(L0, hy + HH * 0.15);
      ctx.quadraticCurveTo(L0 - 6, y0, hx + turn * 8, hy - HH * 0.6);
      ctx.quadraticCurveTo(R0 + 6, y0, R0, hy + HH * 0.15);
      ctx.quadraticCurveTo(R0 - 30, hy - HH * 0.2, hx + turn * 8 + 6, yb - HH * 0.16);
      ctx.quadraticCurveTo(L0 + 30, hy - HH * 0.2, L0, hy + HH * 0.15);
      ctx.closePath();
      return;
    }
    // boy: short tufts
    ctx.moveTo(L0, hy + HH * 0.18 + sway(10, 9));
    ctx.quadraticCurveTo(L0 - 8, y0, hx + turn * 10, hy - HH * 0.64);
    ctx.quadraticCurveTo(R0 + 8, y0, R0, hy + HH * 0.18 + sway(10, 10));
    ctx.quadraticCurveTo(R0 - 10, hy, R0 - 24, yb - 4);
    const n = 6;
    for (let i = n - 1; i >= 0; i--) {
      const u = i / n;
      const x = hx - HW * 0.46 + u * HW * 0.92 + turn * 12;
      const tipY = yb + (i % 2 ? 6 : -12);
      ctx.quadraticCurveTo(x + HW * 0.08 + sway(10, i) * 0.3, tipY - HH * 0.18, x + sway(12, i), tipY);
    }
    ctx.quadraticCurveTo(L0 + 10, hy, L0, hy + HH * 0.18 + sway(10, 9));
    ctx.closePath();
  };
  cel(ctx, L, fringe, hairC, ld, HW * 0.09, lw, rimW);
  ctx.save(); ctx.beginPath(); fringe(); ctx.clip();
  ctx.strokeStyle = alpha(litC(L, hairHi), 0.6); ctx.lineWidth = HH * 0.045;
  ctx.setLineDash([HW * 0.16, HW * 0.06]);
  ctx.beginPath(); ctx.ellipse(hx + ld * 6, hy - HH * 0.2, HW * 0.42, HH * 0.24, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  // brows
  ctx.strokeStyle = mix(L.line, hairC, 0.3); ctx.lineWidth = lw * 1.4; ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    const bx = hx + side * ex + turn * HW * 0.14, by = ey - 58 * es;
    const inner = expr === "sad" || expr === "cry" || expr === "lost" ? -12 * es : expr === "soft" ? -6 * es : 0;
    ctx.beginPath(); ctx.moveTo(bx - side * 20 * es, by + inner); ctx.quadraticCurveTo(bx, by - 8 * es, bx + side * 24 * es, by + 2 * es); ctx.stroke();
  }
  ctx.restore();
}
