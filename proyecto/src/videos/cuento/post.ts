// Film post: what makes a clean digital render read as a retro anime print / broadcast.
// Order: grade (saturation, lifted shadows toward the light's lift colour, warm gain) -> halation (bright areas bloom
// softly, warm) -> vignette -> film grain (fine, ~2 % strength, changes every frame) -> gate weave (sub-pixel jitter).
// Every pixel-sized value scales with output height / 1920.
import { Look } from "./look";
import { rng, noise1, alpha } from "./rand";
import { canvas } from "./brush";
import { stylePost, texture } from "./style";

let SMALL: HTMLCanvasElement | null = null;
const GRAIN: HTMLCanvasElement[] = [];

function grainTiles() {
  if (GRAIN.length) return GRAIN;
  for (let s = 0; s < 6; s++) {
    const c = canvas(384, 384), x = c.getContext("2d")!;
    const im = x.createImageData(384, 384), r = rng(900 + s);
    for (let i = 0; i < 384 * 384; i++) {
      const v = 128 + (r() + r() + r() - 1.5) * 90;
      im.data[i * 4] = v; im.data[i * 4 + 1] = v; im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    GRAIN.push(c);
  }
  return GRAIN;
}

export type PostOpts = { grain?: number; weave?: number; halation?: number; vignette?: number; flash?: number; fade?: number };

export function post(src: HTMLCanvasElement, dst: CanvasRenderingContext2D, L: Look, f: number, o: PostOpts = {}) {
  const W = src.width, H = src.height, k = H / 1920;
  const g = L.grade;
  // gate weave: tiny, slow, film-like (not a shake)
  const SP = stylePost();
  const wv = (o.weave ?? SP.weave) * 0.7 * k;
  const dx = noise1(f * 0.21, 61) * wv, dy = noise1(f * 0.17, 67) * wv * 1.4;
  dst.save();
  dst.setTransform(1, 0, 0, 1, 0, 0);
  dst.fillStyle = "#000"; dst.fillRect(0, 0, W, H);
  dst.filter = `saturate(${g.sat}) contrast(1.03)`;
  dst.drawImage(src, dx - 2 * k, dy - 2 * k, W + 4 * k, H + 4 * k);
  dst.filter = "none";
  // lifted shadows toward the lift colour (screen), warm/cool gain on highlights (multiply)
  dst.globalCompositeOperation = "screen"; dst.fillStyle = alpha(g.lift, 0.55); dst.fillRect(0, 0, W, H);
  dst.globalCompositeOperation = "multiply"; dst.fillStyle = g.gain; dst.fillRect(0, 0, W, H);
  // halation / soft bloom
  const hal = (o.halation ?? 1) * g.halation;
  if (hal > 0) {
    const sw = Math.round(W / 6), sh = Math.round(H / 6);
    if (!SMALL || SMALL.width !== sw) SMALL = canvas(sw, sh);
    const s = SMALL.getContext("2d")!;
    s.globalCompositeOperation = "source-over";
    s.filter = "brightness(0.95) contrast(2.6) saturate(1.3) blur(5px)";
    s.drawImage(src, 0, 0, sw, sh);
    s.filter = "none";
    s.globalCompositeOperation = "multiply"; s.fillStyle = "#ffcfa0"; s.fillRect(0, 0, sw, sh);
    dst.globalCompositeOperation = "screen"; dst.globalAlpha = hal;
    dst.drawImage(SMALL, 0, 0, W, H);
    dst.globalAlpha = 1;
  }
  // vignette
  dst.globalCompositeOperation = "multiply";
  const v = (o.vignette ?? 1) * g.vignette;
  const rg = dst.createRadialGradient(W / 2, H * 0.48, H * 0.25, W / 2, H * 0.5, H * 0.75);
  rg.addColorStop(0, "rgba(255,255,255,1)"); rg.addColorStop(1, `rgba(${(255 * (1 - v)) | 0},${(255 * (1 - v * 0.95)) | 0},${(255 * (1 - v * 0.8)) | 0},1)`);
  dst.fillStyle = rg; dst.fillRect(0, 0, W, H);
  // grain
  // canvas / paper texture (van gogh: linen weave, picasso: paper)
  if (SP.texture) {
    dst.globalCompositeOperation = "overlay"; dst.globalAlpha = SP.textureA;
    const pt = dst.createPattern(texture(SP.texture), "repeat")!;
    pt.setTransform(new DOMMatrix().scale(Math.max(1, k * 1.5)));
    dst.fillStyle = pt; dst.fillRect(0, 0, W, H); dst.globalAlpha = 1;
  }
  const gr = o.grain ?? SP.grain;
  if (gr > 0) {
    const tiles = grainTiles(), t = tiles[f % tiles.length];
    dst.globalCompositeOperation = "overlay"; dst.globalAlpha = gr;
    const r = rng(f * 7 + 1);
    const pat = dst.createPattern(t, "repeat")!;
    const sc = Math.max(1, k * 1.1);
    pat.setTransform(new DOMMatrix().translate(r() * 384, r() * 384).scale(sc));
    dst.fillStyle = pat; dst.fillRect(0, 0, W, H);
    dst.globalAlpha = 1;
  }
  dst.globalCompositeOperation = "source-over";
  if (o.flash) { dst.fillStyle = `rgba(255,252,240,${o.flash.toFixed(3)})`; dst.fillRect(0, 0, W, H); }
  if (o.fade) { dst.fillStyle = `rgba(8,8,20,${o.fade.toFixed(3)})`; dst.fillRect(0, 0, W, H); }
  dst.restore();
}
