// Frame compositor for "El huerfanito" (same as ../cuento/render.ts, with this story's shots and scenes)
//: scene layers (cached) + dynamic items + cast + overlays -> work canvas -> crossfade -> film post.
import { SHOTS, SHOT_RANGES, FPS, Shot } from "./story";
import { layerCanvas, Env } from "../cuento/scenes";
import { SCENES } from "./scenes";
import { getLook, setStyle, boils, StyleName } from "../cuento/style";
import { camAt, applyCam, kick } from "../cuento/camera";
import { post } from "../cuento/post";
import { canvas } from "../cuento/brush";
import { clamp } from "../cuento/rand";

let WORK_A: HTMLCanvasElement | null = null, WORK_B: HTMLCanvasElement | null = null;

function shotIndex(f: number) {
  for (let i = 0; i < SHOT_RANGES.length; i++) if (f >= SHOT_RANGES[i].a && f < SHOT_RANGES[i].b) return i;
  return SHOT_RANGES.length - 1;
}

function drawShot(work: HTMLCanvasElement, si: number, f: number) {
  const S: Shot = SHOTS[si];
  const ctx = work.getContext("2d")!;
  const k = work.height / 1920;
  const lf = f - SHOT_RANGES[si].a;
  const L = getLook(S.light);
  const scene = SCENES[S.scene];
  const tA = Math.floor(f / 2) * 2 / FPS; // animation on twos
  const cam = camAt(S.keys, lf);
  const sh = kick(lf, S.kicks ?? []);
  const env: Env = { t: tA, f, L, light: S.light, wind: S.wind ? S.wind(lf) : 0, windDir: S.windDir ?? 1, k };
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = L.skyHorizon; ctx.fillRect(0, 0, work.width, work.height);
  for (const it of scene.items) {
    if (S.hide?.includes(it.id)) continue;
    ctx.save();
    const zp = applyCam(ctx, cam, it.p, k, [sh[0] * Math.min(1, it.p), sh[1] * Math.min(1, it.p)]);
    if (it.kind === "layer") {
      const c = layerCanvas(scene.id, it, S.light, k, S.blur?.[it.id] ?? 0, boils(it.id) ? Math.floor(f / 4) % 3 : 0);
      const [x, y, w, h] = it.rect;
      ctx.drawImage(c, x, y, w, h);
    } else if (it.kind === "dyn") it.draw(ctx, env);
    else if (it.kind === "slot" && S.cast) S.cast(ctx, env, lf, zp);
    ctx.restore();
  }
  if (S.over) {
    ctx.save(); ctx.setTransform(k, 0, 0, k, 0, 0); ctx.translate(540 + sh[0], 960 + sh[1]);
    S.over(ctx, env, lf);
    ctx.restore();
  }
}

export function renderFrame(out: HTMLCanvasElement, f: number, style: StyleName = "anime") {
  setStyle(style);
  const W = out.width, H = out.height;
  if (!WORK_A || WORK_A.width !== W || WORK_A.height !== H) { WORK_A = canvas(W, H); WORK_B = canvas(W, H); }
  const si = shotIndex(f);
  const S = SHOTS[si];
  const lf = f - SHOT_RANGES[si].a;
  drawShot(WORK_A, si, f);
  // crossfade from the previous shot (which keeps running underneath)
  if (S.xfade && lf < S.xfade && si > 0) {
    drawShot(WORK_B!, si - 1, f);
    const a = WORK_B!.getContext("2d")!;
    a.setTransform(1, 0, 0, 1, 0, 0);
    a.globalAlpha = clamp((lf + 1) / (S.xfade + 1));
    a.drawImage(WORK_A, 0, 0);
    a.globalAlpha = 1;
    [WORK_A, WORK_B] = [WORK_B!, WORK_A];
  }
  const ctx = out.getContext("2d")!;
  const flash = S.flash !== undefined && lf >= S.flash && lf < S.flash + 8 ? 0.55 * (1 - (lf - S.flash) / 8) : 0;
  const n = SHOT_RANGES[si].b - SHOT_RANGES[si].a;
  const fade = S.fadeOut && lf > n - S.fadeOut ? clamp((lf - (n - S.fadeOut)) / S.fadeOut) : 0;
  post(WORK_A, ctx, getLook(S.light), f, { flash, fade, ...(S.post ?? {}) });
}
