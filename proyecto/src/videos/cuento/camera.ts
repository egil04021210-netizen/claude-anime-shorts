// Multiplane camera (the anime rostrum camera): every layer has a parallax factor p (0 = infinitely far sky,
// 1 = the plane the characters stand on, > 1 = foreground). The camera pans in x/y, zooms (z) and rolls.
// Keys are interpolated with smootherstep; every hold keeps a tiny creep so nothing ever looks frozen.
import { smooth, lerp, clamp } from "./rand";

export type Cam = { x: number; y: number; z: number; roll: number };
export type Key = { f: number; x?: number; y?: number; z?: number; roll?: number; ease?: "smooth" | "linear" | "out" | "in" };

/** interpolate keys at local frame f (keys sorted by f; missing values carry over from the previous key) */
export function camAt(keys: Key[], f: number, creep = 0.00025): Cam {
  const full: Cam[] = [];
  let prev: Cam = { x: 0, y: 0, z: 1, roll: 0 };
  for (const k of keys) { prev = { x: k.x ?? prev.x, y: k.y ?? prev.y, z: k.z ?? prev.z, roll: k.roll ?? prev.roll }; full.push(prev); }
  let i = 0;
  while (i < keys.length - 1 && f >= keys[i + 1].f) i++;
  const a = full[i], ka = keys[i];
  let c: Cam;
  if (i >= keys.length - 1 || f <= keys[0].f) {
    c = { ...(f <= keys[0].f ? full[0] : a) };
  } else {
    const b = full[i + 1], kb = keys[i + 1];
    const u = clamp((f - ka.f) / (kb.f - ka.f));
    const e = kb.ease === "linear" ? u : kb.ease === "out" ? 1 - Math.pow(1 - u, 3) : kb.ease === "in" ? u * u * u : smooth(u);
    c = { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), z: a.z * Math.pow(b.z / a.z, e), roll: lerp(a.roll, b.roll, e) };
  }
  c.z *= 1 + creep * f; // slow push-in through the whole shot
  return c;
}

/** apply the camera for a layer of parallax p. Design frame = 1080 x 1920, k = device px per design px. */
export function applyCam(ctx: CanvasRenderingContext2D, cam: Cam, p: number, k: number, shake = [0, 0]) {
  const zp = Math.pow(cam.z, p);
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.translate(540 + shake[0], 960 + shake[1]);
  ctx.rotate(cam.roll);
  ctx.scale(zp, zp);
  ctx.translate(-cam.x * p, -cam.y * p);
  return zp;
}

/** impact shake: flips sign every frame, decays over n frames (from the original skill's "kicks") */
export function kick(f: number, at: number[], amp = 14, n = 8): [number, number] {
  for (const a of at) {
    const d = f - a;
    if (d >= 0 && d < n) {
      const s = (d % 2 ? -1 : 1) * amp * (1 - d / n);
      return [s, -s * 0.6];
    }
  }
  return [0, 0];
}
