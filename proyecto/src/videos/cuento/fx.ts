// Dynamic effects drawn every frame: wind in the grass, wind streaks, flying leaves, fireflies, sparkles, light rays,
// dust motes. All of them are deterministic functions of time t (seconds) so any frame renders the same every time.
import { Look } from "./look";
import { rng, range, alpha, noise1, shade, clamp, mix } from "./rand";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** wind field: base strength + travelling gust waves (what makes grass "wave" across a field) */
export function gust(x: number, t: number, wind: number, dir = 1) {
  if (wind <= 0) return 0.02 * Math.sin(t * 1.3 + x * 0.01); // still air: the faintest life
  const wave = 0.5 + 0.5 * Math.sin(t * 3.2 - x * dir * 0.006) * (0.7 + 0.3 * noise1(t * 0.6 + x * 0.002, 4));
  return wind * (0.35 + 0.65 * wave);
}

/** a band of grass blades between y0 (back) and y1 (front), swaying with gust(); size grows toward the front */
export function grass(ctx: Ctx, L: Look, x0: number, x1: number, y0: number, y1: number, n: number, h: [number, number],
  t: number, wind: number, dir: number, seed: number, cols?: string[]) {
  const r = rng(seed);
  const colors = cols ?? [mix(L.hillMid, L.hillShade, 0.45), L.hillMid, L.hillLit, shade(L.hillLit, 1.08, 0.05), mix(L.hillMid, L.hillLit, 0.5)];
  const blades = Array.from({ length: n }, () => {
    const y = range(r, y0, y1);
    const d = (y - y0) / Math.max(1, y1 - y0);
    return { x: range(r, x0, x1), y, hh: range(r, h[0], h[1]) * (0.55 + 0.45 * d), w: range(r, 4, 8) * (0.6 + 0.6 * d), c: colors[Math.floor(r() * colors.length)], ph: r() * TAU, lean: range(r, -0.25, 0.25) };
  });
  blades.sort((a, b) => a.y - b.y);
  for (const b of blades) {
    const g = gust(b.x, t, wind, dir);
    const a = b.lean + dir * g * 1.1 + 0.05 * Math.sin(t * 2.1 + b.ph) * (0.3 + g);
    const tipX = b.x + Math.sin(a) * b.hh, tipY = b.y - Math.cos(a) * b.hh;
    const cx = b.x + Math.sin(a * 0.45) * b.hh * 0.55, cy = b.y - Math.cos(a * 0.45) * b.hh * 0.55;
    ctx.fillStyle = b.c;
    ctx.beginPath();
    ctx.moveTo(b.x - b.w / 2, b.y);
    ctx.quadraticCurveTo(cx - b.w * 0.3, cy, tipX, tipY);
    ctx.quadraticCurveTo(cx + b.w * 0.3, cy, b.x + b.w / 2, b.y);
    ctx.closePath(); ctx.fill();
  }
}

/** retro-anime wind lines: long thin white curves sliding across the frame */
export function windLines(ctx: Ctx, t: number, amount: number, area: [number, number, number, number], dir = 1, seed = 3) {
  if (amount <= 0.01) return;
  const [x0, y0, x1, y1] = area;
  const r = rng(seed);
  ctx.save(); ctx.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const speed = range(r, 900, 1500), len = range(r, 260, 520), y = range(r, y0, y1), ph = r();
    const span = x1 - x0 + len * 2;
    const head = ((t * speed + ph * span) % span) - len;
    const x = dir > 0 ? x0 + head : x1 - head;
    const amp = range(r, 20, 60), wob = range(r, 0.004, 0.009);
    ctx.strokeStyle = `rgba(255,255,255,${(0.55 * amount).toFixed(3)})`;
    ctx.lineWidth = range(r, 2.5, 5);
    ctx.beginPath();
    for (let k = 0; k <= 24; k++) {
      const u = k / 24, xx = x - dir * len * u;
      const yy = y + Math.sin(xx * wob + t * 2 + i) * amp * (0.5 + u);
      k ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
    }
    ctx.stroke();
    // little curl at the head of some lines
    if (i % 3 === 0) {
      ctx.beginPath(); ctx.arc(x + dir * 18, y + Math.sin(x * wob + t * 2 + i) * amp * 0.5 - 18, 18, Math.PI * 0.5, Math.PI * 2.1); ctx.stroke();
    }
  }
  ctx.restore();
}

/** leaves / petals carried by the wind */
export function leaves(ctx: Ctx, L: Look, t: number, amount: number, area: [number, number, number, number], dir = 1, seed = 8, n = 40, petals = false) {
  if (amount <= 0.01) return;
  const [x0, y0, x1, y1] = area;
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const sp = range(r, 500, 1100), ph = r(), y = range(r, y0, y1), size = range(r, 10, 22) * (petals ? 0.7 : 1);
    if (r() > amount) { r(); continue; }
    const span = x1 - x0 + 200;
    const u = ((t * sp + ph * span) % span) - 100;
    const x = dir > 0 ? x0 + u : x1 - u;
    const yy = y + Math.sin(t * 3 + i) * 40 + noise1(t * 0.8 + i, 2) * 60 - u * 0.12;
    const rot = t * range(r, 4, 9) + i;
    const flip = Math.cos(t * range(r, 5, 10) + i);
    ctx.save(); ctx.translate(x, yy); ctx.rotate(rot); ctx.scale(1, Math.max(0.15, Math.abs(flip)));
    ctx.fillStyle = petals ? (flip > 0 ? "#fff2f0" : "#f7c9cf") : (flip > 0 ? L.leafLit : L.leafMid);
    ctx.beginPath(); ctx.ellipse(0, 0, size, size * 0.45, 0, 0, TAU); ctx.fill();
    if (!petals) { ctx.strokeStyle = alpha(L.leafShade, 0.8); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-size, 0); ctx.lineTo(size, 0); ctx.stroke(); }
    ctx.restore();
  }
}

export function fireflies(ctx: Ctx, t: number, n: number, area: [number, number, number, number], seed = 21, a = 1) {
  const [x0, y0, x1, y1] = area;
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const bx = range(r, x0, x1), by = range(r, y0, y1), ph = r() * TAU, sp = range(r, 0.3, 0.8);
    const x = bx + noise1(t * sp + i * 3.3, 7) * 70, y = by + noise1(t * sp + i * 5.1, 9) * 50;
    const on = clamp(0.5 + 0.5 * Math.sin(t * range(r, 1.5, 3) + ph)) * a;
    if (on < 0.05) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 26);
    g.addColorStop(0, `rgba(255,250,190,${(0.95 * on).toFixed(3)})`);
    g.addColorStop(0.25, `rgba(220,255,140,${(0.45 * on).toFixed(3)})`);
    g.addColorStop(1, "rgba(200,255,120,0)");
    ctx.fillStyle = g; ctx.fillRect(x - 26, y - 26, 52, 52);
  }
}

/** 4-point twinkle stars (magic) */
export function sparkles(ctx: Ctx, x: number, y: number, t: number, n: number, rad: number, a = 1, seed = 31) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const ang = r() * TAU, d = range(r, 0.2, 1) * rad, ph = r() * TAU, s = range(r, 6, 16);
    const life = clamp(Math.sin(t * range(r, 2, 4) + ph)) * a;
    if (life < 0.05) continue;
    const px = x + Math.cos(ang + t * 0.4) * d, py = y + Math.sin(ang + t * 0.4) * d - (t * 30 + i * 13) % 60;
    ctx.fillStyle = `rgba(255,255,240,${life.toFixed(3)})`;
    ctx.beginPath();
    const S = s * life;
    ctx.moveTo(px, py - S); ctx.quadraticCurveTo(px, py, px + S * 0.35, py); ctx.quadraticCurveTo(px, py, px, py + S);
    ctx.quadraticCurveTo(px, py, px - S * 0.35, py); ctx.quadraticCurveTo(px, py, px, py - S); ctx.fill();
  }
}

/** god rays from the sun (screen blend) */
export function rays(ctx: Ctx, L: Look, sx: number, sy: number, t: number, a: number, len = 2600) {
  if (a <= 0) return;
  ctx.save(); ctx.globalCompositeOperation = "screen";
  const r = rng(41);
  for (let i = 0; i < 9; i++) {
    const ang = Math.PI * 0.5 + range(r, -0.9, 0.9) + Math.sin(t * 0.2 + i) * 0.02;
    const w = range(r, 0.02, 0.06);
    const g = ctx.createLinearGradient(sx, sy, sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    g.addColorStop(0, alpha(L.sun.color, 0.22 * a)); g.addColorStop(1, alpha(L.sun.color, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(ang - w) * len, sy + Math.sin(ang - w) * len);
    ctx.lineTo(sx + Math.cos(ang + w) * len, sy + Math.sin(ang + w) * len); ctx.fill();
  }
  ctx.restore();
}

/** floating dust / pollen motes in sunlight */
export function motes(ctx: Ctx, t: number, n: number, area: [number, number, number, number], col: string, seed = 51, a = 1) {
  const [x0, y0, x1, y1] = area;
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = range(r, x0, x1) + noise1(t * 0.3 + i, 3) * 40 + t * 8, y = range(r, y0, y1) + noise1(t * 0.25 + i * 2, 5) * 40 - t * 5;
    const s = range(r, 1.5, 4), on = (0.4 + 0.6 * Math.abs(Math.sin(t + i))) * a;
    ctx.fillStyle = alpha(col, 0.55 * on);
    ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
  }
}

export { mix };
