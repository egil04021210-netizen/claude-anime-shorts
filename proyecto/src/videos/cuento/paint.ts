// Background painters: sky, cumulus clouds, mountains, hills, the old tree, cottages, windmills, path, fences, stars.
// Every painter draws in LAYER coordinates (design pixels, origin = layer centre) and reads its colours from the Look,
// so the same scene repaints itself for day / tarde / golden / night.
import { Look } from "./look";
import { Ctx, canvas, gradV, blobPath, blob, dabs, glow, ridge } from "./brush";
import { rng, range, mix, alpha, shade, fbm1, clamp, Rnd } from "./rand";

const TAU = Math.PI * 2;
const litSide = (L: Look) => (L.sun.x >= 0.5 ? 1 : -1);

// ------------------------------------------------------------------------------------------------ sky
export type Rect = [number, number, number, number];
export function sky(ctx: Ctx, L: Look, R: Rect, horizon: number) {
  // R = layer rect in world coords; the gradient runs from the top of the layer to the horizon
  const [x, y, W, H] = R;
  gradV(ctx, x, y, W, horizon - y + 40, [
    [0, L.skyTop], [0.55, L.skyMid], [0.92, L.skyHorizon], [1, L.skyHorizon],
  ]);
  ctx.fillStyle = L.skyHorizon;
  ctx.fillRect(x, horizon + 30, W, y + H - horizon);
  // long horizontal brush streaks, barely visible (painted skies are never a perfect gradient)
  const r = rng(11);
  dabs(ctx, r, Math.round(W * H / 20000), (r) => [range(r, x, x + W), range(r, y, horizon)], [10, 26],
    [L.skyMid, L.skyTop, L.skyHorizon], [0.05, 0.12], 0, 7);
}

export function sunDisc(ctx: Ctx, L: Look, x: number, y: number, r: number, night = false) {
  glow(ctx, x, y, r * 9, L.sun.color, 0.35 * (night ? 0.6 : 1));
  glow(ctx, x, y, r * 3.2, L.sun.color, 0.55);
  ctx.fillStyle = L.sun.color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  if (night) { // moon: soft craters
    ctx.fillStyle = alpha("#c9c6b4", 0.35);
    blob(ctx, x - r * 0.3, y - r * 0.2, r * 0.25, r * 0.2, "rgba(190,190,170,.35)", 3);
    blob(ctx, x + r * 0.25, y + r * 0.3, r * 0.18, r * 0.15, "rgba(190,190,170,.3)", 5);
  }
}

export function stars(ctx: Ctx, R: Rect, bottom: number, seed = 5) {
  const r = rng(seed);
  const [x0, y0, W] = R;
  for (let i = 0; i < 420; i++) {
    const x = range(r, x0, x0 + W), y = range(r, y0, bottom);
    const s = Math.pow(r(), 6) * 3.2 + 0.7;
    const a = clamp(0.3 + r() * 0.7 - (y - y0) / (bottom - y0) * 0.45);
    ctx.fillStyle = `rgba(255,250,230,${a.toFixed(2)})`;
    ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
    if (s > 3) { // a few cross-shaped twinkles, the retro way
      ctx.strokeStyle = `rgba(255,250,230,${(a * 0.6).toFixed(2)})`; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x - s * 4, y); ctx.lineTo(x + s * 4, y); ctx.moveTo(x, y - s * 4); ctx.lineTo(x, y + s * 4); ctx.stroke();
    }
  }
}

// ------------------------------------------------------------------------------------------------ clouds
/** big cumulus: lilac shadow mass, warm lit tops toward the sun, flat-ish base, soft painted edges */
export function cumulus(ctx: Ctx, L: Look, cx: number, baseY: number, w: number, h: number, seed: number) {
  const k = ctx.getTransform().a; // device px per design px
  const pad = 40;
  const cw = w + pad * 2, ch = h * 1.25 + pad * 2;
  const tmp = canvas(cw * k, ch * k);
  const c = tmp.getContext("2d")!;
  c.scale(k, k);
  c.translate(cw / 2, ch - pad); // origin at base centre
  const r = rng(seed);
  const side = litSide(L);
  type P = { x: number; y: number; r: number };
  const puffs: P[] = [];
  const N = Math.round(7 + w / 70);
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    const prof = Math.pow(Math.sin(Math.PI * (0.08 + 0.84 * u)), 0.8);
    const rad = (0.16 + 0.22 * prof) * h * range(r, 0.8, 1.15);
    puffs.push({ x: -w / 2 + u * w + range(r, -12, 12), y: -rad * 0.75 - prof * h * 0.28 + range(r, -8, 8), r: rad });
  }
  const tops = Math.round(2 + w / 220);
  for (let j = 0; j < tops; j++) {
    const rad = h * range(r, 0.2, 0.3);
    puffs.push({ x: range(r, -w * 0.28, w * 0.28), y: -h * range(r, 0.55, 0.78) + rad * 0.3, r: rad });
  }
  puffs.sort((a, b) => b.y - a.y);
  const clipBase = () => { c.beginPath(); c.rect(-cw, -ch * 2, cw * 2, ch * 2 + 0); c.clip(); };
  c.save(); clipBase();
  c.filter = "blur(1.4px)";
  c.fillStyle = L.cloudShade;
  for (const p of puffs) { blobPath(c, p.x, p.y, p.r, p.r * 0.92, seed + p.x, 0.06); c.fill(); }
  c.fillStyle = L.cloudMid;
  for (const p of puffs) { blobPath(c, p.x + side * p.r * 0.14, p.y - p.r * 0.2, p.r * 0.84, p.r * 0.78, seed + p.y, 0.07); c.fill(); }
  c.fillStyle = L.cloudLit;
  for (const p of puffs) { blobPath(c, p.x + side * p.r * 0.26, p.y - p.r * 0.36, p.r * 0.6, p.r * 0.52, seed + p.r, 0.08); c.fill(); }
  c.filter = "none";
  // painted dabs on the lit/mid boundary (gouache texture)
  c.globalCompositeOperation = "source-atop";
  for (const p of puffs) {
    dabs(c, r, 10, (r) => [p.x + side * p.r * range(r, -0.1, 0.5), p.y - p.r * range(r, 0.05, 0.6)], [p.r * 0.1, p.r * 0.22],
      [L.cloudLit, L.cloudMid], [0.25, 0.55], -0.3 * side, 1.6);
  }
  // shadowed flat base
  const g = c.createLinearGradient(0, -h * 0.4, 0, 0);
  g.addColorStop(0, alpha(L.cloudShade, 0));
  g.addColorStop(1, alpha(shade(L.cloudShade, 0.92), 0.4));
  c.fillStyle = g; c.fillRect(-cw / 2, -h * 0.4, cw, h * 0.4);
  c.restore();
  // bright rim on the sun side of the top puffs
  c.globalCompositeOperation = "source-over";
  c.strokeStyle = alpha(L.cloudRim, 0.55); c.lineWidth = 2.5; c.lineCap = "round";
  for (const p of puffs.slice(-tops - 3)) {
    c.beginPath(); c.arc(p.x + side * p.r * 0.26, p.y - p.r * 0.36, p.r * 0.62, side > 0 ? -1.9 : -2.6, side > 0 ? -0.5 : -1.2); c.stroke();
  }
  ctx.drawImage(tmp, cx - cw / 2, baseY - (ch - pad), cw, ch);
}

/** thin streaky clouds (stratus / cirrus bands), mostly for golden and night */
export function streaks(ctx: Ctx, L: Look, y: number, W: number, n: number, seed: number, lit = L.cloudLit, sh = L.cloudShade) {
  const r = rng(seed);
  ctx.save(); ctx.filter = "blur(1.5px)";
  for (let i = 0; i < n; i++) {
    const x = range(r, -W / 2, W / 2), yy = y + range(r, -60, 60), len = range(r, 120, 420), th = range(r, 8, 22);
    ctx.fillStyle = alpha(sh, 0.8);
    ctx.beginPath(); ctx.ellipse(x, yy, len / 2, th / 2, range(r, -0.04, 0.04), 0, TAU); ctx.fill();
    ctx.fillStyle = alpha(lit, 0.85);
    ctx.beginPath(); ctx.ellipse(x + len * 0.08 * litSide(L), yy - th * 0.22, len * 0.38, th * 0.3, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------------------------------------------------------ land
/** distant mountain range, face toward the sun lit, the other side in shade, haze at the foot */
export function mountains(ctx: Ctx, L: Look, W: number, base: number, amp: number, seed: number, col = L.far, colSh = L.farShade, hazeA = 0.7) {
  const side = litSide(L);
  const step = 4, x0 = -W / 2, x1 = W / 2;
  const y = (x: number) => ridge(x, base, amp, 0.0042, seed, 5);
  ctx.beginPath(); ctx.moveTo(x0, base + 1400);
  for (let x = x0; x <= x1; x += step) ctx.lineTo(x, y(x));
  ctx.lineTo(x1, base + 1400); ctx.closePath();
  ctx.fillStyle = col; ctx.fill();
  ctx.save(); ctx.clip();
  // shade faces turned away from the sun: soft-edged diagonal shadow wedges hanging under each ridge segment
  ctx.filter = "blur(2px)";
  ctx.fillStyle = colSh;
  let run: number[] = [];
  const flush = () => {
    if (run.length > 2) {
      ctx.beginPath(); ctx.moveTo(run[0], y(run[0]));
      for (const x of run) ctx.lineTo(x, y(x));
      const xe = run[run.length - 1];
      ctx.lineTo(xe - side * amp * 0.25, base + 600); ctx.lineTo(run[0] - side * amp * 0.25, base + 600); ctx.closePath(); ctx.fill();
    }
    run = [];
  };
  for (let x = x0; x <= x1; x += step) {
    const sl = (y(x + 24) - y(x - 24)) * side; // > 0: the face looks away from the sun
    if (sl > 3) run.push(x); else flush();
  }
  flush();
  ctx.filter = "none";
  ctx.restore();
  // soft haze climbing from the foot
  const g = ctx.createLinearGradient(0, base - amp * 0.6, 0, base + 40);
  g.addColorStop(0, alpha(L.haze, 0)); g.addColorStop(1, alpha(L.haze, hazeA));
  ctx.fillStyle = g; ctx.fillRect(x0, base - amp * 0.6, W, amp * 0.6 + 1440);
}

export type Crest = (x: number) => number;
/** rolling grassy hill band below a crest line; brush-textured, lit crest, darker toward the bottom */
export function hill(ctx: Ctx, L: Look, W: number, bottom: number, crest: Crest, seed: number, opts: { flowers?: number; dark?: number; tex?: number } = {}) {
  const r = rng(seed);
  const dark = opts.dark ?? 0;
  ctx.beginPath(); ctx.moveTo(-W / 2, bottom);
  for (let x = -W / 2; x <= W / 2; x += 6) ctx.lineTo(x, crest(x));
  ctx.lineTo(W / 2, bottom); ctx.closePath();
  let top = Infinity; for (let x = -W / 2; x <= W / 2; x += 20) top = Math.min(top, crest(x));
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, shade(L.hillLit, 1 - dark * 0.3));
  g.addColorStop(0.35, shade(L.hillMid, 1 - dark * 0.3));
  g.addColorStop(1, shade(L.hillShade, 1 - dark * 0.3));
  ctx.save(); ctx.fillStyle = g; ctx.fill(); ctx.clip();
  // grass strokes
  const inside = (r: Rnd): [number, number] | null => { const x = range(r, -W / 2, W / 2); const y = range(r, crest(x), bottom); return [x, y]; };
  dabs(ctx, r, Math.round((opts.tex ?? 1) * W * (bottom - top) / 260), inside, [4, 11], [L.hillLit, L.hillMid, L.hillShade], [0.12, 0.3], -1.45, 2.6);
  // light along the crest
  ctx.strokeStyle = alpha(shade(L.hillLit, 1.12, 0.05), 0.55); ctx.lineWidth = 7; ctx.filter = "blur(2px)";
  ctx.beginPath(); for (let x = -W / 2; x <= W / 2; x += 8) { const y = crest(x) + 4; x === -W / 2 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
  ctx.filter = "none";
  if (opts.flowers) {
    for (let i = 0; i < opts.flowers; i++) {
      const p = inside(r)!; const s = range(r, 1.2, 3.2) * (0.5 + (p[1] - top) / (bottom - top));
      ctx.fillStyle = r() < 0.7 ? "rgba(255,252,235,.85)" : "rgba(255,214,90,.85)";
      ctx.beginPath(); ctx.arc(p[0], p[1], s, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------------------------------------ the tree
/** a big old broad-leaf tree: thick twisted trunk, clumped crown with dark undersides and leafy lit edges */
export function tree(ctx: Ctx, L: Look, x: number, ground: number, size: number, seed: number) {
  const r = rng(seed);
  const side = litSide(L);
  const s = size; // crown radius
  // trunk + main branches
  const trunk = (w0: number, x0: number, y0: number, x1: number, y1: number, bend: number, col: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x0 - w0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2 - w0 * 0.6 + bend, (y0 + y1) / 2, x1 - w0 * 0.35, y1);
    ctx.lineTo(x1 + w0 * 0.35, y1);
    ctx.quadraticCurveTo((x0 + x1) / 2 + w0 * 0.6 + bend, (y0 + y1) / 2, x0 + w0, y0);
    ctx.closePath(); ctx.fill();
  };
  const tw = s * 0.16;
  // roots
  ctx.fillStyle = L.trunk;
  blob(ctx, x, ground - tw * 0.2, tw * 2.0, tw * 0.45, L.trunkShade, seed + 1, 0.15);
  trunk(tw * 1.1, x, ground, x + s * 0.05, ground - s * 1.05, -s * 0.12, L.trunk);
  trunk(tw * 0.55, x + s * 0.02, ground - s * 0.8, x - s * 0.55, ground - s * 1.45, s * 0.05, L.trunk);
  trunk(tw * 0.5, x + s * 0.05, ground - s * 0.85, x + s * 0.6, ground - s * 1.5, -s * 0.05, L.trunk);
  // shade side of the trunk + bark strokes
  ctx.save();
  ctx.beginPath(); ctx.rect(x - side * tw * 1.3 - (side > 0 ? 0 : tw * 0), ground - s * 1.1, tw * 1.3 * (side > 0 ? 1 : 1), s * 1.1); ctx.clip();
  trunk(tw * 1.1, x, ground, x + s * 0.05, ground - s * 1.05, -s * 0.12, alpha(L.trunkShade, 0.85));
  ctx.restore();
  dabs(ctx, r, 70, (r) => [x + range(r, -tw, tw), ground - range(r, 0, s * 0.95)], [3, 7], [L.trunkShade, shade(L.trunk, 1.2)], [0.3, 0.6], -1.5, 4);
  // crown: clumps placed on a dome, back ones darker
  type C = { x: number; y: number; r: number; back: number };
  const clumps: C[] = [];
  const cx = x + s * 0.03, cy = ground - s * 1.55;
  for (let i = 0; i < 22; i++) {
    const a = range(r, Math.PI * 1.02, Math.PI * 1.98) + (i % 3 === 0 ? Math.PI * 0.5 * range(r, -0.6, 0.6) : 0);
    const d = Math.sqrt(r()) * 0.95;
    clumps.push({ x: cx + Math.cos(a) * s * 1.25 * d, y: cy + Math.sin(a) * s * 0.85 * d + s * 0.25, r: s * range(r, 0.3, 0.46), back: r() });
  }
  clumps.push({ x: cx - s * 0.9, y: cy + s * 0.35, r: s * 0.38, back: 0.5 }, { x: cx + s * 0.95, y: cy + s * 0.32, r: s * 0.36, back: 0.5 });
  clumps.sort((a, b) => a.y - b.y + (a.back - b.back) * 30);
  for (const c of clumps) clump(ctx, L, c.x, c.y, c.r, seed + Math.round(c.x * 7), side, c.back * 0.35);
}

/** one foliage clump: deep mass -> mid -> lit top toward the sun -> leafy edge dabs */
export function clump(ctx: Ctx, L: Look, x: number, y: number, rr: number, seed: number, side = 1, dark = 0) {
  const r = rng(seed);
  const f = (c: string) => shade(c, 1 - dark);
  const sub = Array.from({ length: 7 }, () => ({ x: x + range(r, -0.5, 0.5) * rr, y: y + range(r, -0.35, 0.4) * rr, r: rr * range(r, 0.42, 0.62) }));
  ctx.fillStyle = f(L.leafShade);
  for (const p of sub) { blobPath(ctx, p.x, p.y, p.r, p.r * 0.85, seed + p.x, 0.16); ctx.fill(); }
  ctx.fillStyle = f(L.leafDeep);
  for (const p of sub.slice(0, 3)) { blobPath(ctx, p.x - side * p.r * 0.1, p.y + p.r * 0.35, p.r * 0.5, p.r * 0.28, seed + 3, 0.2); ctx.fill(); }
  ctx.fillStyle = f(L.leafMid);
  for (const p of sub) { blobPath(ctx, p.x + side * p.r * 0.16, p.y - p.r * 0.2, p.r * 0.72, p.r * 0.6, seed + p.y, 0.18); ctx.fill(); }
  ctx.fillStyle = f(L.leafLit);
  for (const p of sub.slice(0, 5)) { blobPath(ctx, p.x + side * p.r * 0.3, p.y - p.r * 0.38, p.r * 0.42, p.r * 0.32, seed + p.r, 0.22); ctx.fill(); }
  // leafy edge: small leaf-shaped dabs around the upper rim
  for (let i = 0; i < 36; i++) {
    const a = range(r, Math.PI * 1.05, Math.PI * 1.95);
    const px = x + Math.cos(a) * rr * range(r, 0.75, 1.0), py = y + Math.sin(a) * rr * range(r, 0.6, 0.85);
    const lit = (Math.cos(a) * side > 0.1) || r() < 0.3;
    ctx.fillStyle = alpha(f(lit ? L.leafLit : L.leafMid), range(r, 0.7, 1));
    ctx.save(); ctx.translate(px, py); ctx.rotate(a + Math.PI / 2 + range(r, -0.6, 0.6));
    ctx.beginPath(); ctx.ellipse(0, 0, rr * 0.07, rr * 0.035, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  // dark holes in the lower half
  dabs(ctx, r, 8, (r) => [x + range(r, -0.5, 0.5) * rr, y + range(r, 0.1, 0.5) * rr], [rr * 0.04, rr * 0.08], [f(L.leafDeep)], [0.6, 0.9], 0.3, 1.4);
}

/** small round bush / hedge */
export function bush(ctx: Ctx, L: Look, x: number, ground: number, w: number, seed: number) {
  const r = rng(seed);
  const side = litSide(L);
  for (let i = 0; i < 3; i++) clump(ctx, L, x + (i - 1) * w * 0.3 + range(r, -5, 5), ground - w * 0.22, w * 0.32, seed + i * 9, side, 0.05);
}

// ------------------------------------------------------------------------------------------------ village
export type HouseOpts = { roof?: string; door?: boolean; side?: number; night?: boolean; chimney?: boolean; flowers?: boolean };
/** a white-plaster cottage: front gable facade + receding side wall, tiled roof, shuttered windows */
export function cottage(ctx: Ctx, L: Look, x: number, ground: number, w: number, h: number, seed: number, o: HouseOpts = {}) {
  const r = rng(seed);
  const side = litSide(L);
  const dep = w * 0.55 * (o.side ?? 1); // side wall visible width (positive: to the right)
  const roof = o.roof ?? L.roof;
  const wallLit = L.wall, wallSh = L.wallShade;
  const frontLit = side * Math.sign(dep || 1) < 0; // front faces the camera; the side wall faces away or toward the sun
  const fx0 = x - w / 2, fx1 = x + w / 2, top = ground - h, apex = top - w * 0.42;
  // side wall (parallelogram receding up)
  const sx = dep > 0 ? fx1 : fx0;
  ctx.fillStyle = frontLit ? wallSh : wallLit;
  ctx.beginPath(); ctx.moveTo(sx, ground); ctx.lineTo(sx + dep, ground - dep * 0.28); ctx.lineTo(sx + dep, top - dep * 0.28); ctx.lineTo(sx, top); ctx.closePath(); ctx.fill();
  // side roof
  ctx.fillStyle = shade(roof, 0.82);
  ctx.beginPath(); ctx.moveTo(x, apex); ctx.lineTo(x + dep, apex - dep * 0.28); ctx.lineTo(sx + dep + Math.sign(dep) * 14, top - dep * 0.28 + 10); ctx.lineTo(sx + Math.sign(dep) * 14, top + 10); ctx.closePath(); ctx.fill();
  // tiles on side roof
  ctx.strokeStyle = alpha(L.roofShade, 0.5); ctx.lineWidth = 2;
  for (let i = 1; i < 7; i++) {
    const t = i / 7;
    ctx.beginPath(); ctx.moveTo(x + (sx + Math.sign(dep) * 14 - x) * t, apex + (top + 10 - apex) * t);
    ctx.lineTo(x + dep + (sx + Math.sign(dep) * 14 - x) * t, apex - dep * 0.28 + (top + 10 - apex) * t); ctx.stroke();
  }
  // front facade
  ctx.fillStyle = frontLit ? wallLit : mix(wallLit, wallSh, 0.35);
  ctx.beginPath(); ctx.moveTo(fx0, ground); ctx.lineTo(fx0, top); ctx.lineTo(x, apex); ctx.lineTo(fx1, top); ctx.lineTo(fx1, ground); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.clip();
  dabs(ctx, r, 60, (r) => [range(r, fx0, fx1), range(r, apex, ground)], [6, 16], [wallSh, shade(wallLit, 1.04)], [0.06, 0.16], 0.2, 1.8);
  // shadow of the roof eave on the facade
  ctx.fillStyle = alpha(wallSh, 0.7);
  ctx.beginPath(); ctx.moveTo(fx0, top + 18); ctx.lineTo(x, apex + 18); ctx.lineTo(fx1, top + 18); ctx.lineTo(fx1, top - 30); ctx.lineTo(fx0, top - 30); ctx.fill();
  // timber beams
  ctx.fillStyle = L.wood;
  ctx.fillRect(fx0, top - 4, w, 9);
  ctx.restore();
  // front roof edge (barge boards)
  ctx.strokeStyle = shade(roof, 0.75); ctx.lineWidth = 12; ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(fx0 - 14, top + 10); ctx.lineTo(x, apex - 6); ctx.lineTo(fx1 + 14, top + 10); ctx.stroke();
  ctx.strokeStyle = roof; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(fx0 - 14, top + 7); ctx.lineTo(x, apex - 9); ctx.lineTo(fx1 + 14, top + 7); ctx.stroke();
  // chimney
  if (o.chimney !== false) {
    const chx = x + dep * 0.55 + w * 0.12;
    ctx.fillStyle = mix(L.wall, L.roofShade, 0.45);
    ctx.fillRect(chx - 12, apex - dep * 0.2 - 26, 24, 60);
    ctx.fillStyle = L.roofShade; ctx.fillRect(chx - 15, apex - dep * 0.2 - 32, 30, 9);
  }
  // windows + door
  const win = (wx: number, wy: number, ww: number, wh: number) => {
    ctx.fillStyle = L.wood; ctx.fillRect(wx - ww / 2 - 6, wy - 6, ww + 12, wh + 12);
    if (o.night) { ctx.fillStyle = L.window; ctx.fillRect(wx - ww / 2, wy, ww, wh); glow(ctx, wx, wy + wh / 2, ww * 2.2, L.window, 0.35); }
    else {
      const g = ctx.createLinearGradient(0, wy, 0, wy + wh); g.addColorStop(0, shade(L.window, 0.8)); g.addColorStop(1, shade(L.window, 1.25));
      ctx.fillStyle = g; ctx.fillRect(wx - ww / 2, wy, ww, wh);
      ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.moveTo(wx - ww / 2 + 4, wy + wh * 0.7); ctx.lineTo(wx - ww / 2 + ww * 0.45, wy + 4); ctx.lineTo(wx - ww / 2 + ww * 0.6, wy + 4); ctx.lineTo(wx - ww / 2 + 4, wy + wh * 0.95); ctx.fill();
    }
    ctx.strokeStyle = L.wood; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx, wy + wh); ctx.moveTo(wx - ww / 2, wy + wh / 2); ctx.lineTo(wx + ww / 2, wy + wh / 2); ctx.stroke();
    // shutters
    ctx.fillStyle = shade(o.roof ?? "#4f7f8a", 0.9);
    ctx.fillRect(wx - ww / 2 - 6 - ww * 0.32, wy - 4, ww * 0.3, wh + 8); ctx.fillRect(wx + ww / 2 + 8, wy - 4, ww * 0.3, wh + 8);
    if (o.flowers) { // flower box
      ctx.fillStyle = L.wood; ctx.fillRect(wx - ww / 2 - 4, wy + wh + 6, ww + 8, 14);
      const rr = rng(Math.round(wx));
      for (let i = 0; i < 9; i++) { ctx.fillStyle = rr() < 0.5 ? "#d9473f" : "#f1d35a"; ctx.beginPath(); ctx.arc(wx - ww / 2 + rr() * ww, wy + wh + 2 + rr() * 6, 4, 0, TAU); ctx.fill(); }
      ctx.fillStyle = L.leafMid; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(wx - ww / 2 + rr() * ww, wy + wh + 8, 5, 0, TAU); ctx.fill(); }
    }
  };
  const ww = w * 0.2, wh = h * 0.32;
  if (o.door !== false) {
    win(x - w * 0.27, ground - h * 0.72, ww, wh);
    // door
    ctx.fillStyle = shade(L.wood, 0.95); ctx.fillRect(x + w * 0.08, ground - h * 0.62, w * 0.24, h * 0.62);
    ctx.fillStyle = shade(L.wood, 0.75); ctx.fillRect(x + w * 0.08, ground - h * 0.62, w * 0.24, 8);
    ctx.fillStyle = "#e7c35a"; ctx.beginPath(); ctx.arc(x + w * 0.27, ground - h * 0.3, 4, 0, TAU); ctx.fill();
    // door step
    ctx.fillStyle = L.groundShade; ctx.fillRect(x + w * 0.05, ground - 6, w * 0.3, 10);
  } else {
    win(x - w * 0.22, ground - h * 0.7, ww, wh); win(x + w * 0.22, ground - h * 0.7, ww, wh);
  }
  win(x, top - w * 0.2, ww * 0.7, wh * 0.6);
  // contact shadow
  ctx.fillStyle = alpha(L.hillShade, 0.55);
  ctx.beginPath(); ctx.ellipse(x + dep * 0.4, ground + 4, w * 0.75, 10, 0, 0, TAU); ctx.fill();
}

/** windmill tower (the sails are dynamic: see sails()) */
export function windmillTower(ctx: Ctx, L: Look, x: number, ground: number, h: number, seed: number) {
  const r = rng(seed);
  const side = litSide(L);
  const wb = h * 0.34, wt = h * 0.2;
  ctx.fillStyle = L.wall;
  ctx.beginPath(); ctx.moveTo(x - wb / 2, ground); ctx.lineTo(x - wt / 2, ground - h); ctx.lineTo(x + wt / 2, ground - h); ctx.lineTo(x + wb / 2, ground); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = alpha(L.wallShade, 0.9);
  ctx.beginPath(); const sx = side > 0 ? -1 : 1;
  ctx.moveTo(x + sx * wb / 2, ground); ctx.lineTo(x + sx * wt / 2, ground - h); ctx.lineTo(x + sx * wt * 0.05, ground - h); ctx.lineTo(x + sx * wb * 0.08, ground); ctx.fill();
  dabs(ctx, r, 40, (r) => [x + range(r, -wb / 2, wb / 2), ground - range(r, 0, h)], [4, 10], [L.wallShade, shade(L.wall, 1.05)], [0.1, 0.25], 0, 1.8);
  ctx.restore();
  // cap
  ctx.fillStyle = L.roof;
  ctx.beginPath(); ctx.moveTo(x - wt * 0.75, ground - h + 4); ctx.quadraticCurveTo(x, ground - h - h * 0.3, x + wt * 0.75, ground - h + 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = alpha(L.roofShade, 0.8);
  ctx.beginPath(); ctx.moveTo(x + sx * wt * 0.75, ground - h + 4); ctx.quadraticCurveTo(x + sx * wt * 0.2, ground - h - h * 0.25, x, ground - h - h * 0.15); ctx.lineTo(x, ground - h + 4); ctx.fill();
  // door + window
  ctx.fillStyle = L.wood; ctx.beginPath(); ctx.moveTo(x - wb * 0.13, ground); ctx.lineTo(x - wb * 0.13, ground - h * 0.18); ctx.arc(x, ground - h * 0.18, wb * 0.13, Math.PI, 0); ctx.lineTo(x + wb * 0.13, ground); ctx.fill();
  ctx.fillStyle = L.window; ctx.fillRect(x - wt * 0.12, ground - h * 0.62, wt * 0.24, h * 0.1);
  ctx.fillStyle = alpha(L.hillShade, 0.5); ctx.beginPath(); ctx.ellipse(x, ground + 3, wb * 0.8, 9, 0, 0, TAU); ctx.fill();
}

/** four lattice sails at angle a (dynamic, drawn every frame) */
export function sails(ctx: Ctx, L: Look, x: number, y: number, len: number, a: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  for (let i = 0; i < 4; i++) {
    ctx.save(); ctx.rotate((i * Math.PI) / 2);
    ctx.fillStyle = L.wood; ctx.fillRect(-len * 0.025, 0, len * 0.05, len);
    ctx.fillStyle = alpha(shade(L.wall, 0.96), 0.92); ctx.fillRect(len * 0.03, len * 0.18, len * 0.2, len * 0.8);
    ctx.strokeStyle = L.wood; ctx.lineWidth = len * 0.012;
    for (let j = 0; j <= 6; j++) { const yy = len * (0.18 + 0.8 * j / 6); ctx.beginPath(); ctx.moveTo(len * 0.03, yy); ctx.lineTo(len * 0.23, yy); ctx.stroke(); }
    ctx.strokeRect(len * 0.03, len * 0.18, len * 0.2, len * 0.8);
    ctx.restore();
  }
  ctx.fillStyle = L.wood; ctx.beginPath(); ctx.arc(0, 0, len * 0.06, 0, TAU); ctx.fill();
  ctx.restore();
}

/** winding dirt path from the bottom of the frame to a vanishing point */
export function path(ctx: Ctx, L: Look, x0: number, y0: number, w0: number, x1: number, y1: number, w1: number, bend: number, seed: number) {
  const r = rng(seed);
  const pts = 30;
  const P = (t: number, s: number): [number, number] => {
    const x = x0 + (x1 - x0) * t + Math.sin(t * Math.PI) * bend;
    const y = y0 + (y1 - y0) * Math.pow(t, 0.7);
    const w = w0 + (w1 - w0) * Math.pow(t, 0.6);
    return [x + (s * w) / 2, y];
  };
  ctx.beginPath();
  for (let i = 0; i <= pts; i++) { const p = P(i / pts, -1); i ? ctx.lineTo(...p) : ctx.moveTo(...p); }
  for (let i = pts; i >= 0; i--) ctx.lineTo(...P(i / pts, 1));
  ctx.closePath();
  const g = ctx.createLinearGradient(0, y1, 0, y0); g.addColorStop(0, mix(L.ground, L.haze, 0.4)); g.addColorStop(1, L.ground);
  ctx.save(); ctx.fillStyle = g; ctx.fill(); ctx.clip();
  dabs(ctx, r, 260, (r) => { const t = r(); const p = P(t, range(r, -1, 1)); return p; }, [2, 6], [L.groundShade, shade(L.ground, 1.06)], [0.2, 0.5], 0, 1.8);
  ctx.restore();
  // grass tufts along the edges
  ctx.strokeStyle = alpha(L.hillShade, 0.6); ctx.lineWidth = 2;
  for (let i = 0; i < 90; i++) {
    const t = r(); const p = P(t, r() < 0.5 ? -1 : 1); const s = 4 + 14 * (1 - t);
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + range(r, -s * 0.4, s * 0.4), p[1] - s); ctx.stroke();
  }
}

export function fence(ctx: Ctx, L: Look, x0: number, y0: number, x1: number, y1: number, n: number, h: number) {
  ctx.strokeStyle = L.wood; ctx.lineCap = "round";
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, hh = h * (1 - 0.3 * t);
    ctx.lineWidth = 7 * (1 - 0.4 * t); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - hh); ctx.stroke();
  }
  ctx.lineWidth = 4;
  for (const f of [0.45, 0.8]) { ctx.beginPath(); ctx.moveTo(x0, y0 - h * f); ctx.lineTo(x1, y1 - h * f * 0.7); ctx.stroke(); }
}

/** a laundry line between two poles; cloths hang (wind = 0) or flap (wind > 0). Dynamic. */
export function laundry(ctx: Ctx, L: Look, x0: number, x1: number, y: number, t: number, wind: number, seed: number) {
  const r = rng(seed);
  ctx.strokeStyle = L.wood; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(x0, y + 260); ctx.lineTo(x0, y - 10); ctx.moveTo(x1, y + 260); ctx.lineTo(x1, y - 10); ctx.stroke();
  const sag = 40;
  const ly = (x: number) => y + sag * Math.sin(Math.PI * (x - x0) / (x1 - x0));
  ctx.strokeStyle = alpha("#f4f0e4", 0.9); ctx.lineWidth = 2;
  ctx.beginPath(); for (let x = x0; x <= x1; x += 8) x === x0 ? ctx.moveTo(x, ly(x)) : ctx.lineTo(x, ly(x)); ctx.stroke();
  const cols = ["#f6f1e6", "#d9554a", "#e8c35e", "#7fb0d8", "#f6f1e6"];
  let x = x0 + 30;
  let i = 0;
  while (x < x1 - 60) {
    const cw = range(r, 50, 90), chh = range(r, 60, 110);
    const ph = t * 6 + i * 1.3;
    const flap = wind * (0.55 + 0.25 * Math.sin(ph));
    const col = cols[i % cols.length];
    ctx.save(); ctx.translate(x, ly(x + cw / 2));
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(cw, 0);
    const sx = flap * chh * 0.9, sy = chh * (1 - flap * 0.55);
    ctx.quadraticCurveTo(cw + sx * 0.6, sy * 0.5 + Math.sin(ph * 1.7) * 8 * wind, cw + sx, sy);
    ctx.lineTo(sx, sy);
    ctx.quadraticCurveTo(sx * 0.4, sy * 0.5 - Math.sin(ph * 1.3) * 8 * wind, 0, 0);
    ctx.fill();
    ctx.fillStyle = alpha(L.celShadow, 0.45);
    ctx.beginPath(); ctx.moveTo(cw * 0.6, 0); ctx.lineTo(cw, 0); ctx.lineTo(cw + sx, sy); ctx.lineTo(cw * 0.6 + sx, sy); ctx.fill();
    ctx.fillStyle = L.wood; ctx.fillRect(4, -4, 5, 10); ctx.fillRect(cw - 9, -4, 5, 10);
    ctx.restore();
    x += cw + range(r, 15, 40); i++;
  }
}
