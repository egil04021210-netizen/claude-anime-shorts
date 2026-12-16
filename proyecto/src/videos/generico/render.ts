// Motor genérico: dibuja CUALQUIER cuento a partir de su plan (escenas.json) y sus tiempos (timing.json).
// Reutiliza los escenarios pintados (valle, sendero, loma, cementerio), la fábrica de personajes y el post de película.
import { layerCanvas, Env, Scene } from "../cuento/scenes";
import { SCENES as SH, petals } from "../huerfanito/scenes";
import { getLook, setStyle, boils, StyleName } from "../cuento/style";
import { camAt, applyCam, Key } from "../cuento/camera";
import { post } from "../cuento/post";
import { canvas, glow } from "../cuento/brush";
import * as FX from "../cuento/fx";
import { clamp, lerp, rng, smooth, alpha } from "../cuento/rand";
import { LightName } from "../cuento/look";
import { personaje, dibujar, puntos, corona, Personaje, Pose } from "../../personajes";
import { Plan, Plano, Timing, EnPlano, Hora, Lugar } from "./plan";

// ------------------------------------------------------------------------------------------------ catálogos
const LUZ: Record<Hora, LightName> = { dia: "day", manana: "day", alba: "alba", tarde: "tarde", atardecer: "golden", ocaso: "ocaso", noche: "night" };

/** dónde se para la gente en cada lugar: escenario, plano de los personajes (p), suelo (G), centro (cx) y tamaño base */
const LUGARES: Record<Lugar, { scene: Scene; p: number; G: number; cx: number; s: number; ancho: number }> = {
  casa: { scene: SH.valle, p: 0.8, G: 742, cx: -150, s: 0.5, ancho: 230 },
  campo: { scene: SH.valle, p: 0.8, G: 742, cx: 120, s: 0.5, ancho: 260 },
  camino: { scene: SH.sendero, p: 0.85, G: 720, cx: -150, s: 0.5, ancho: 260 },
  pueblo: { scene: SH.sendero, p: 0.85, G: 720, cx: -60, s: 0.5, ancho: 260 },
  cerro: { scene: SH.loma, p: 0.8, G: 660, cx: 0, s: 0.52, ancho: 260 },
  iglesia: { scene: SH.cementerio, p: 0.8, G: 720, cx: 60, s: 0.5, ancho: 260 },
  cementerio: { scene: SH.cementerio, p: 0.8, G: 720, cx: 60, s: 0.5, ancho: 260 },
};

/** estatura relativa según edad y sexo (la fábrica dibuja a todos de 1000 unidades) */
function estatura(pj: Personaje) {
  const e = pj.edad;
  const base = e <= 3 ? 0.55 : e <= 6 ? 0.66 : e <= 9 ? 0.75 : e <= 12 ? 0.85 : e <= 15 ? 0.94 : 1.0;
  return base * (pj.sexo === "m" && e > 12 ? 0.94 : 1) * (e >= 65 ? 0.95 : 1) * pj.R.estatura;
}

const aim = (p: number, wx: number, wy: number, zp: number, sx = 0, sy = 0) => ({ x: (wx - sx / zp) / p, y: (wy - sy / zp) / p, z: Math.pow(zp, 1 / p) });

function blinkAt(t: number, seed = 1, fps = 30) {
  const r = rng(seed);
  let at = 0.6 + r() * 1.5;
  while (at < 300) {
    const d = t - at;
    if (d >= 0 && d < 4 / fps) return d < 2 / fps ? 1 : 0.6;
    at += 2 + r() * 2.2;
  }
  return 0;
}

// ------------------------------------------------------------------------------------------------ preparar el plan
type Cast = { c: EnPlano; pj: Personaje; s: number; x0: number; base: NonNullable<Pose["base"]>; dir: number; seed: number };
type Shot = { pl: Plano; a: number; b: number; L: LightName; keys: Key[]; lug: typeof LUGARES[Lugar]; cast: Cast[]; words: { f: number; fe: number }[] };

let CACHE: { key: Plan; timing: Timing; shots: Shot[]; reparto: Record<string, Personaje> } | null = null;

function preparar(plan: Plan, timing: Timing) {
  if (CACHE && CACHE.key === plan && CACHE.timing === timing) return CACHE;
  const reparto: Record<string, Personaje> = {};
  for (const [k, spec] of Object.entries(plan.reparto)) reparto[k] = personaje(spec);
  const shots: Shot[] = plan.planos.map((pl, i) => {
    const r = timing.shots[Math.min(i, timing.shots.length - 1)];
    const lug = LUGARES[pl.lugar] ?? LUGARES.campo;
    const n = Math.max(1, r.b - r.a);
    const cast: Cast[] = (pl.personajes ?? []).map((c, j) => {
      const pj = reparto[c.quien];
      const base = (c.pose ?? "pie") as NonNullable<Pose["base"]>;
      const dir = c.pose === "camina" ? (c.hacia ?? 1) : c.mira === "izq" ? -1 : c.mira === "der" ? 1 : 0;
      return { c, pj, s: lug.s * estatura(pj), x0: lug.cx + (c.x ?? 0) * lug.ancho, base, dir, seed: i * 7 + j + 1 };
    });
    // encuadre: a quién mira la cámara y cuánto se acerca
    const xs = cast.length ? cast.map((k) => k.x0 + (k.base === "camina" ? k.dir * 90 : 0)) : [lug.cx];
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const alto = cast.length ? Math.max(...cast.map((k) => k.s * puntos(k.pj, k.base).alto)) : lug.s * 1000;
    const enc = pl.encuadre ?? "general";
    let z = enc === "cerca" ? clamp(1550 / alto, 1.6, 7.5) : enc === "medio" ? clamp(820 / alto, 1.3, 3.0) : clamp(460 / alto, 1.0, 1.5);
    let wy = enc === "cerca" ? lug.G - alto * 0.86 : enc === "medio" ? lug.G - alto * 0.6 : lug.G - alto * 0.45 - 60;
    const sy = enc === "cerca" ? 40 : 0;
    const spread = Math.max(...xs) - Math.min(...xs);
    if (enc !== "general" && spread * z > 760) z = Math.max(1.2, 760 / Math.max(1, spread));   // que quepan todos
    const k0 = { x: cx, y: wy, z }, k1 = { ...k0 };
    switch (pl.camara ?? "quieta") {
      case "acerca": k0.z = z * 0.86; k1.z = z * 1.06; break;
      case "aleja": k0.z = z * 1.1; k1.z = z * 0.9; break;
      case "izquierda": k0.x = cx + 90; k1.x = cx - 90; break;
      case "derecha": k0.x = cx - 90; k1.x = cx + 90; break;
      case "sube": k1.y = wy - 520; k1.z = z * 0.92; break;
      case "baja": k0.y = wy - 900; k0.z = Math.max(1, z * 0.9); break;
      default: k1.z = z * 1.03;
    }
    const keys: Key[] = [
      { f: 0, ...aim(lug.p, k0.x, k0.y, k0.z, 0, sy) },
      { f: n, ...aim(lug.p, k1.x, k1.y, k1.z, 0, sy), ease: pl.camara === "izquierda" || pl.camara === "derecha" ? "linear" : "smooth" },
    ];
    const words = timing.words.filter((w) => w.f >= r.a && w.f < r.b).map((w) => ({ f: w.f, fe: w.fe }));
    return { pl, a: r.a, b: r.b, L: LUZ[pl.hora] ?? "day", keys, lug, cast, words };
  });
  CACHE = { key: plan, timing, shots, reparto };
  return CACHE;
}

// ------------------------------------------------------------------------------------------------ acciones y objetos
type P2 = [number, number];
function manos(k: Cast, t: number): { manoI?: P2; manoD?: P2; abiertaI?: boolean; abiertaD?: boolean; corona?: number } {
  const q = puntos(k.pj, k.base), W = q.cabezaAncho, d = k.dir || 1;
  const frente = (p: P2, abierta = true) => (d > 0 ? { manoD: p, abiertaD: abierta } : { manoI: p, abiertaI: abierta });
  const atras = (p: P2, abierta = true) => (d > 0 ? { manoI: p, abiertaI: abierta } : { manoD: p, abiertaD: abierta });
  switch (k.c.accion) {
    case "da": return frente([d * 300, q.cintura - 40]);                 // a la altura de la cintura: no tapa al que recibe
    case "recibe": return { ...frente([d * 300, q.cintura - 60]), ...atras([d * 230, q.cintura - 30]) };
    case "abraza": return { ...frente([d * 330, q.pecho + 20]), ...atras([d * 260, q.pecho + 60]), ...(k.c.objeto === "farol" || k.c.objeto === "baston" ? atras([-d * 210, q.cintura + 20], false) : {}) };
    case "abraza_rodillas": return { manoI: [40, q.regazo], manoD: [-40, q.regazo] };
    case "manos_regazo": return { manoI: [-70, q.regazo], manoD: [70, q.regazo] };
    case "reza": return { manoI: [-12, q.pecho], manoD: [12, q.pecho], abiertaI: true, abiertaD: true };
    case "cara_en_manos": return { manoI: [-W * 0.32, q.boca], manoD: [W * 0.32, q.boca], abiertaI: true, abiertaD: true };
    case "brazos_arriba": return { manoI: [-270, q.coronilla + 120], manoD: [240, q.coronilla + 100], abiertaI: true, abiertaD: true };
    case "saluda": return frente([d * 250 + Math.sin(t * 12) * 35, q.coronilla + 160]);
    case "senala": return frente([d * 430, q.ojos + 80]);
    case "mano_oreja": return atras([-d * W * 0.78, q.cabeza - 20]);   // la mano de atrás, detrás de la oreja
    case "toca_flauta": { const f = flauta(k); return { manoI: lerp2(f[0], f[1], d > 0 ? 0.35 : 0.72), manoD: lerp2(f[0], f[1], d > 0 ? 0.72 : 0.35) }; }
  }
  if (k.c.objeto === "farol" || k.c.objeto === "baston") return frente([d * 250, q.cintura + 20], false);
  if (k.c.objeto === "corona") return { manoI: [-60, q.pecho + 120], manoD: [60, q.pecho + 120], corona: 1 };
  return {};
}
const lerp2 = (a: P2, b: P2, u: number): P2 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
/** la flauta va de la boca hacia adelante y abajo */
function flauta(k: Cast): [P2, P2] {
  const q = puntos(k.pj, k.base), d = k.dir || 1;
  return [[d * q.cabezaAncho * 0.22, q.boca + 8], [d * q.cabezaAncho * 1.75, q.boca + q.cabezaAncho * 1.05]];
}

function objeto(ctx: CanvasRenderingContext2D, e: Env, k: Cast, hands: ReturnType<typeof manos>, lw: number) {
  const o = k.c.objeto, d = k.dir || 1, q = puntos(k.pj, k.base);
  // con las manos ocupadas (abrazo, dar algo) el farol o el bastón van en la mano de atrás
  const ocupada = !!k.c.accion && k.c.accion !== "da";
  const front = ocupada && (o === "farol" || o === "baston") ? [-d * 210, q.cintura + 20] as P2 : (d > 0 ? hands.manoD : hands.manoI) ?? [d * 250, q.cintura];
  if (k.c.accion === "toca_flauta" || (o === "flauta" && k.c.accion !== "da")) {
    const [a, b] = k.c.accion === "toca_flauta" ? flauta(k) : [[front[0] - d * 40, front[1] - 120] as P2, [front[0] + d * 30, front[1] + 140] as P2];
    caña(ctx, a, b, lw);
  } else if (o === "flauta") {
    caña(ctx, [front[0] - d * 40, front[1] + 10], [front[0] + d * 230, front[1] - 70], lw);   // la ofrece hacia adelante
  } else if (o === "farol") {
    const top: P2 = [front[0], front[1] + 30], body: P2 = [front[0], front[1] + 150];
    const noche = e.light === "night" || e.light === "ocaso";
    if (noche) { ctx.save(); ctx.globalCompositeOperation = "lighter"; glow(ctx, body[0], body[1], 520, "#ffb04a", 0.38); glow(ctx, body[0], body[1], 160, "#ffe6a0", 0.7); ctx.restore(); }
    ctx.strokeStyle = "#2a1c1c"; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(front[0], front[1] - 10); ctx.lineTo(top[0], top[1] + 20); ctx.stroke();
    ctx.fillStyle = "#3a2c28"; ctx.fillRect(body[0] - 48, top[1] + 18, 96, 22); ctx.fillRect(body[0] - 52, body[1] + 70, 104, 22);
    ctx.fillStyle = noche ? "#ffe9a8" : "#f6e6c0"; ctx.fillRect(body[0] - 40, top[1] + 40, 80, body[1] + 70 - top[1] - 40);
    ctx.strokeStyle = "#2a1c1c"; ctx.lineWidth = lw * 0.8; ctx.strokeRect(body[0] - 40, top[1] + 40, 80, body[1] + 70 - top[1] - 40);
    ctx.beginPath(); ctx.moveTo(body[0], top[1] + 40); ctx.lineTo(body[0], body[1] + 70); ctx.stroke();
    if (noche) { ctx.fillStyle = "#fff6d0"; ctx.beginPath(); ctx.ellipse(body[0], body[1] + 10, 14, 24, 0, 0, Math.PI * 2); ctx.fill(); }
  } else if (o === "baston") {
    ctx.strokeStyle = "#6a4a30"; ctx.lineCap = "round"; ctx.lineWidth = 26;
    ctx.beginPath(); ctx.moveTo(front[0] + d * 10, front[1] - 260); ctx.lineTo(front[0] + d * 60, 0); ctx.stroke();
    ctx.strokeStyle = "#2a1c1c"; ctx.lineWidth = lw; ctx.stroke();
  } else if (o === "corona") {
    corona(ctx, e.L, 0, q.pecho + 150, 120, 1, lw);
  }
}
function caña(ctx: CanvasRenderingContext2D, a: P2, b: P2, lw: number) {
  ctx.save(); ctx.lineCap = "round";
  ctx.strokeStyle = "#2a1c1c"; ctx.lineWidth = 30 + lw * 2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  ctx.strokeStyle = "#d9b46a"; ctx.lineWidth = 30; ctx.stroke();
  ctx.strokeStyle = "#f4dc9a"; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(a[0], a[1] - 7); ctx.lineTo(b[0], b[1] - 7); ctx.stroke();
  ctx.fillStyle = "#4a3020";
  for (let i = 1; i <= 4; i++) { const p = lerp2(a, b, 0.42 + i * 0.1); ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
/** notas musicales que suben y se desvanecen */
function notas(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, n: number, col: string, seed = 3, escala = 1) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const ph = r() * 3, sp = 0.35 + r() * 0.25, dx = (r() - 0.3) * 260;
    const u = ((t * sp + ph) % 1.6) / 1.6;
    const px = x + dx * u + Math.sin(t * 2 + i) * 30, py = y - u * 520;
    ctx.save(); ctx.globalAlpha = Math.sin(u * Math.PI) * 0.95; ctx.translate(px, py); ctx.scale(escala, escala); ctx.rotate(Math.sin(t * 3 + i) * 0.3);
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.ellipse(0, 0, 22, 16, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(19, -6); ctx.lineTo(19, -74); ctx.stroke();
    if (i % 2) { ctx.beginPath(); ctx.moveTo(19, -74); ctx.quadraticCurveTo(44, -60, 40, -34); ctx.stroke(); }
    ctx.restore();
  }
}

// ------------------------------------------------------------------------------------------------ dibujar un plano
function drawShot(work: HTMLCanvasElement, S: Shot, f: number, fps: number) {
  const ctx = work.getContext("2d")!;
  const k = work.height / 1920;
  const lf = f - S.a, n = Math.max(1, S.b - S.a);
  const L = getLook(S.L);
  const scene = S.lug.scene;
  const tA = Math.floor(f / 2) * 2 / fps;
  const cam = camAt(S.keys, lf);
  const wind = S.pl.niebla ? 0.5 : 0.35 + 0.25 * Math.sin(tA * 0.7);
  const env: Env = { t: tA, f, L, light: S.L, wind, windDir: 1, k };
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = L.skyHorizon; ctx.fillRect(0, 0, work.width, work.height);
  const efectos = S.pl.efectos ?? [];
  for (const it of scene.items) {
    ctx.save();
    const zp = applyCam(ctx, cam, it.p, k);
    if (it.kind === "layer") {
      const c = layerCanvas(scene.id, it, S.L, k, 0, boils(it.id) ? Math.floor(f / 4) % 3 : 0);
      const [x, y, w, h] = it.rect;
      ctx.drawImage(c, x, y, w, h);
    } else if (it.kind === "dyn") it.draw(ctx, env);
    else if (it.kind === "slot") {
      // niebla detrás de la gente: bancos de bruma que se mueven despacio
      if (S.pl.niebla) niebla(ctx, L, tA, S.pl.niebla * 0.7, S.lug.G - 420, 1);
      const orden = [...S.cast].sort((a, b) => a.s - b.s);   // los más pequeños (lejos) primero
      for (const c of orden) personajeEnPlano(ctx, env, S, c, lf, n, zp, fps);
      if (efectos.includes("luciernagas")) FX.fireflies(ctx, tA, 26, [S.lug.cx - 700, S.lug.G - 700, S.lug.cx + 700, S.lug.G], 21, 1);
    }
    ctx.restore();
  }
  // capas de pantalla
  ctx.save(); ctx.setTransform(k, 0, 0, k, 0, 0); ctx.translate(540, 960);
  if (S.pl.niebla) niebla(ctx, L, tA, S.pl.niebla, 520, 1.6);
  if (efectos.includes("hojas")) FX.leaves(ctx, L, tA, 0.8, [-700, -1100, 700, 1100], 1, 8, 26);
  if (efectos.includes("petalos")) petals(ctx, L, tA, 26, 0.8);
  if (efectos.includes("notas") && !S.cast.some((c) => c.c.accion === "toca_flauta")) notas(ctx, 0, -380, tA, 7, "#fff3c4", 9, 1.1);
  ctx.restore();
}

function personajeEnPlano(ctx: CanvasRenderingContext2D, e: Env, S: Shot, k: Cast, lf: number, n: number, zp: number, fps: number) {
  const g = S.a + lf, u = clamp(lf / n);
  const walking = k.base === "camina";
  const x = k.x0 + (walking ? lerp(-1, 1, u) * 90 * (k.dir || 1) : 0);
  const habla = k.c.habla && S.words.some((w) => g >= w.f && g <= w.fe);
  const m = k.c.mira;
  const giro = walking ? 0.55 * (k.dir || 1) : m === "izq" ? -0.45 : m === "der" ? 0.45 : 0;
  const hands = manos(k, e.t);
  const pose: Pose = {
    base: walking ? "camina" : k.base, fase: walking ? lf / 18 : 0, giro,
    mirada: [m === "izq" ? -0.8 : m === "der" ? 0.8 : 0, m === "arriba" ? -0.9 : m === "abajo" ? 0.7 : 0],
    arriba: m === "arriba" ? 0.65 : m === "abajo" ? -0.5 : 0,
    gesto: k.c.gesto ?? "neutral", lagrimas: k.c.gesto === "llora" ? 1 : 0,
    parpadeo: k.c.gesto === "cerrados" ? 0 : blinkAt(e.t, k.seed, fps), boca: habla ? 0.25 + 0.45 * Math.abs(Math.sin(g * 0.55)) : 0,
    viento: e.wind, t: e.t, ...hands,
  };
  const light = e.L.sun.x >= 0.5 ? 1 : -1;
  ctx.save();
  ctx.translate(x, S.lug.G);
  ctx.scale(k.s, k.s);
  // sombra en el suelo
  ctx.fillStyle = "rgba(40,20,40,.22)"; ctx.beginPath(); ctx.ellipse(0, 6, 240, 46, 0, 0, Math.PI * 2); ctx.fill();
  const lw = clamp(1.5 + 1.5 * k.s * zp, 1.8, 4.0) / (k.s * zp);
  if (k.c.objeto === "farol" || k.c.objeto === "baston") { dibujar(ctx, e.L, k.pj, pose, light, k.s * zp); objeto(ctx, e, k, hands, lw); }
  else { dibujar(ctx, e.L, k.pj, pose, light, k.s * zp); if (k.c.objeto || k.c.accion === "toca_flauta") objeto(ctx, e, k, hands, lw); }
  if (k.c.accion === "toca_flauta" && (S.pl.efectos ?? []).includes("notas")) {
    const f = flauta(k);
    notas(ctx, f[1][0], f[1][1] - 60, e.t, 5, "#fff3c4", k.seed, 2.2);
  }
  ctx.restore();
}

function niebla(ctx: CanvasRenderingContext2D, L: ReturnType<typeof getLook>, t: number, a: number, y: number, esc: number) {
  const col = L.haze ?? "#e8eef2";
  for (let i = 0; i < 5; i++) {
    const yy = y - i * 150 * esc, x = ((t * (14 + i * 6) + i * 400) % 2400) - 1200;
    for (const dx of [-2400, 0]) {
      const gr = ctx.createRadialGradient(x + dx, yy, 0, x + dx, yy, 900 * esc);
      gr.addColorStop(0, alpha(col, 0.32 * a)); gr.addColorStop(1, alpha(col, 0));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(x + dx, yy, 1300 * esc, 240 * esc, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// ------------------------------------------------------------------------------------------------ cuadro final
let WORK_A: HTMLCanvasElement | null = null, WORK_B: HTMLCanvasElement | null = null;

export function renderFrame(out: HTMLCanvasElement, f: number, style: StyleName, plan: Plan, timing: Timing) {
  setStyle(style);
  const { shots } = preparar(plan, timing);
  const W = out.width, H = out.height;
  if (!WORK_A || WORK_A.width !== W || WORK_A.height !== H) { WORK_A = canvas(W, H); WORK_B = canvas(W, H); }
  let si = shots.findIndex((s) => f >= s.a && f < s.b);
  if (si < 0) si = shots.length - 1;
  const S = shots[si], fps = timing.fps || 30;
  const lf = f - S.a, n = S.b - S.a;
  drawShot(WORK_A, S, f, fps);
  const XF = 12;                                                        // fundido entre planos
  if (si > 0 && lf < XF) {
    drawShot(WORK_B!, shots[si - 1], f, fps);
    const a = WORK_B!.getContext("2d")!;
    a.setTransform(1, 0, 0, 1, 0, 0); a.globalAlpha = clamp((lf + 1) / (XF + 1)); a.drawImage(WORK_A, 0, 0); a.globalAlpha = 1;
    [WORK_A, WORK_B] = [WORK_B!, WORK_A];
  }
  const fin = S.pl.final || si === shots.length - 1;
  const fade = fin && lf > n - 36 ? smooth((lf - (n - 36)) / 36) : 0;
  const entra = si === 0 && lf < 10 ? 1 - lf / 10 : 0;
  post(WORK_A, out.getContext("2d")!, getLook(S.L), f, { fade: Math.max(fade, entra) });
}
