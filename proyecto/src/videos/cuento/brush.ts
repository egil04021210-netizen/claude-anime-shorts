// Painting primitives for hand-painted (gouache / poster colour) backgrounds, the way 80s-90s anime backgrounds were
// made: flat colour masses, soft gradients, visible brush dabs at the edges of light, no outlines on the background.
// All sizes are in design pixels (frame = 1080 x 1920); painters run once per scene and are cached (scenes.ts).
import { Rnd, rng, range, alpha, fbm1, clamp } from "./rand";

export type Ctx = CanvasRenderingContext2D;

export function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  // CPU-backed 2D context: GPU canvases can be evicted under memory pressure while rendering (corrupt frames)
  c.getContext("2d", { willReadFrequently: true });
  return c;
}

/** vertical gradient fill of a rect, stops = [[t, colour], ...] */
export function gradV(ctx: Ctx, x: number, y: number, w: number, h: number, stops: [number, string][]) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  for (const [t, c] of stops) g.addColorStop(clamp(t), c);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

/** irregular round blob (wobbly ellipse) as the current path */
export function blobPath(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, seed: number, wob = 0.1, n = 26) {
  ctx.beginPath();
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const m = 1 + wob * fbm1(i * 0.7 + seed * 3.1, seed, 2);
    pts.push([cx + Math.cos(a) * rx * m, cy + Math.sin(a) * ry * m]);
  }
  // smooth closed curve through midpoints
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n], q = pts[(i + 1) % n];
    const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.quadraticCurveTo(p[0], p[1], mx, my);
  }
  ctx.closePath();
}

export function blob(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, fill: string, seed: number, wob = 0.1) {
  blobPath(ctx, cx, cy, rx, ry, seed, wob);
  ctx.fillStyle = fill;
  ctx.fill();
}

/** brush dabs: short soft strokes at random points that `where` accepts (return [x,y] or null) */
export function dabs(ctx: Ctx, r: Rnd, n: number, where: (r: Rnd) => [number, number] | null, size: [number, number],
  colors: string[], a: [number, number] = [0.15, 0.4], angle = -0.5, stretch = 2.2) {
  for (let i = 0; i < n; i++) {
    const p = where(r);
    if (!p) continue;
    const s = range(r, size[0], size[1]);
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(angle + range(r, -0.35, 0.35));
    ctx.fillStyle = alpha(colors[Math.floor(r() * colors.length)], range(r, a[0], a[1]));
    ctx.beginPath();
    ctx.ellipse(0, 0, s * stretch * 0.5, s * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** paper / poster-colour grain: a faint multiply noise over the painted layer (keeps big flat areas alive) */
let PAPER: HTMLCanvasElement | null = null;
export function paper(ctx: Ctx, w: number, h: number, amount = 0.06) {
  if (!PAPER) {
    PAPER = canvas(256, 256);
    const p = PAPER.getContext("2d")!;
    const im = p.createImageData(256, 256);
    const r = rng(77);
    for (let i = 0; i < 256 * 256; i++) {
      const v = 200 + r() * 55;
      im.data[i * 4] = v; im.data[i * 4 + 1] = v; im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255;
    }
    p.putImageData(im, 0, 0);
  }
  ctx.save();
  ctx.globalAlpha = amount;
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = ctx.createPattern(PAPER, "repeat")!;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** soft glow disc (sun, lamp, window light) */
export function glow(ctx: Ctx, x: number, y: number, r: number, color: string, a = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, alpha(color, a));
  g.addColorStop(0.35, alpha(color, a * 0.45));
  g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** blur a whole canvas in place (used for painted softness and for depth of field) */
export function blurCanvas(c: HTMLCanvasElement, px: number) {
  if (px <= 0.05) return c;
  const o = canvas(c.width, c.height);
  const x = o.getContext("2d")!;
  x.filter = `blur(${px}px)`;
  x.drawImage(c, 0, 0);
  return o;
}

/** a ridge line y(x) from fractal noise, for mountains / hills */
export function ridge(x: number, base: number, amp: number, freq: number, seed: number, oct = 4) {
  return base - amp * (0.5 + 0.5 * fbm1(x * freq, seed, oct));
}

export { rng };
