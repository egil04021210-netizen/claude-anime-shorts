// FÁBRICA DE PERSONAJES — un solo sistema de dibujo para todos los cuentos.
// Un personaje se DESCRIBE (edad, sexo, peinado, ropa, colores) y se DIBUJA en una POSE (de pie, caminando, de
// rodillas, sentado; manos que van a un punto; gesto de la cara). Todo con Canvas2D y el sombreado cel del motor
// (línea cálida, color plano + una sombra dura, luz de borde al atardecer, brillo en el cabello).
//
//   const JUANITO = personaje({ edad: 15, sexo: "h", pelo: { estilo: "corto" },
//                               ropa: { camisa: "#f7f1e3", poncho: "#b8343a", pantalon: "#4b3b3a", calzado: "alpargatas" } });
//   dibujar(ctx, L, JUANITO, { base: "camina", fase: t * 1.6, gesto: "triste" }, ld, px);
//
// Unidades: el personaje mide 1000 (de pies a coronilla), origen en los pies, y hacia arriba es negativo.
// La escena decide el tamaño en pantalla con ctx.scale. Las manos se colocan con cinemática inversa: se da el punto
// al que van (en las mismas unidades) y el codo se dobla solo.
import { Look } from "../videos/cuento/look";
import { cel, litC, shC } from "../videos/cuento/cel";
import { charStyle } from "../videos/cuento/style";
import { alpha, clamp, mix, rng } from "../videos/cuento/rand";

type Ctx = CanvasRenderingContext2D;
type P2 = [number, number];
const TAU = Math.PI * 2;

// ------------------------------------------------------------------------------------------------ descripción
export type Peinado = "corto" | "trenza" | "largo" | "mono";
export type Spec = {
  nombre?: string;
  edad: number;
  sexo: "h" | "m";
  piel?: string;
  ojos?: string;
  pelo: { estilo: Peinado; color?: string; lado?: 1 | -1; trenza?: boolean };   // lado: hombro de la trenza; trenza: también con pelo corto (hombres de Otavalo y Saraguro)
  ropa: {
    camisa?: string; mangas?: "rectas" | "abombadas";   // camisa o blusa (mangas y cuello); con anaco, abombadas por defecto
    poncho?: string; ponchoFranja?: string; ponchoLargo?: number; ponchoRayas?: string; ponchoBorde?: string;
    chalina?: string; chalinaFranja?: string;
    anaco?: string; anacoFranja?: string; faja?: string; fajaFranja?: string;  // falda larga y faja tejida
    pantalon?: string;
    calzado?: "descalzo" | "alpargatas" | "botas"; calzadoColor?: string;
  };
  accesorios?: { sombrero?: string; sombreroCinta?: string; collar?: string; aretes?: string };   // sombrero de paño, collar de cuentas, aretes
  // rasgos: lo que hace que dos personajes de la misma edad NO se parezcan
  cara?: "ovalada" | "redonda" | "alargada" | "cuadrada";
  ojosForma?: "normales" | "grandes" | "rasgados" | "caidos" | "pequenos";
  cejas?: "finas" | "normales" | "gruesas";
  nariz?: "punto" | "normal" | "grande";
  boca?: "pequena" | "normal" | "ancha";
  pecas?: boolean; lunar?: boolean;
  barba?: "ninguna" | "bigote" | "candado" | "completa"; barbaColor?: string;
  contextura?: "delgado" | "normal" | "robusto";
  estatura?: number;             // 0.9 bajo .. 1.1 alto (respecto a lo normal para su edad)
  semilla?: number;              // varía detalles pequeños; si falta, sale de la descripción (dos descripciones distintas nunca salen idénticas)
};

export type Rasgos = {
  jaw: number; chin: number; largo: number; cuadrada: boolean;
  ojo: number; ojoAlto: number; ojoSep: number; ojoTilt: number; iris: number;
  ceja: number; cejaAlto: number; nariz: "punto" | "normal" | "grande"; boca: number;
  pecas: boolean; lunar: [number, number] | null; barba: NonNullable<Spec["barba"]>; barbaColor: string | null;
  estatura: number;
};
export type Personaje = Spec & { P: ReturnType<typeof proporciones>; C: Required<Colores>; R: Rasgos };
type Colores = { piel: string; ojos: string; pelo: string; peloBrillo: string };

function proporciones(edad: number, sexo: "h" | "m", contextura: Spec["contextura"] = "normal", jit = 1) {
  const ancho = (contextura === "delgado" ? 0.84 : contextura === "robusto" ? 1.24 : 1) * jit;   // hombros, cadera, brazos y piernas
  const heads = edad <= 4 ? 3.9 : edad <= 8 ? 4.8 : edad <= 12 ? 5.4 : edad <= 16 ? 6.0 : 6.6;  // según la guía de estilo (referencias/guia_cuerpos.jpg)
  const hH = 1000 / heads;                                   // alto de la cabeza (coronilla-barbilla)
  const nino = edad <= 10;
  const hW = hH * (edad <= 4 ? 0.92 : nino ? 0.86 : 0.8);    // ancho de la cabeza
  const crotch = 1000 * (edad <= 4 ? 0.33 : edad <= 8 ? 0.4 : edad <= 12 ? 0.43 : 0.45);
  const chin = -1000 + hH;
  const shY = chin + hH * (nino ? 0.08 : 0.11);               // hombros
  const shW = hW * (edad <= 4 ? 0.66 : nino ? 0.78 : sexo === "h" ? (edad >= 16 ? 1.05 : 0.95) : 0.82);
  const hipW = hW * (edad <= 4 ? 0.6 : nino ? 0.62 : sexo === "m" ? 0.8 : 0.66);
  const hipY = -crotch - hH * 0.06;
  const wrist = crotch * (nino ? 1.15 : 1.02);               // altura de la muñeca con el brazo colgando
  const arm = -shY - wrist;
  const leg = crotch;
  return {
    edad, nino, hH, hW, chin, shY, shW: shW * (0.6 + 0.4 * ancho), hipW: hipW * ancho, hipY, crotch, ancho,
    upper: arm * 0.52, fore: arm * 0.48, hand: hH * (nino ? 0.27 : 0.31),
    thigh: leg * 0.5, shin: leg * 0.5,
    armW: hW * (edad <= 4 ? 0.38 : nino ? 0.36 : sexo === "m" ? 0.31 : 0.34) * (0.5 + 0.5 * ancho), legW: hipW * ancho * (edad <= 4 ? 0.95 : 0.95),
    eye: hW * (edad <= 4 ? 0.19 : nino ? 0.175 : sexo === "m" ? 0.15 : 0.145),
  };
}

const PIEL = "#f3d3b8";
function hash(str: string) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rasgos(s: Spec): Rasgos {
  const seed = s.semilla ?? hash(JSON.stringify({ ...s, nombre: undefined }));
  let x = seed || 1; const r = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10000) / 10000; };
  const j = (amp: number) => 1 + (r() * 2 - 1) * amp;                    // pequeñas variaciones propias
  const cara = s.cara ?? "ovalada", of = s.ojosForma ?? "normales";
  return {
    jaw: (cara === "redonda" ? 1.14 : cara === "alargada" ? 0.92 : cara === "cuadrada" ? 1.16 : 1) * j(0.05),
    chin: (cara === "redonda" ? 1.25 : cara === "alargada" ? 0.85 : cara === "cuadrada" ? 1.7 : 1) * j(0.08),
    largo: (cara === "redonda" ? -0.04 : cara === "alargada" ? 0.07 : 0) + (r() - 0.5) * 0.02,
    cuadrada: cara === "cuadrada",
    ojo: (of === "grandes" ? 1.14 : of === "pequenos" ? 0.8 : of === "rasgados" ? 1.05 : 1) * j(0.06),
    ojoAlto: (of === "rasgados" ? 0.66 : of === "pequenos" ? 0.85 : of === "grandes" ? 1.05 : 1) * j(0.05),
    ojoSep: j(0.05),
    ojoTilt: (of === "rasgados" ? 0.16 : of === "caidos" ? -0.14 : 0) + (r() - 0.5) * 0.06,
    iris: (of === "pequenos" ? 0.85 : 1) * j(0.05),
    ceja: (s.cejas === "gruesas" ? 2.0 : s.cejas === "finas" ? 0.7 : 1) * j(0.1),
    cejaAlto: j(0.08),
    nariz: s.nariz ?? "normal",
    boca: (s.boca === "pequena" ? 0.75 : s.boca === "ancha" ? 1.3 : 1) * j(0.06),
    pecas: !!s.pecas,
    lunar: s.lunar ? [r() > 0.5 ? 1 : -1, 0.3 + r() * 0.4] : null,
    barba: s.barba ?? "ninguna", barbaColor: s.barbaColor ?? null,
    estatura: (s.estatura ?? 1) * j(0.025),
  };
}

export function personaje(s: Spec): Personaje {
  const pelo = s.pelo.color ?? "#2a2026";
  const RG = rasgos(s);
  return {
    ...s,
    R: RG,
    P: proporciones(s.edad, s.sexo, s.contextura, 1 + (RG.ojoSep - 1) * 0.6),
    C: { piel: s.piel ?? PIEL, ojos: s.ojos ?? "#2a1c20", pelo, peloBrillo: mix(pelo, "#9a9ac0", 0.45) },
  };
}

// ------------------------------------------------------------------------------------------------ puntos útiles
/** dónde quedan cabeza, boca, pecho y regazo en una postura (unidades del personaje, origen en los pies):
 *  sirve para poner objetos en las manos (flauta, farol) o para apuntar la cámara a la cara */
export function puntos(pj: Personaje, base: Pose["base"] = "pie") {
  const P = pj.P;
  const drop = base === "rodillas" ? P.crotch - P.thigh * 0.98 - P.legW * 0.3 : base === "talones" ? P.crotch - P.legW * 1.25 : base === "sentado" ? P.crotch * 0.9 : 0;
  const y = (v: number) => v + drop;
  return {
    alto: 1000 - drop, cabeza: y(-1000 + P.hH * 0.5), coronilla: y(-1000), boca: y(-1000 + P.hH * 0.8), ojos: y(-1000 + P.hH * 0.6),
    pecho: y(P.shY + P.hH * 0.45), cintura: y(P.hipY - P.hH * 0.3), regazo: y(-P.crotch * 0.55), hombroX: P.shW, cabezaAncho: P.hW,
  };
}

// ------------------------------------------------------------------------------------------------ pose
export type Gesto = "neutral" | "triste" | "llora" | "cerrados" | "perdido" | "tierno" | "sonrisa" | "sorpresa";
export type Pose = {
  base?: "pie" | "camina" | "rodillas" | "talones" | "sentado";   // talones = de rodillas sentado sobre los talones
  fase?: number;                 // fase del paso (ciclos) cuando camina
  giro?: number;                 // -1..1, gira cara y cuerpo (+ hacia la derecha de la pantalla)
  manoI?: P2 | null;             // punto al que va la mano izquierda de la pantalla (unidades del personaje); null = colgando
  manoD?: P2 | null;
  abiertaI?: boolean; abiertaD?: boolean;  // manos abiertas con los dedos (si no, puño suave)
  inclina?: number;              // rad, ladea la cabeza
  arriba?: number;               // -1..1: levanta la cara (+) o la baja (-)
  mirada?: P2;                   // -1..1
  gesto?: Gesto;
  parpadeo?: number; boca?: number; lagrimas?: number;
  palidez?: number; canas?: number;
  viento?: number; t?: number;
  corona?: number;               // 0 = nada; 1 fresca .. 0.3 marchita: corona de rosas entre las manos
  respira?: number;              // amplitud de la respiración (1 normal, 0 quieto)
};

// ------------------------------------------------------------------------------------------------ geometría
function ik(S: P2, T: P2, a: number, b: number, _bend: number): [P2, P2] {
  // dos huesos; de las dos soluciones se elige la del codo más abajo (como cae un brazo de verdad)
  const dx = T[0] - S[0], dy = T[1] - S[1];
  let d = Math.hypot(dx, dy);
  const max = (a + b) * 0.999;
  let tx = T[0], ty = T[1];
  if (d > max) { tx = S[0] + dx / d * max; ty = S[1] + dy / d * max; d = max; }
  d = Math.max(d, Math.abs(a - b) + 1e-3);
  const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const base = Math.atan2(ty - S[1], tx - S[0]);
  const e1: P2 = [S[0] + Math.cos(base + Math.acos(ca)) * a, S[1] + Math.sin(base + Math.acos(ca)) * a];
  const e2: P2 = [S[0] + Math.cos(base - Math.acos(ca)) * a, S[1] + Math.sin(base - Math.acos(ca)) * a];
  const out = (e: P2) => Math.abs(e[0] - S[0]) * 0.15;               // a igual altura, el codo hacia afuera
  const E = e1[1] + out(e1) >= e2[1] + out(e2) ? e1 : e2;
  return [E, [tx, ty]];
}

/** a smooth tube through points with a width per point (limbs, neck, braid), round ends */
function tube(ctx: Ctx, pts: P2[], ws: number[]) {
  const n = pts.length;
  const L: P2[] = [], R: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = ws[i] / 2;
    L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); R.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  const end = Math.atan2(pts[n - 1][1] - pts[n - 2][1], pts[n - 1][0] - pts[n - 2][0]);
  const st = Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]);
  ctx.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < n; i++) {
    const m: P2 = [(L[i - 1][0] + L[i][0]) / 2, (L[i - 1][1] + L[i][1]) / 2];
    ctx.quadraticCurveTo(L[i - 1][0], L[i - 1][1], m[0], m[1]);
  }
  ctx.lineTo(L[n - 1][0], L[n - 1][1]);
  ctx.arc(pts[n - 1][0], pts[n - 1][1], ws[n - 1] / 2, end + Math.PI / 2, end - Math.PI / 2, true);
  for (let i = n - 2; i >= 0; i--) {
    const m: P2 = [(R[i + 1][0] + R[i][0]) / 2, (R[i + 1][1] + R[i][1]) / 2];
    ctx.quadraticCurveTo(R[i + 1][0], R[i + 1][1], m[0], m[1]);
  }
  ctx.lineTo(R[0][0], R[0][1]);
  ctx.arc(pts[0][0], pts[0][1], ws[0] / 2, st - Math.PI / 2, st + Math.PI / 2, true);
  ctx.closePath();
}

const lerp2 = (a: P2, b: P2, u: number): P2 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];

/** curva suave (Catmull-Rom) que pasa por los puntos: siluetas orgánicas, sin esquinas duras */
function curva(ctx: Ctx, pts: P2[], cerrada = true, k = 1) {
  const n = pts.length, at = (i: number) => pts[cerrada ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  ctx.moveTo(pts[0][0], pts[0][1]);
  const last = cerrada ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2), f = k / 6;
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * f, p1[1] + (p2[1] - p0[1]) * f, p2[0] - (p3[0] - p1[0]) * f, p2[1] - (p3[1] - p1[1]) * f, p2[0], p2[1]);
  }
  if (cerrada) ctx.closePath();
}
const qd = (a: P2, c: P2, b: P2, v: number): P2 => [(1 - v) * (1 - v) * a[0] + 2 * (1 - v) * v * c[0] + v * v * b[0], (1 - v) * (1 - v) * a[1] + 2 * (1 - v) * v * c[1] + v * v * b[1]];

// ------------------------------------------------------------------------------------------------ volumen
// Lo que quita lo "plano": encima del color cel va un degradado suave que redondea la forma (luz del lado de ld,
// oclusión en los bordes del lado contrario y abajo), y después se repasa la línea.
type Caja = [number, number, number, number];                 // centro x, centro y, radio x, radio y
let VOL = 1;                                                   // intensidad global (0 = cel plano de antes)
function vol(ctx: Ctx, path: () => void, b: Caja, ld: number, k = 1) {
  if (VOL <= 0) return;
  const [cx, cy, rx, ry] = b, Rr = Math.max(rx, ry, 1e-3);
  ctx.save(); ctx.beginPath(); path(); ctx.clip();
  ctx.translate(cx, cy); ctx.scale(rx / Rr, ry / Rr);
  const g = ctx.createRadialGradient(ld * Rr * 0.38, -Rr * 0.4, Rr * 0.04, -ld * Rr * 0.1, Rr * 0.05, Rr * 1.12);
  const a = k * VOL;
  g.addColorStop(0, `rgba(255,248,236,${0.26 * a})`);
  g.addColorStop(0.35, `rgba(255,248,236,${0.06 * a})`);
  g.addColorStop(0.62, "rgba(60,30,70,0)");
  g.addColorStop(0.88, `rgba(60,30,70,${0.16 * a})`);
  g.addColorStop(1, `rgba(50,20,60,${0.34 * a})`);
  ctx.fillStyle = g; ctx.fillRect(-Rr * 3, -Rr * 3, Rr * 6, Rr * 6);
  ctx.restore();
}
function cajaDe(pts: P2[], ws: number[]): Caja {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  pts.forEach((q, i) => { const w = ws[i] / 2; x0 = Math.min(x0, q[0] - w); x1 = Math.max(x1, q[0] + w); y0 = Math.min(y0, q[1] - w); y1 = Math.max(y1, q[1] + w); });
  return [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2];
}
/** cel + volumen + línea encima */
function celV(ctx: Ctx, L: Look, path: () => void, base: string, ld: number, off: number, lw: number, rim: number, b: Caja, k = 1) {
  cel(ctx, L, path, base, ld, off, lw, rim, false);
  vol(ctx, path, b, ld, k);
  ctx.beginPath(); path(); ctx.lineWidth = lw; ctx.strokeStyle = L.line; ctx.lineJoin = "round"; ctx.stroke();
}
/** tubo (brazo, pierna) con volumen: además del degradado, una banda de luz a lo largo del lado iluminado */
function tuboV(ctx: Ctx, L: Look, pts: P2[], ws: number[], base: string, ld: number, off: number, lw: number, rim: number) {
  const path = () => tube(ctx, pts, ws);
  cel(ctx, L, path, base, ld, off, lw, rim, false);
  if (VOL > 0) {
    ctx.save(); ctx.beginPath(); path(); ctx.clip();
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    const band = (dx: number, wmul: number, col: string) => {
      ctx.beginPath();
      pts.forEach((q, i) => { const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)]; let nx = -(c[1] - a[1]), ny = c[0] - a[0]; const d = Math.hypot(nx, ny) || 1; nx /= d; ny /= d; if (nx * ld < 0) { nx = -nx; ny = -ny; } const x = q[0] + nx * ws[i] * dx, y = q[1] + ny * ws[i] * dx; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.lineWidth = Math.min(...ws) * wmul; ctx.strokeStyle = col; ctx.stroke();
    };
    const wm = Math.min(...ws), sc = Math.abs(ctx.getTransform().a) || 1;
    ctx.filter = `blur(${Math.max(1, wm * 0.22 * sc).toFixed(1)}px)`;   // bordes difusos: volumen, no rayas
    band(-0.55, 0.7, `rgba(50,20,60,${0.22 * VOL})`);         // núcleo de sombra del lado contrario
    band(0.2, 0.35, `rgba(255,248,236,${0.13 * VOL})`);       // brillo suave del lado de la luz
    ctx.filter = "none";
    ctx.restore();
  }
  ctx.beginPath(); path(); ctx.lineWidth = lw; ctx.strokeStyle = L.line; ctx.lineJoin = "round"; ctx.stroke();
}
/** sombra suave proyectada (manchas de oclusión) */
function sombraSuave(ctx: Ctx, x: number, y: number, rx: number, ry: number, a: number) {
  if (VOL <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(50,20,60,${a * VOL})`); g.addColorStop(1, "rgba(50,20,60,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill(); ctx.restore();
}
export function volumen(v: number) { VOL = v; }

// ------------------------------------------------------------------------------------------------ partes
function mano(ctx: Ctx, L: Look, W: P2, dir: number, len: number, abierta: boolean, skin: string, ld: number, lw: number, side: number) {
  // W = muñeca, dir = ángulo del antebrazo; palma ovalada + pulgar; abierta = cuatro dedos separados
  ctx.save(); ctx.translate(W[0], W[1]); ctx.rotate(dir - Math.PI / 2);
  const w = len * 0.46;
  if (abierta) {
    cel(ctx, L, () => {
      ctx.moveTo(-w * 0.5, 0);
      ctx.quadraticCurveTo(-w * 0.6, len * 0.45, -w * 0.45, len * 0.55);
      for (let i = 0; i < 4; i++) { // dedos
        const x = -w * 0.42 + i * w * 0.28, l = len * (0.95 - Math.abs(i - 1.4) * 0.08);
        ctx.lineTo(x, l - len * 0.02); ctx.arc(x + w * 0.1, l, w * 0.11, Math.PI, 0, true); ctx.lineTo(x + w * 0.2, len * 0.55);
      }
      ctx.quadraticCurveTo(w * 0.62, len * 0.4, w * 0.5, 0); ctx.closePath();
    }, skin, ld, len * 0.08, lw);
  } else {
    cel(ctx, L, () => { ctx.ellipse(0, len * 0.42, w * 0.55, len * 0.45, 0, 0, TAU); }, skin, ld, len * 0.08, lw);
    ctx.strokeStyle = alpha(L.line, 0.55); ctx.lineWidth = lw * 0.8;
    ctx.beginPath(); ctx.moveTo(-w * 0.3, len * 0.62); ctx.quadraticCurveTo(0, len * 0.72, w * 0.3, len * 0.6); ctx.stroke();
  }
  // pulgar
  cel(ctx, L, () => { ctx.ellipse(side * w * 0.5, len * 0.32, w * 0.18, len * 0.24, side * -0.5, 0, TAU); }, skin, ld, len * 0.05, lw);
  ctx.restore();
}

function pie(ctx: Ctx, L: Look, A: P2, dir: number, len: number, tipo: string, col: string, skin: string, ld: number, lw: number) {
  // A = tobillo; el pie apunta hacia dir (+1 derecha, -1 izquierda, 0 de frente)
  const fx = A[0] + dir * len * 0.35, fy = A[1] + len * 0.18;
  const rx = len * (0.32 + Math.abs(dir) * 0.25), ry = len * 0.2;
  if (tipo === "botas") {
    cel(ctx, L, () => { ctx.ellipse(fx, fy, rx, ry, 0, 0, TAU); ctx.rect(A[0] - len * 0.2, A[1] - len * 0.35, len * 0.4, len * 0.5); }, col, ld, len * 0.06, lw);
    return;
  }
  cel(ctx, L, () => { ctx.ellipse(fx, fy, rx, ry, 0, 0, TAU); }, skin, ld, len * 0.06, lw);
  if (tipo === "alpargatas") { // suela + tiras cruzadas
    ctx.fillStyle = litC(L, col); ctx.strokeStyle = L.line; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.ellipse(fx, fy + ry * 0.75, rx * 1.05, ry * 0.32, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = litC(L, col); ctx.lineWidth = len * 0.07;
    ctx.beginPath(); ctx.moveTo(fx - rx * 0.6, fy - ry * 0.1); ctx.lineTo(fx + rx * 0.4, fy - ry * 0.6); ctx.moveTo(fx + rx * 0.6, fy - ry * 0.1); ctx.lineTo(fx - rx * 0.4, fy - ry * 0.6); ctx.stroke();
  } else { // dedos
    ctx.strokeStyle = alpha(L.line, 0.5); ctx.lineWidth = lw * 0.7;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(fx + dir * rx * 0.6 + (i - 1) * rx * 0.25, fy + ry * 0.3); ctx.lineTo(fx + dir * rx * 0.75 + (i - 1) * rx * 0.25, fy + ry * 0.75); ctx.stroke(); }
  }
}

/** corona de rosas blancas con enredadera morada */
export function corona(ctx: Ctx, L: Look, x: number, y: number, r: number, fresca: number, lw: number) {
  ctx.lineCap = "round";
  ctx.strokeStyle = L.line; ctx.lineWidth = r * 0.3 + lw * 2;
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.8, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = litC(L, mix("#5d7a3a", "#7a6a40", 1 - fresca)); ctx.lineWidth = r * 0.3;
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.8, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = litC(L, mix("#7b4a9a", "#6a5060", 1 - fresca)); ctx.lineWidth = r * 0.06;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) { const a = (i / 60) * TAU, w = Math.sin(a * 9) * r * 0.12; i ? ctx.lineTo(x + Math.cos(a) * (r + w), y + Math.sin(a) * (r + w) * 0.8) : ctx.moveTo(x + Math.cos(a) * (r + w), y + Math.sin(a) * (r + w) * 0.8); }
  ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.3, rx = x + Math.cos(a) * r, ry = y + Math.sin(a) * r * 0.8 + (1 - fresca) * r * 0.05;
    rosa(ctx, L, rx, ry, r * (0.2 + 0.03 * Math.sin(i * 2.3)) * (0.75 + 0.25 * fresca), lw, i, fresca);
  }
}
export function rosa(ctx: Ctx, L: Look, x: number, y: number, rr: number, lw: number, rot = 0, fresca = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  cel(ctx, L, () => { ctx.moveTo(rr, 0); ctx.ellipse(0, 0, rr, rr * 0.86, 0, 0, TAU); }, mix("#fffaf2", "#e8dcc0", 1 - fresca), 1, rr * 0.35, lw);
  ctx.strokeStyle = alpha(L.line, 0.55); ctx.lineWidth = lw * 0.8;
  ctx.beginPath(); ctx.arc(0, 0, rr * 0.48, 0.4, 4.3); ctx.stroke();
  ctx.beginPath(); ctx.arc(rr * 0.1, -rr * 0.05, rr * 0.2, 2, 6); ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------------------------------------ dibujar
/** dibuja el personaje: ctx ya trasladado a los pies y escalado (1 unidad del personaje = 1); px = píxeles por unidad */
export function dibujar(ctx: Ctx, L: Look, pj: Personaje, p: Pose, ld: number, px: number) {
  const CS = charStyle();
  const P = pj.P, C = pj.C, R = pj.ropa;
  const lw = clamp(1.5 + 1.5 * px, 1.8, 4.0) * CS.lineMul / px;
  const t = p.t ?? 0, wind = p.viento ?? 0, giro = clamp(p.giro ?? 0, -1, 1);
  const rim = L.grade.halation > 0.3 ? P.hW * 0.04 : 0;
  const base = p.base ?? "pie";
  const sway = (amt: number, i = 0) => wind * amt * (0.7 + 0.3 * Math.sin(t * 8 + i * 1.7));
  const skin = mix(C.piel, "#e9eef6", clamp(p.palidez ?? 0) * 0.55);
  const pelo = mix(C.pelo, "#f2f0ec", clamp(p.canas ?? 0));
  const peloHi = mix(C.peloBrillo, "#ffffff", clamp(p.canas ?? 0));
  const ph = (p.fase ?? 0) * TAU;
  const resp = (p.respira ?? 1) * Math.sin(t * TAU / 3.6);
  const HW = P.hW, HH = P.hH;
  const dirX = giro >= 0 ? 1 : -1;                         // hacia dónde mira (para rodillas y pies)

  // ---------------------------------------------------------------- esqueleto
  let drop = 0;                                              // cuánto baja la cadera
  if (base === "rodillas") drop = P.crotch - P.thigh * 0.98 - P.legW * 0.3;
  if (base === "talones") drop = P.crotch - P.legW * 1.25;
  if (base === "sentado") drop = P.crotch * 0.9;
  const bob = base === "camina" ? -Math.abs(Math.cos(ph)) * HH * 0.035 : resp * HH * 0.01;
  const Y = (y: number) => y + drop + bob;
  const tx = giro * HW * 0.1;
  const hip: P2 = [tx * 0.3, Y(P.hipY)];
  const shY = Y(P.shY);
  const neck: P2 = [tx * 0.8, Y(P.chin + HH * 0.04)];
  const head: P2 = [tx * 1.1, Y(-1000 + HH * 0.5)];
  const shoulder = (s: number): P2 => [tx + s * P.shW * (1 - (s === dirX ? 0 : Math.abs(giro) * 0.15)), shY + HH * 0.03];

  type Leg = { H: P2; K: P2; A: P2; dir: number; near: boolean };
  const legs: Leg[] = [-1, 1].map((s) => {
    const H: P2 = [hip[0] + s * P.hipW * 0.42, hip[1] + HH * 0.05];
    const near = s === -dirX ? false : true;
    if (base === "rodillas") { // de rodillas, visto de tres cuartos: muslo casi vertical, espinilla en el suelo hacia atrás
      const kx = H[0] + dirX * P.thigh * 0.12 + s * P.hipW * 0.08;
      const K: P2 = [kx, -P.legW * 0.42];
      const A: P2 = [kx - dirX * P.shin * (0.35 + Math.abs(giro) * 0.35), -P.legW * 0.38];
      return { H, K, A, dir: -dirX, near };
    }
    if (base === "talones") { // sentado sobre los talones: muslo hacia adelante casi en el suelo, pies debajo de la cadera
      const fw = 0.22 + Math.abs(giro) * 0.62;                       // escorzo: de frente el muslo se acorta
      const K: P2 = [H[0] + dirX * P.thigh * fw + s * P.hipW * 0.12, -P.legW * 0.42];
      const A: P2 = [H[0] - dirX * P.thigh * 0.12 * fw + s * P.hipW * 0.05, -P.legW * 0.3];
      return { H, K, A, dir: -dirX, near };
    }
    if (base === "sentado") { // sentado en el suelo abrazando las rodillas
      const K: P2 = [s * P.hipW * 0.42 + giro * P.thigh * 0.3, -P.shin * 1.05];
      const A: P2 = [s * P.hipW * 0.5 + giro * P.thigh * 0.45, -P.legW * 0.32];
      return { H: K, K: lerp2(K, A, 0.5), A, dir: giro + s * 0.2, near };
    }
    if (base === "camina") {
      const sw = Math.sin(ph + (s > 0 ? 0 : Math.PI));         // + = pierna adelantada
      const lift = Math.max(0, Math.sin(ph + (s > 0 ? 0 : Math.PI) + 0.9)) * P.crotch * 0.1;
      const A: P2 = [H[0] * 0.7 + dirX * Math.abs(giro) * sw * P.crotch * 0.28, -lift];
      const M = lerp2(H, A, 0.5);
      const K: P2 = [M[0] + dirX * (0.25 + Math.max(0, sw)) * P.crotch * 0.09, M[1] - lift * 0.4];
      return { H, K, A, dir: giro || s * 0.3, near };
    }
    const A: P2 = [s * P.hipW * 0.48, -P.legW * 0.3];
    const M = lerp2(H, A, 0.5);
    return { H, K: [M[0] + dirX * Math.abs(giro) * P.legW * 0.12, M[1]], A, dir: giro * 0.8 + s * 0.25, near };
  });

  const arms = [-1, 1].map((s) => {
    const S = shoulder(s);
    const t0 = s < 0 ? p.manoI : p.manoD;
    let T: P2;
    if (t0) T = [t0[0], t0[1] + bob];
    else {
      const swing = base === "camina" ? -Math.sin(ph + (s > 0 ? 0 : Math.PI)) * P.upper * 0.4 * (Math.abs(giro) + 0.2) * dirX : 0;
      T = [S[0] + s * P.armW * 0.05 + swing, S[1] + (P.upper + P.fore) * 0.93];   // brazo relajado, con el codo apenas doblado
    }
    const [E, W] = ik(S, T, P.upper, P.fore, s > 0 ? -1 : 1);
    return { s, S, E, W };
  });
  const cubre = !!(R.poncho || R.chalina);                  // el poncho o la chalina tapan los brazos de arriba

  // ---------------------------------------------------------------- sombra en el suelo
  ctx.fillStyle = alpha(L.line, 0.2);
  ctx.beginPath(); ctx.ellipse(0, 6, base === "pie" || base === "camina" ? P.hipW * 1.6 : P.hipW * 2.4, P.hipW * 0.25, 0, 0, TAU); ctx.fill();

  // ---------------------------------------------------------------- cabello de atrás (y trenza/melena)
  const up = clamp(p.arriba ?? 0, -1, 1);
  const hx = head[0], hy = head[1];
  const piv: P2 = [neck[0], neck[1]];
  const headTf = () => { ctx.translate(piv[0], piv[1]); ctx.rotate((p.inclina ?? 0) + giro * 0.04); ctx.translate(-piv[0], -piv[1]); ctx.translate(0, -up * HH * 0.02); };
  ctx.save(); headTf();
  const est = pj.pelo.estilo;
  if (est === "trenza" || est === "largo" || est === "mono") {
    const lo = est === "largo" ? 0.95 : 0.5;
    cel(ctx, L, () => {
      ctx.moveTo(hx - HW * 0.56, hy - HH * 0.05);
      ctx.bezierCurveTo(hx - HW * 0.6, hy + HH * lo, hx - HW * 0.3, hy + HH * (lo + 0.05), hx, hy + HH * lo);
      ctx.bezierCurveTo(hx + HW * 0.3, hy + HH * (lo + 0.05), hx + HW * 0.6, hy + HH * lo, hx + HW * 0.56, hy - HH * 0.05);
      ctx.closePath();
    }, pelo, ld, HW * 0.05, lw, rim);
    if (est === "mono") cel(ctx, L, () => { ctx.ellipse(hx - giro * HW * 0.3, hy - HH * 0.5, HW * 0.22, HH * 0.15, 0, 0, TAU); }, pelo, ld, HW * 0.04, lw);
  } else {
    cel(ctx, L, () => {
      ctx.moveTo(hx - HW * 0.56, hy - HH * 0.1);
      for (let i = 0; i <= 7; i++) { const u = i / 7, x = hx - HW * 0.58 + u * HW * 1.16; ctx.lineTo(x, hy + HH * (0.12 + (i % 2 ? 0.1 : 0.02)) + sway(HH * 0.02, i)); }
      ctx.lineTo(hx + HW * 0.56, hy - HH * 0.1); ctx.closePath();
    }, pelo, ld, HW * 0.05, lw);
  }
  ctx.restore();

  // ---------------------------------------------------------------- piezas
  const pantal = R.pantalon ?? "#4b3b3a";
  const calz = R.calzado ?? "descalzo", calzC = R.calzadoColor ?? "#8a6a48";
  const footL = P.legW * 1.45;
  const drawLeg = (g: Leg) => {
    if (base === "talones") {
      pie(ctx, L, g.A, -dirX * 0.6, footL * 0.85, calz, calzC, skin, ld, lw);           // planta asomando bajo la cadera
      tuboV(ctx, L, [g.A, g.K], [P.legW * 0.7, P.legW * 0.82], R.anaco ?? pantal, ld, P.legW * 0.2, lw, rim);
      tuboV(ctx, L, [g.H, lerp2(g.H, g.K, 0.55), g.K], [P.legW * 1.2, P.legW * 1.08, P.legW * 0.92], R.anaco ?? pantal, ld, P.legW * 0.22, lw, rim);
      return;
    }
    if (base === "rodillas") {
      pie(ctx, L, g.A, -dirX * 0.2, footL * 0.9, calz, calzC, skin, ld, lw);           // planta asomando atrás
      tuboV(ctx, L, [g.K, g.A], [P.legW * 0.85, P.legW * 0.62], R.anaco ?? pantal, ld, P.legW * 0.2, lw, rim);
      tuboV(ctx, L, [g.H, g.K], [P.legW * 1.12, P.legW * 0.9], R.anaco ?? pantal, ld, P.legW * 0.22, lw, rim);
      return;
    }
    tuboV(ctx, L, [g.H, g.K, g.A], [P.legW * 1.1, P.legW * 0.86, P.legW * 0.66], pantal, ld, P.legW * 0.22, lw, rim);
    if (R.pantalon) { // basta un poco arremangada
      const a = Math.atan2(g.A[1] - g.K[1], g.A[0] - g.K[0]) + Math.PI / 2, b = lerp2(g.K, g.A, 0.84);
      ctx.strokeStyle = shC(L, pantal); ctx.lineWidth = lw * 1.3;
      ctx.beginPath(); ctx.moveTo(b[0] - Math.cos(a) * P.legW * 0.36, b[1] - Math.sin(a) * P.legW * 0.36); ctx.lineTo(b[0] + Math.cos(a) * P.legW * 0.36, b[1] + Math.sin(a) * P.legW * 0.36); ctx.stroke();
      ctx.strokeStyle = alpha(shC(L, pantal), 0.8); ctx.lineWidth = lw; // arruga de la rodilla
      ctx.beginPath(); ctx.moveTo(g.K[0] - P.legW * 0.25, g.K[1] - P.legW * 0.05); ctx.quadraticCurveTo(g.K[0], g.K[1] + P.legW * 0.12, g.K[0] + P.legW * 0.25, g.K[1] - P.legW * 0.08); ctx.stroke();
    }
    pie(ctx, L, g.A, g.dir, footL, calz, calzC, skin, ld, lw);
  };
  const armTube = (a: typeof arms[0], from: number) => { // brazo de una pieza (sin costuras en el codo); from > 0 empieza más abajo
    const camisa = R.camisa ?? "#f7f1e3";
    const S2 = lerp2(a.S, a.E, from);
    const abomb = (R.mangas ?? (R.anaco ? "abombadas" : "rectas")) === "abombadas";
    if (abomb) { // manga de blusa: ancha y suave, recogida en el puño con un vuelo de encaje y un bordado
      const M1 = lerp2(S2, a.E, 0.55), M2 = lerp2(a.E, a.W, 0.55);
      tuboV(ctx, L, [S2, M1, a.E, M2, lerp2(a.E, a.W, 0.86)], [P.armW * 1.35, P.armW * 1.55, P.armW * 1.45, P.armW * 1.4, P.armW * 0.95], camisa, ld, P.armW * 0.3, lw, rim);
      const dir0 = Math.atan2(a.W[1] - a.E[1], a.W[0] - a.E[0]), nx0 = -Math.sin(dir0), ny0 = Math.cos(dir0);
      const cu = lerp2(a.E, a.W, 0.84);
      for (let k = -2; k <= 2; k++) {                                                   // vuelo de encaje en el puño
        const q: P2 = [cu[0] + nx0 * P.armW * 0.32 * k + Math.cos(dir0) * P.armW * 0.18, cu[1] + ny0 * P.armW * 0.32 * k + Math.sin(dir0) * P.armW * 0.18];
        cel(ctx, L, () => { ctx.arc(q[0], q[1], P.armW * 0.22, 0, TAU); }, camisa, ld, P.armW * 0.05, lw * 0.8);
      }
      ctx.save(); ctx.beginPath(); tube(ctx, [S2, M1, a.E, M2, lerp2(a.E, a.W, 0.86)], [P.armW * 1.35, P.armW * 1.55, P.armW * 1.45, P.armW * 1.4, P.armW * 0.95]); ctx.clip();
      const bd = lerp2(a.E, a.W, 0.6);                                                  // bordado de flores en la manga
      const cols = ["#c0504a", "#4a7ac0", "#e8b64a", "#5aa05a"];
      for (let k = -3; k <= 3; k++) {
        const q: P2 = [bd[0] + nx0 * P.armW * 0.22 * k, bd[1] + ny0 * P.armW * 0.22 * k];
        ctx.fillStyle = litC(L, cols[(k + 3) % 4]); ctx.beginPath(); ctx.arc(q[0], q[1], P.armW * 0.075, 0, TAU); ctx.fill();
      }
      ctx.restore();
    } else
    tuboV(ctx, L, [S2, a.E, a.W], [P.armW * (1.05 - from * 0.1), P.armW * 0.92, P.armW * 0.82], camisa, ld, P.armW * 0.24, lw, rim);
    const dir = Math.atan2(a.W[1] - a.E[1], a.W[0] - a.E[0]);
    const c = lerp2(a.E, a.W, 0.88), nx = -Math.sin(dir), ny = Math.cos(dir);
    ctx.strokeStyle = shC(L, camisa); ctx.lineWidth = lw * 1.2; // puño
    ctx.beginPath(); ctx.moveTo(c[0] - nx * P.armW * 0.4, c[1] - ny * P.armW * 0.4); ctx.lineTo(c[0] + nx * P.armW * 0.4, c[1] + ny * P.armW * 0.4); ctx.stroke();
    ctx.strokeStyle = alpha(shC(L, camisa), 0.8); ctx.lineWidth = lw; // arruga del codo
    ctx.beginPath(); ctx.arc(a.E[0], a.E[1], P.armW * 0.3, dir + 1.9, dir + 2.9); ctx.stroke();
    mano(ctx, L, a.W, dir, P.hand, !!(a.s < 0 ? p.abiertaI : p.abiertaD), skin, ld, lw, -a.s);
  };
  const fullArm = (a: typeof arms[0]) => armTube(a, cubre ? 0.42 : 0);
  const forearm = (a: typeof arms[0], _from: number) => armTube(a, 0.6);
  // ¿la mano va por delante del cuerpo? (entonces el antebrazo sale por encima del poncho/chalina)
  const inFront = (a: typeof arms[0]) => (a.W[1] < Y(P.hipY - HH * 0.35) && Math.abs(a.W[0] - tx) < P.shW * 1.2) || a.W[1] < shY || Math.abs(a.W[0] - tx) < P.shW * 0.55;

  // ---------------------------------------------------------------- orden de dibujo
  const legOrder = legs.slice().sort((a, b) => (a.near ? 1 : 0) - (b.near ? 1 : 0));
  if (!R.anaco && base !== "sentado") { // cadera del pantalón (de la cintura a las piernas)
    const wy = Y(P.hipY - HH * 0.32);
    cel(ctx, L, () => {
      ctx.moveTo(-P.hipW * 0.82 + tx, wy); ctx.lineTo(P.hipW * 0.82 + tx, wy);
      ctx.quadraticCurveTo(P.hipW * 1.0 + tx * 0.5, hip[1], legs[1].H[0] + P.legW * 0.55, hip[1] + HH * 0.12);
      ctx.lineTo(legs[0].H[0] - P.legW * 0.55, hip[1] + HH * 0.12);
      ctx.quadraticCurveTo(-P.hipW * 1.0 + tx * 0.5, hip[1], -P.hipW * 0.82 + tx, wy); ctx.closePath();
    }, pantal, ld, P.legW * 0.2, lw, rim);
  }
  if (base !== "sentado") for (const g of legOrder) {
    if (R.anaco && base === "talones") { pie(ctx, L, g.A, -dirX * 0.6, footL * 0.85, calz, calzC, skin, ld, lw); continue; }
    if (R.anaco && base !== "rodillas") { pie(ctx, L, g.A, g.dir, footL, calz, calzC, skin, ld, lw); continue; }
    if (R.anaco && base === "rodillas") { pie(ctx, L, g.A, -dirX * 0.2, footL * 0.9, calz, calzC, skin, ld, lw); continue; }
    drawLeg(g);
  }

  // falda larga (anaco)
  if (R.anaco) {
    const top = Y(P.hipY - HH * 0.3);
    const kneel = base === "rodillas" || base === "talones", sit = base === "sentado";
    const hem = kneel ? -P.legW * 0.1 : sit ? -P.legW * 0.3 : -P.legW * 1.15;
    const hw = kneel ? P.hipW * 1.75 : sit ? P.hipW * 1.8 : P.hipW * 1.35 + wind * P.hipW * 0.1;
    const cx = base === "talones" ? dirX * P.thigh * (0.12 + Math.abs(giro) * 0.3) : kneel ? dirX * P.thigh * 0.06 : 0;
    const skirt = () => {
      const pts: P2[] = [[-P.hipW * 0.8, top], [P.hipW * 0.8, top], [P.hipW * 1.08, top + (hem - top) * 0.22],
        [cx + hw * 0.9 + sway(P.hipW * 0.2, 1), hem - (hem - top) * 0.25], [cx + hw + sway(P.hipW * 0.3, 2), hem - P.legW * 0.06]];
      for (let i = 5; i >= 1; i--) pts.push([cx - hw + (2 * hw * i) / 6 + sway(P.hipW * 0.2, i), hem + (i % 2 ? P.legW * 0.07 : P.legW * 0.02)]);
      pts.push([cx - hw + sway(P.hipW * 0.3, 7), hem - P.legW * 0.06], [cx - hw * 0.9 + sway(P.hipW * 0.2, 5), hem - (hem - top) * 0.25], [-P.hipW * 1.08, top + (hem - top) * 0.22]);
      curva(ctx, pts);
    };
    celV(ctx, L, skirt, R.anaco, ld, P.hipW * 0.32, lw, rim, [cx, (top + hem) / 2, hw, (hem - top) / 2]);
    ctx.save(); ctx.beginPath(); skirt(); ctx.clip();
    ctx.strokeStyle = alpha(shC(L, R.anaco), 0.9); ctx.lineWidth = lw * 1.2;
    for (const u of [-0.5, 0.05, 0.55]) { ctx.beginPath(); ctx.moveTo(u * P.hipW * 0.7, top + HH * 0.1); ctx.quadraticCurveTo(cx + u * hw * 0.8, (top + hem) / 2, cx + u * hw, hem); ctx.stroke(); }
    if (R.anacoFranja) { ctx.strokeStyle = litC(L, R.anacoFranja); ctx.lineWidth = P.legW * 0.26; ctx.beginPath(); ctx.moveTo(cx - hw * 1.1, hem - P.legW * 0.42); ctx.lineTo(cx + hw * 1.1, hem - P.legW * 0.42); ctx.stroke(); }
    ctx.restore();
  }

  // torso
  const camisa = R.camisa ?? "#f7f1e3";
  const S0 = shoulder(-1), S1 = shoulder(1);
  const waist = Y(P.hipY - HH * 0.25);
  const cint = pj.sexo === "m" && !P.nino ? 0.62 : 0.78;
  const torso = () => {
    const bot = R.anaco ? Y(P.hipY - HH * 0.24) : Y(P.hipY - HH * 0.28);
    const lo = R.poncho ? 0.16 : 0.06;
    const lado = (S: P2, sd: number): P2[] => [
      [neck[0] + sd * HW * 0.16, neck[1] + HH * 0.02],
      R.poncho ? [neck[0] + (S[0] - neck[0]) * 0.55, S[1] + HH * 0.2] as P2                                // bajo el poncho: hombros angostos, no asoman
               : [S[0] - sd * P.armW * 0.2, S[1] + HH * (R.chalina ? 0.2 : -0.02)],
      R.poncho ? [neck[0] + (S[0] - neck[0]) * 0.75, S[1] + HH * 0.4] as P2
               : [S[0] + sd * P.armW * 0.12, S[1] + HH * (R.chalina ? 0.3 : lo)],
      [S[0] + sd * P.armW * 0.02, (S[1] + waist) / 2],                                            // costado
      [sd * P.hipW * cint + tx, waist],
      [sd * P.hipW * 0.86 + tx * 0.5, bot],
    ];
    curva(ctx, [...lado(S0, -1), ...lado(S1, 1).reverse()], true, 0.85);
  };
  // brazos: con poncho/chalina van debajo; sin cobertor, encima del torso
  if (cubre) for (const a of arms) fullArm(a);
  celV(ctx, L, torso, camisa, ld, HW * 0.1, lw, rim, [tx, (shY + waist) / 2, P.shW * 1.15, (waist - shY) / 2 + HH * 0.1]);
  if (R.anaco && base !== "sentado") { // faja tejida en la cintura
    const fy = Y(P.hipY - HH * 0.3), fh = HH * 0.13, fw = P.hipW * 0.86;
    const faja = () => { ctx.moveTo(-fw + tx * 0.6, fy - fh * 0.5); ctx.quadraticCurveTo(tx * 0.6, fy - fh * 0.35, fw + tx * 0.6, fy - fh * 0.5); ctx.lineTo(fw * 1.04 + tx * 0.6, fy + fh * 0.5); ctx.quadraticCurveTo(tx * 0.6, fy + fh * 0.65, -fw * 1.04 + tx * 0.6, fy + fh * 0.5); ctx.closePath(); };
    const fc = R.faja ?? R.anacoFranja ?? "#c0504a";
    cel(ctx, L, faja, fc, ld, fh * 0.2, lw, rim);
    ctx.save(); ctx.beginPath(); faja(); ctx.clip();
    ctx.strokeStyle = alpha(litC(L, R.fajaFranja ?? "#f2d36b"), 0.9); ctx.lineWidth = fh * 0.12;
    for (const d of [-0.2, 0.2]) { ctx.beginPath(); ctx.moveTo(-fw * 1.1 + tx * 0.6, fy + fh * d); ctx.quadraticCurveTo(tx * 0.6, fy + fh * (d + 0.14), fw * 1.1 + tx * 0.6, fy + fh * d); ctx.stroke(); }
    ctx.fillStyle = alpha(litC(L, R.fajaFranja ?? "#f2d36b"), 0.9);
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.arc(i * fw * 0.27 + tx * 0.6, fy + fh * 0.08, fh * 0.07, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  if (!R.poncho) { // cuello de la blusa/camisa
    ctx.strokeStyle = shC(L, camisa); ctx.lineWidth = lw * 1.2;
    ctx.beginPath(); ctx.moveTo(neck[0] - HW * 0.14, neck[1] + HH * 0.04); ctx.quadraticCurveTo(neck[0], neck[1] + HH * 0.16, neck[0] + HW * 0.14, neck[1] + HH * 0.04); ctx.stroke();
  }

  // poncho: cae de los hombros en forma de A y cubre los brazos; sus esquinas se levantan con los codos
  if (R.poncho) {
    const len = (-P.shY - P.crotch) * 0.72 * (R.ponchoLargo ?? 1) + HH * 0.12;   // hasta la cadera, como en la guía
    const hemY = shY + len + sway(HH * 0.02, 3);
    const side = (a: typeof arms[0]): [P2, P2] => {
      const s = a.s;
      const hang: P2 = [a.S[0] + s * (P.armW * 1.15 + len * 0.16), hemY - HH * 0.02];
      const elb: P2 = [a.E[0] + s * P.armW * 0.6, a.E[1] + P.armW * 0.5];
      const raise = 0.5 * clamp((hang[1] - elb[1]) / (len * 0.55), 0, 1);
      return [[a.S[0] + s * P.armW * 0.75, a.S[1] + HH * 0.16], lerp2(hang, elb, raise)];
    };
    const [sh0, c0] = side(arms[0]), [sh1, c1] = side(arms[1]);
    const mid: P2 = [tx, hemY + HH * 0.07];
    const hc0: P2 = [(c0[0] + mid[0]) / 2, (c0[1] + mid[1]) / 2 + HH * 0.03], hc1: P2 = [(c1[0] + mid[0]) / 2, (c1[1] + mid[1]) / 2 + HH * 0.03];
    const ponchoPath = () => {
      const lado = (sh: P2, c: P2, sd: number, i: number): P2[] => {
        const col: P2 = [neck[0] + sd * HW * 0.2, neck[1] + HH * 0.03];
        const dg = (u: number, sale: number): P2 => [col[0] + (c[0] - col[0]) * u + sd * P.armW * sale, col[1] + (c[1] - col[1]) * u];
        return [                                                                                           // del cuello a la punta en diagonal
          dg(0.14, 0.05),
          [sh[0] - sd * P.armW * 0.2, sh[1] + HH * 0.17],                                                   // la tela se apoya en el hombro (más abajo que el cuello)
          (() => { const q0: P2 = [sh[0] - sd * P.armW * 0.2, sh[1] + HH * 0.17], u = 0.55;                          // recto (apenas convexo) hasta la punta
            return [q0[0] + (c[0] - q0[0]) * u + sd * P.armW * 0.12 + sway(HH * 0.02, i), q0[1] + (c[1] - q0[1]) * u] as P2; })(),
          [c[0] - sd * HW * 0.03 + sway(HH * 0.03, i), c[1] - HH * 0.03],                                  // punta redondeada
        ];
      };
      const iz = lado(sh0, c0, -1, 1), de = lado(sh1, c1, 1, 2);
      curva(ctx, [[neck[0] - HW * 0.2, neck[1] + HH * 0.03], ...iz, [c0[0] + HW * 0.03, c0[1] + HH * 0.015], qd(c0, hc0, mid, 0.5), mid,
        qd(mid, hc1, c1, 0.5), [c1[0] - HW * 0.03, c1[1] + HH * 0.015], ...de.reverse(), [neck[0] + HW * 0.2, neck[1] + HH * 0.03], [neck[0], neck[1] + HH * 0.1]]);
    };
    celV(ctx, L, ponchoPath, R.poncho, ld, HW * 0.14, lw, rim, [tx, (shY + hemY) / 2, Math.max(Math.abs(c0[0] - tx), Math.abs(c1[0] - tx)), (hemY - shY) / 2 + HH * 0.12]);
    ctx.save(); ctx.beginPath(); ponchoPath(); ctx.clip();
    // pliegues desde los hombros: cada uno es un valle de sombra difusa con un filo de luz al lado (tela con cuerpo)
    const sc = Math.abs(ctx.getTransform().a) || 1;
    const pliegue = (S: P2, c: P2, dx: number) => { ctx.beginPath(); ctx.moveTo(S[0] * 0.55 + neck[0] * 0.45 + dx, S[1] + HH * 0.04); ctx.quadraticCurveTo(S[0] * 0.75 + c[0] * 0.1 + dx, (S[1] + hemY) / 2, (c[0] * 0.55 + tx * 0.45) + dx * 1.6, hemY); };
    for (const [S, c] of [[sh0, c0], [sh1, c1]] as [P2, P2][]) {
      if (VOL > 0) {
        ctx.filter = `blur(${Math.max(1, HW * 0.05 * sc).toFixed(1)}px)`;
        pliegue(S, c, 0); ctx.strokeStyle = `rgba(50,15,40,${0.3 * VOL})`; ctx.lineWidth = HW * 0.16; ctx.stroke();
        pliegue(S, c, ld * HW * 0.11); ctx.strokeStyle = `rgba(255,240,230,${0.16 * VOL})`; ctx.lineWidth = HW * 0.07; ctx.stroke();
        ctx.filter = "none";
      }
      pliegue(S, c, 0); ctx.strokeStyle = alpha(shC(L, R.poncho), 0.8); ctx.lineWidth = lw * 1.1; ctx.stroke();
    }
    if (VOL > 0) { // la tela se dobla sobre los brazos: sombra difusa a lo largo de cada costado
      ctx.filter = `blur(${Math.max(1, HW * 0.08 * sc).toFixed(1)}px)`;
      for (const [S, c] of [[sh0, c0], [sh1, c1]] as [P2, P2][]) {
        ctx.beginPath(); ctx.moveTo(S[0], S[1]); ctx.quadraticCurveTo(S[0] + (c[0] - S[0]) * 0.2, (S[1] + c[1]) / 2, c[0], c[1]);
        ctx.strokeStyle = `rgba(50,15,40,${(Math.sign(S[0] - tx) === -Math.sign(ld) ? 0.35 : 0.14) * VOL})`; ctx.lineWidth = HW * 0.3; ctx.stroke();
      }
      ctx.filter = "none";
    }
    if (R.ponchoRayas) { // poncho de rayas verticales (como el del abuelo)
      ctx.strokeStyle = alpha(litC(L, R.ponchoRayas), 0.85);
      for (let i = -9; i <= 9; i++) {
        const x = tx + i * HW * 0.13; ctx.lineWidth = HW * (i % 3 === 0 ? 0.07 : 0.03);
        ctx.beginPath(); ctx.moveTo(x * 0.6 + neck[0] * 0.4, shY); ctx.quadraticCurveTo(x * 0.9, (shY + hemY) / 2, x * 1.15, hemY + HH * 0.1); ctx.stroke();
      }
    }
    if (R.ponchoBorde) { // ribete de color por todo el borde
      ctx.beginPath(); ponchoPath(); ctx.strokeStyle = litC(L, R.ponchoBorde); ctx.lineWidth = HW * 0.2; ctx.stroke();
    }
    if (R.ponchoFranja) { // dos franjas paralelas al borde
      ctx.strokeStyle = litC(L, R.ponchoFranja); ctx.lineWidth = HH * 0.028;
      for (const d of [HH * 0.15, HH * 0.09]) {
        ctx.beginPath(); ctx.moveTo(c0[0] - HH * 0.2, c0[1] - d);
        ctx.quadraticCurveTo((c0[0] + mid[0]) / 2, (c0[1] + mid[1]) / 2 + HH * 0.03 - d, mid[0], mid[1] - d);
        ctx.quadraticCurveTo((c1[0] + mid[0]) / 2, (c1[1] + mid[1]) / 2 + HH * 0.03 - d, c1[0] + HH * 0.2, c1[1] - d); ctx.stroke();
      }
    }
    ctx.restore();
    ctx.strokeStyle = litC(L, mix(R.poncho, "#000000", 0.2)); ctx.lineWidth = lw * 1.1; // flecos
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      const q = (a: P2, c: P2, b: P2, v: number): P2 => [(1 - v) * (1 - v) * a[0] + 2 * (1 - v) * v * c[0] + v * v * b[0], (1 - v) * (1 - v) * a[1] + 2 * (1 - v) * v * c[1] + v * v * b[1]];
      const pt = u < 0.5 ? q(c0, [(c0[0] + mid[0]) / 2, (c0[1] + mid[1]) / 2 + HH * 0.03], mid, u * 2) : q(mid, [(c1[0] + mid[0]) / 2, (c1[1] + mid[1]) / 2 + HH * 0.03], c1, (u - 0.5) * 2);
      ctx.beginPath(); ctx.moveTo(pt[0], pt[1]); ctx.lineTo(pt[0] + sway(HH * 0.02, i), pt[1] + HH * 0.045); ctx.stroke();
    }
    cel(ctx, L, () => { // cuello de la camisa asomando
      ctx.moveTo(neck[0] - HW * 0.17, neck[1] + HH * 0.03); ctx.lineTo(neck[0], neck[1] + HH * 0.17); ctx.lineTo(neck[0] + HW * 0.17, neck[1] + HH * 0.03);
      ctx.lineTo(neck[0] + HW * 0.08, neck[1] + HH * 0.1); ctx.lineTo(neck[0], neck[1] + HH * 0.12); ctx.lineTo(neck[0] - HW * 0.08, neck[1] + HH * 0.1); ctx.closePath();
    }, camisa, ld, HH * 0.02, lw);
  }

  // chalina sobre los hombros, anudada en el pecho, tapando la parte de arriba de los brazos
  if (R.chalina) {
    const knot: P2 = [neck[0] + tx * 0.3, shY + HH * 0.36];
    const cE = (a: typeof arms[0]): P2 => { const m = lerp2(a.S, a.E, 0.85); return [m[0] + a.s * P.armW * 0.8, m[1] + HH * 0.04]; };
    const e0 = cE(arms[0]), e1 = cE(arms[1]);
    const sh = () => {
      const lado = (S: P2, e: P2, sd: number, i: number): P2[] => [
        [neck[0] + sd * HW * 0.24, neck[1] + HH * 0.02],
        [neck[0] + (S[0] - neck[0]) * 0.5, neck[1] + HH * 0.11 + (S[1] - neck[1]) * 0.55],
        [S[0] + sd * P.armW * 0.5, S[1] + HH * 0.22],
        [e[0] + sd * P.armW * 0.05 + sway(HH * 0.02, i), (S[1] + e[1]) / 2 + HH * 0.06],
        [e[0] + sway(HH * 0.03, i), e[1]],
        [e[0] - sd * P.armW * 0.9, e[1] + HH * 0.04],
        [knot[0] + sd * HW * 0.12, knot[1]],
      ];
      curva(ctx, [...lado(S0, e0, -1, 1), ...lado(S1, e1, 1, 2).reverse(), [neck[0], neck[1] + HH * 0.2]], true, 0.9);
    };
    celV(ctx, L, sh, R.chalina, ld, HW * 0.1, lw, rim, [neck[0], (shY + knot[1]) / 2, P.shW * 1.35, HH * 0.4]);
    if (R.chalinaFranja) {
      ctx.save(); ctx.beginPath(); sh(); ctx.clip();
      ctx.strokeStyle = alpha(litC(L, R.chalinaFranja), 0.85); ctx.lineWidth = HH * 0.016;
      for (const [S, e] of [[S0, e0], [S1, e1]] as [P2, P2][]) { ctx.beginPath(); ctx.moveTo(S[0], S[1] - HH * 0.02); ctx.quadraticCurveTo(e[0] * 1.02, (S[1] + e[1]) / 2, e[0] * 0.98, e[1] - HH * 0.03); ctx.stroke(); }
      ctx.restore();
    }
    cel(ctx, L, () => { ctx.ellipse(knot[0], knot[1], HW * 0.11, HH * 0.06, 0, 0, TAU); }, R.chalina, ld, HH * 0.02, lw);
    cel(ctx, L, () => { // puntas del nudo
      ctx.moveTo(knot[0] - HW * 0.06, knot[1]); ctx.lineTo(knot[0] - HW * 0.18 + sway(HH * 0.04, 3), knot[1] + HH * 0.36);
      ctx.lineTo(knot[0] - HW * 0.01 + sway(HH * 0.04, 4), knot[1] + HH * 0.33); ctx.lineTo(knot[0] + HW * 0.02, knot[1]); ctx.closePath();
      ctx.moveTo(knot[0] + HW * 0.03, knot[1]); ctx.lineTo(knot[0] + HW * 0.1 + sway(HH * 0.04, 5), knot[1] + HH * 0.3);
      ctx.lineTo(knot[0] + HW * 0.24 + sway(HH * 0.04, 6), knot[1] + HH * 0.28); ctx.lineTo(knot[0] + HW * 0.08, knot[1]); ctx.closePath();
    }, R.chalina, ld, HH * 0.02, lw);
  }

  const acc = pj.accesorios ?? {};
  if (acc.collar) { // varias vueltas de cuentas alrededor del cuello
    const cc = litC(L, acc.collar), csh = shC(L, acc.collar);
    for (let v = 0; v < 3; v++) {
      const r = HW * (0.24 + v * 0.07), cyC = neck[1] + HH * (0.08 + v * 0.045), nB = 9 + v * 3;
      for (let i = 0; i <= nB; i++) {
        const a = Math.PI * (0.12 + 0.76 * i / nB), x = neck[0] + Math.cos(a) * r * 1.25, y = cyC + Math.sin(a) * r * 0.55;
        const rb = HW * 0.032;
        ctx.fillStyle = csh; ctx.beginPath(); ctx.arc(x, y, rb, 0, TAU); ctx.fill();
        ctx.fillStyle = cc; ctx.beginPath(); ctx.arc(x - ld * rb * 0.25, y - rb * 0.25, rb * 0.72, 0, TAU); ctx.fill();
      }
    }
  }
  // brazos sin cobertor, o antebrazos que salen por delante del poncho/chalina
  for (const a of arms) {
    if (!cubre) fullArm(a);
    else if (inFront(a)) forearm(a, 0.15);
  }
  // sentado: rodillas delante, con los brazos abrazándolas
  if (base === "sentado") { // espinillas delante (las rodillas arriba) y los brazos rodeándolas
    for (const g of legOrder) {
      tuboV(ctx, L, [g.K, g.A], [P.legW * 1.15, P.legW * 0.72], pantal, ld, P.legW * 0.22, lw, rim);
      pie(ctx, L, g.A, g.dir, footL, calz, calzC, skin, ld, lw);
    }
    for (const a of arms) forearm(a, 0.35);
  }

  // corona entre las manos
  if (p.corona) {
    const c = lerp2(arms[0].W, arms[1].W, 0.5);
    corona(ctx, L, c[0], c[1] + P.hand * 0.55, HW * 0.62, p.corona, lw);
    for (const a of arms) mano(ctx, L, a.W, Math.atan2(a.W[1] - a.E[1], a.W[0] - a.E[0]), P.hand, false, skin, ld, lw, -a.s);
  }

  // ---------------------------------------------------------------- cuello y cabeza
  sombraSuave(ctx, neck[0] + ld * HW * 0.04, shY + HH * 0.07, HW * 0.42, HH * 0.1, 0.32);       // la cabeza oscurece el pecho
  const cuello = () => tube(ctx, [[neck[0], shY + HH * 0.02], [neck[0] + tx * 0.2, neck[1] - HH * 0.12]], [HW * 0.34, HW * 0.31]);
  cel(ctx, L, cuello, skin, ld, HW * 0.06, lw, 0, false);
  ctx.save(); ctx.beginPath(); cuello(); ctx.clip();
  sombraSuave(ctx, neck[0], neck[1] - HH * 0.06, HW * 0.26, HH * 0.13, 0.75);                      // sombra de la barbilla en el cuello
  ctx.restore();
  ctx.beginPath(); cuello(); ctx.lineWidth = lw; ctx.strokeStyle = L.line; ctx.stroke();
  ctx.save(); headTf();
  cabeza(ctx, L, pj, p, hx, hy, HW, HH, skin, pelo, peloHi, ld, lw, rim, giro, up, t, wind);
  ctx.restore();
}

// ------------------------------------------------------------------------------------------------ cabeza
function cabeza(ctx: Ctx, L: Look, pj: Personaje, p: Pose, hx: number, hy: number, HW: number, HH: number, skin: string, pelo: string, peloHi: string,
  ld: number, lw: number, rim: number, giro: number, up: number, t: number, wind: number) {
  const P = pj.P, CS = charStyle();
  const nino = P.nino, mujer = pj.sexo === "m";
  const sway = (amt: number, i = 0) => wind * amt * (0.7 + 0.3 * Math.sin(t * 8 + i * 1.7));
  const top = hy - HH * 0.5;
  const rc = HW * 0.5;                                   // radio del cráneo
  const cy = top + rc * 1.02;
  const RG = pj.R;
  const chinY = top + HH * (1 + RG.largo) - up * HH * 0.02;
  const fx = giro * HW * 0.16;                           // las facciones se corren al girar
  const jawW = HW * (nino ? 0.46 : mujer ? 0.4 : 0.43) * RG.jaw;

  // oreja (del lado que se ve más)
  const earS = giro >= 0 ? -1 : 1;
  const earX = hx + earS * rc * (0.98 - Math.abs(giro) * 0.12) + fx * 0.3, earY = cy + rc * 0.32;
  cel(ctx, L, () => { ctx.ellipse(earX, earY, HW * 0.08, HH * 0.1, earS * 0.2, 0, TAU); }, skin, ld, HW * 0.02, lw);

  // cara
  const face = () => {
    const cw = HW * (nino ? 0.22 : 0.15) * RG.chin;          // ancho de la barbilla
    ctx.moveTo(hx - rc, cy);
    ctx.arc(hx, cy, rc, Math.PI, 0);
    const nearR = 1 + Math.max(0, giro) * 0.05, nearL = 1 + Math.max(0, -giro) * 0.05;
    const sq = RG.cuadrada ? 0.06 : 0;                     // cara cuadrada: mandíbula marcada
    ctx.bezierCurveTo(hx + rc * nearR, cy + rc * (0.62 + sq * 2), hx + jawW * (1.08 + sq * 2) + fx * 0.3, chinY - HH * (0.13 - sq), hx + fx * 0.9 + cw, chinY - HH * 0.03);
    ctx.quadraticCurveTo(hx + fx * 0.9, chinY + HH * 0.015, hx + fx * 0.9 - cw, chinY - HH * 0.03);
    ctx.bezierCurveTo(hx - jawW * (1.08 + sq * 2) + fx * 0.3, chinY - HH * (0.13 - sq), hx - rc * nearL, cy + rc * (0.62 + sq * 2), hx - rc, cy);
    ctx.closePath();
  };
  celV(ctx, L, face, skin, ld, HW * 0.09, lw, rim * 0.8, [hx + fx * 0.3, (cy - rc + chinY) / 2 + HH * 0.05, rc * 1.05, (chinY - cy + rc) / 2], 1.1);
  ctx.save(); ctx.beginPath(); face(); ctx.clip();                       // el flequillo da sombra en la frente
  sombraSuave(ctx, hx + fx - ld * HW * 0.05, cy - rc * 0.12, rc * 1.15, rc * 0.42, 0.42);
  sombraSuave(ctx, hx + fx * 0.9, chinY - HH * 0.02, rc * 0.5, HH * 0.06, 0.18);    // bajo la boca/barbilla
  ctx.restore();
  if (P.edad >= 55) { // arrugas: frente, patas de gallo y surcos junto a la boca
    const k = clamp((P.edad - 50) / 25);
    ctx.strokeStyle = alpha(shC(L, skin), 0.55 + 0.35 * k); ctx.lineWidth = lw * 0.8; ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) { const y = cy - rc * (0.12 - i * 0.1); ctx.beginPath(); ctx.moveTo(hx + fx - rc * 0.38, y); ctx.quadraticCurveTo(hx + fx, y - rc * 0.06, hx + fx + rc * 0.38, y); ctx.stroke(); }
    for (const sd of [-1, 1]) {
      const ex = hx + fx + sd * rc * 0.78, ey = cy + rc * 0.42;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(ex, ey + i * rc * 0.06); ctx.lineTo(ex + sd * rc * 0.13, ey + i * rc * 0.1); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(hx + fx + sd * rc * 0.22, cy + rc * 0.78); ctx.quadraticCurveTo(hx + fx + sd * rc * 0.36, cy + rc * 0.95, hx + fx + sd * rc * 0.3, cy + rc * 1.1); ctx.stroke();
    }
  }

  // ojos
  const gesto = p.gesto ?? "neutral";
  const eY = cy + rc * (nino ? 0.42 : 0.36) - up * HH * 0.03;
  const ew = P.eye * RG.ojo, eh = P.eye * RG.ojo * RG.ojoAlto * (nino ? 1.3 : mujer ? 1.18 : 1.22);
  const eX = Math.max(HW * (nino ? 0.2 : 0.19), ew * 1.22) * RG.ojoSep;
  const blink = clamp(p.parpadeo ?? 0);
  const sad = gesto === "triste" || gesto === "llora" || gesto === "perdido";
  const lidDrop = clamp(blink + (gesto === "tierno" ? 0.3 : 0) + (sad ? 0.06 : 0) + (mujer && !nino ? 0.03 : 0));
  const lagr = clamp(p.lagrimas ?? 0) + (gesto === "llora" ? 0.6 : 0);
  const mx = (p.mirada?.[0] ?? 0) * 0.35 + giro * 0.25, my = (p.mirada?.[1] ?? 0) * 0.3 - up * 0.15;
  const ojo = (s: number) => {
    const far = Math.sign(giro) === -s ? 1 - Math.abs(giro) * 0.3 : 1;
    const cx = hx + s * eX * (1 - Math.abs(giro) * (Math.sign(giro) === -s ? 0.15 : -0.05)) + fx, cyE = eY;
    const w = ew * far, h = eh;
    const tilt = (sad ? s * 0.12 : gesto === "sonrisa" ? -s * 0.05 : 0) - s * RG.ojoTilt;   // triste: el lado interior sube; rasgados: la punta de afuera sube
    if (gesto === "cerrados" || lidDrop > 0.85) {
      ctx.strokeStyle = L.line; ctx.lineWidth = lw * 2; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(cx - w, cyE + h * 0.05); ctx.quadraticCurveTo(cx, cyE + h * (gesto === "sonrisa" ? -0.35 : 0.35), cx + w, cyE + h * 0.05); ctx.stroke();
      ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(cx + s * w, cyE); ctx.lineTo(cx + s * w * 1.25, cyE - h * 0.1); ctx.stroke();
      return;
    }
    ctx.save(); ctx.translate(cx, cyE); ctx.rotate(tilt);
    const tp = -h * 0.62 + lidDrop * h * 1.1;
    const shape = () => {
      ctx.moveTo(-w, -h * 0.05);
      ctx.bezierCurveTo(-w * 0.85, tp - h * 0.05, w * 0.6, tp - h * 0.12, w * 1.02, -h * 0.1);
      ctx.bezierCurveTo(w * 0.95, h * 0.5, -w * 0.6, h * 0.72, -w, -h * 0.05);
      ctx.closePath();
    };
    ctx.beginPath(); shape(); ctx.fillStyle = "#fffdf8"; ctx.fill();
    ctx.save(); ctx.clip();
    const ix = mx * w, iy = my * h + h * 0.06;
    const g = ctx.createLinearGradient(0, -h * 0.6, 0, h * 0.6);
    g.addColorStop(0, "#0c0810"); g.addColorStop(0.5, pj.C.ojos); g.addColorStop(1, mix(pj.C.ojos, "#b09080", 0.6));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(ix, iy, w * 0.62 * RG.iris, Math.max(h * 0.56, w * 0.5) * RG.iris, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = "#08050a"; ctx.beginPath(); ctx.ellipse(ix, iy + h * 0.02, w * 0.28, h * 0.27, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = alpha(L.celShadow, 0.28); ctx.beginPath(); ctx.ellipse(0, tp - h * 0.04, w * 1.2, h * 0.16, 0, 0, TAU); ctx.fill(); // sombra del párpado
    const wet = lagr > 0.25 ? 1.35 : 1;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.ellipse(ix - w * 0.24, iy - h * 0.2, w * 0.2 * wet, h * 0.15 * wet, -0.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(ix + w * 0.22, iy + h * 0.22, w * 0.08 * wet, 0, TAU); ctx.fill();
    if (lagr > 0.25) { ctx.strokeStyle = "rgba(225,242,255,.9)"; ctx.lineWidth = lw * 1.6; ctx.beginPath(); ctx.moveTo(-w * 0.8, h * 0.45); ctx.quadraticCurveTo(0, h * 0.68, w * 0.8, h * 0.42); ctx.stroke(); }
    ctx.restore();
    // línea superior gruesa con pestañas, pliegue, línea inferior
    ctx.strokeStyle = L.line; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.lineWidth = lw * (mujer ? 2.8 : 2.3);
    ctx.beginPath(); ctx.moveTo(-w * 1.04, -h * 0.02); ctx.bezierCurveTo(-w * 0.85, tp - h * 0.05, w * 0.6, tp - h * 0.12, w * 1.06, -h * 0.12); ctx.stroke();
    ctx.lineWidth = lw * 1.4;
    const oc = s > 0 ? 1 : -1; // esquina exterior
    ctx.beginPath(); ctx.moveTo(oc * w * 1.0, -h * (oc > 0 ? 0.12 : 0.02)); ctx.lineTo(oc * w * 1.28, -h * 0.3); ctx.stroke();
    if (mujer) { ctx.beginPath(); ctx.moveTo(oc * w * 0.85, tp * 0.75); ctx.lineTo(oc * w * 1.1, tp * 1.05); ctx.stroke(); }
    ctx.lineWidth = lw * 0.7; ctx.strokeStyle = alpha(L.line, 0.45);
    ctx.beginPath(); ctx.moveTo(-oc * w * 0.1, tp - h * 0.3); ctx.quadraticCurveTo(oc * w * 0.5, tp - h * 0.38, oc * w * 0.9, tp - h * 0.2); ctx.stroke();
    if (!nino) { ctx.beginPath(); ctx.moveTo(oc * w * 0.35, h * 0.6); ctx.quadraticCurveTo(oc * w * 0.65, h * 0.55, oc * w * 0.85, h * 0.4); ctx.stroke(); }
    ctx.restore();
  };
  ojo(-1); ojo(1);
  // lágrimas que bajan por las mejillas
  if (lagr > 0.3) for (const s of [-1, 1]) {
    const cx = hx + s * eX + fx, y0 = eY + eh * 0.6, len = HH * 0.22 * clamp(lagr);
    ctx.strokeStyle = "rgba(205,232,255,.8)"; ctx.lineWidth = ew * 0.16 + lw;
    ctx.beginPath(); ctx.moveTo(cx - s * ew * 0.25, y0); ctx.quadraticCurveTo(cx - s * ew * 0.35, y0 + len * 0.5, cx - s * ew * 0.2, y0 + len); ctx.stroke();
    ctx.fillStyle = "rgba(240,250,255,.95)"; ctx.beginPath(); ctx.ellipse(cx - s * ew * 0.2, y0 + len, ew * 0.12 + lw, ew * 0.16 + lw, 0, 0, TAU); ctx.fill();
  }
  // cejas
  ctx.strokeStyle = mix(L.line, pelo, 0.35); ctx.lineWidth = lw * (mujer ? 1.3 : 1.8) * RG.ceja; ctx.lineCap = "round";
  for (const s of [-1, 1]) {
    const bx = hx + s * eX + fx, by = eY - Math.max(eh, ew * 0.9) * 0.95 * RG.cejaAlto - (gesto === "sorpresa" ? eh * 0.25 : 0);
    const inner = sad ? -eh * 0.28 : gesto === "tierno" ? -eh * 0.12 : 0;
    ctx.beginPath(); ctx.moveTo(bx - s * ew * 0.55, by + inner); ctx.quadraticCurveTo(bx + s * ew * 0.2, by - eh * 0.2, bx + s * ew * 1.05, by + eh * 0.08); ctx.stroke();
  }
  // rubor con rayitas (anime retro)
  if (CS.blush && (nino || mujer)) for (const s of [-1, 1]) {
    const bx = hx + s * eX * 1.05 + fx, by = eY + eh * 0.95;
    ctx.fillStyle = "rgba(240,120,120,.22)"; ctx.beginPath(); ctx.ellipse(bx, by, ew * 0.75, ew * 0.32, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = "rgba(220,90,90,.45)"; ctx.lineWidth = lw * 0.8;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(bx + i * ew * 0.28 - ew * 0.06, by + ew * 0.12); ctx.lineTo(bx + i * ew * 0.28 + ew * 0.06, by - ew * 0.12); ctx.stroke(); }
  }
  // nariz
  const nY = eY + eh * (nino ? 0.95 : 1.15), nx = hx + fx * 1.25;
  ctx.strokeStyle = alpha(L.line, 0.75); ctx.lineWidth = lw * 1.1;
  if (RG.nariz === "punto") { ctx.beginPath(); ctx.moveTo(nx - HW * 0.012, nY); ctx.lineTo(nx + HW * 0.012, nY + eh * 0.02); ctx.stroke(); }
  else {
    const nl = RG.nariz === "grande" ? 1.5 : 1;
    ctx.beginPath(); ctx.moveTo(nx + giro * HW * 0.02 - ld * HW * 0.01, nY - eh * 0.45 * nl); ctx.quadraticCurveTo(nx + HW * 0.03 * nl * (giro || 0.3), nY, nx - HW * 0.015 * nl, nY + eh * 0.05); ctx.stroke();
    if (RG.nariz === "grande") { ctx.beginPath(); ctx.arc(nx - HW * 0.03, nY + eh * 0.02, HW * 0.025, 0.2, Math.PI - 0.2); ctx.stroke(); ctx.beginPath(); ctx.arc(nx + HW * 0.04, nY + eh * 0.02, HW * 0.022, 0.2, Math.PI - 0.4); ctx.stroke(); }
  }
  if (RG.pecas) { // pecas sobre la nariz y las mejillas
    const rr = rng(Math.round(HW * 7)); ctx.fillStyle = alpha(mix(skin, "#8a4a2a", 0.55), 0.75);
    for (let i = 0; i < 16; i++) { const sd = i % 2 ? 1 : -1; const px = nx + sd * (HW * 0.05 + rr() * HW * 0.2), py = nY - eh * 0.1 + (rr() - 0.5) * eh * 0.5; ctx.beginPath(); ctx.arc(px, py, HW * 0.008 + rr() * HW * 0.006, 0, TAU); ctx.fill(); }
  }
  // barba y bigote (antes de la boca, para que la boca quede encima)
  const mY = nY + (chinY - nY) * 0.45, mX = hx + fx * 1.15;
  if (RG.barba !== "ninguna" && !nino) {
    const bc = RG.barbaColor ?? pelo, mw0 = HW * 0.08 * RG.boca;
    const bigote = () => {
      ctx.moveTo(mX - mw0 * 1.45, mY - mw0 * 0.05);
      ctx.quadraticCurveTo(mX - mw0 * 0.9, mY - mw0 * 0.95, mX, mY - mw0 * 0.7);
      ctx.quadraticCurveTo(mX + mw0 * 0.9, mY - mw0 * 0.95, mX + mw0 * 1.45, mY - mw0 * 0.05);
      ctx.quadraticCurveTo(mX + mw0 * 0.6, mY - mw0 * 0.45, mX, mY - mw0 * 0.38);
      ctx.quadraticCurveTo(mX - mw0 * 0.6, mY - mw0 * 0.45, mX - mw0 * 1.45, mY - mw0 * 0.05); ctx.closePath();
    };
    if (RG.barba === "completa") {
      ctx.save(); ctx.beginPath(); face(); ctx.clip();
      const barbaPath = () => {
        const yb = cy + rc * 0.55;                                        // patillas
        ctx.moveTo(hx - rc * 1.2, yb); ctx.lineTo(hx - rc * 0.9, yb);
        ctx.quadraticCurveTo(hx - rc * 0.62, mY - mw0 * 0.2, mX - mw0 * 1.5, mY + mw0 * 0.35);       // la mejilla queda libre
        ctx.quadraticCurveTo(mX, mY + mw0 * 1.1, mX + mw0 * 1.5, mY + mw0 * 0.35);
        ctx.quadraticCurveTo(hx + rc * 0.62, mY - mw0 * 0.2, hx + rc * 0.9, yb);
        ctx.lineTo(hx + rc * 1.2, yb); ctx.lineTo(hx + rc * 1.2, chinY + HH * 0.2); ctx.lineTo(hx - rc * 1.2, chinY + HH * 0.2); ctx.closePath();
      };
      cel(ctx, L, barbaPath, bc, ld, HW * 0.05, lw, 0, false);
      ctx.strokeStyle = alpha(litC(L, mix(bc, "#ffffff", 0.25)), 0.5); ctx.lineWidth = lw * 0.9;          // textura de pelo
      for (let i = -4; i <= 4; i++) { const x0 = mX + i * mw0 * 0.5; ctx.beginPath(); ctx.moveTo(x0, mY + mw0 * 0.9 + Math.abs(i) * mw0 * 0.1); ctx.lineTo(x0 + i * mw0 * 0.06, chinY - HH * 0.02); ctx.stroke(); }
      ctx.restore();
      cel(ctx, L, () => { ctx.ellipse(hx + fx * 0.9, chinY - HH * 0.005, jawW * 0.7, HH * 0.05, 0, 0, Math.PI); }, bc, ld, HW * 0.03, lw);   // apenas sobresale bajo el mentón
    }
    if (RG.barba === "candado") cel(ctx, L, () => { ctx.ellipse(mX, mY + (chinY - mY) * 0.6, mw0 * 0.85, (chinY - mY) * 0.42, 0, 0, TAU); }, bc, ld, HW * 0.02, lw);
    cel(ctx, L, bigote, bc, ld, HW * 0.02, lw);
  }
  // boca
  const open = clamp((p.boca ?? 0) + (gesto === "sorpresa" ? 0.5 : 0) + (gesto === "llora" ? 0.15 : 0));
  const mw = HW * (nino ? 0.09 : 0.08) * RG.boca;
  if (RG.lunar) { ctx.fillStyle = "#4a2a22"; ctx.beginPath(); ctx.arc(mX + RG.lunar[0] * mw * 1.6, mY - (mY - nY) * RG.lunar[1], HW * 0.014, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = L.line; ctx.lineWidth = lw * 1.4; ctx.lineCap = "round";
  if (open > 0.12) {
    const oh = mw * (0.25 + 0.9 * open);
    ctx.fillStyle = "#7a2e34"; ctx.beginPath();
    ctx.moveTo(mX - mw, mY); ctx.quadraticCurveTo(mX, mY - oh * (sad ? 0.1 : 0.35), mX + mw, mY); ctx.quadraticCurveTo(mX, mY + oh * 1.3, mX - mw, mY); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#c8636a"; ctx.beginPath(); ctx.ellipse(mX, mY + oh * 0.75, mw * 0.5, oh * 0.28, 0, 0, TAU); ctx.fill(); // lengua
  } else {
    ctx.beginPath();
    if (gesto === "sonrisa" || gesto === "tierno") { ctx.moveTo(mX - mw, mY - mw * 0.15); ctx.quadraticCurveTo(mX, mY + mw * 0.55, mX + mw, mY - mw * 0.15); }
    else if (sad) { ctx.moveTo(mX - mw * 0.9, mY + mw * 0.2); ctx.quadraticCurveTo(mX, mY - mw * 0.25, mX + mw * 0.9, mY + mw * 0.2); }
    else { ctx.moveTo(mX - mw * 0.8, mY); ctx.quadraticCurveTo(mX, mY + mw * 0.15, mX + mw * 0.8, mY); }
    ctx.stroke();
  }

  // ---------------------------------------------------------------- cabello de adelante
  // cabello corto: piezas separadas (cada una con su contorno: así se ven los mechones)
  const cortoPiezas = (): (() => void)[] => {
    const out: (() => void)[] = [];
    const cc = cy - rc * 0.06, R2 = rc * 1.13;
    for (const s2 of [-1, 1]) { // mechones laterales que bajan hacia la mejilla y uno que sale hacia arriba
      const b0 = hx + s2 * rc * 1.1, w2 = sway(HH * 0.02, s2 + 3);
      out.push(() => { ctx.moveTo(b0, cc - rc * 0.45); ctx.quadraticCurveTo(b0 + s2 * rc * 0.2, cc + rc * 0.1, hx + s2 * rc * 1.18 + w2, cc + rc * 0.42); ctx.quadraticCurveTo(b0 - s2 * rc * 0.05, cc + rc * 0.05, hx + s2 * rc * 0.82, cc - rc * 0.15); ctx.closePath(); });
      out.push(() => { ctx.moveTo(hx + s2 * rc * 1.0, cc - rc * 0.15); ctx.quadraticCurveTo(hx + s2 * rc * 1.05, cc + rc * 0.35, hx + s2 * rc * 0.97 + w2, cc + rc * 0.68); ctx.quadraticCurveTo(hx + s2 * rc * 0.85, cc + rc * 0.3, hx + s2 * rc * 0.74, cc + rc * 0.02); ctx.closePath(); });
      out.push(() => { ctx.moveTo(hx + s2 * rc * 0.75, cc - rc * 0.95); ctx.quadraticCurveTo(hx + s2 * rc * 1.2, cc - rc * 0.85, hx + s2 * rc * 1.3 + w2, cc - rc * 0.42); ctx.quadraticCurveTo(hx + s2 * rc * 1.05, cc - rc * 0.55, hx + s2 * rc * 0.88, cc - rc * 0.45); ctx.closePath(); });
    }
    out.push(() => { ctx.moveTo(hx - rc * 0.4, cc - R2 * 0.9); ctx.quadraticCurveTo(hx - rc * 0.18, cc - R2 * 1.25, hx + rc * 0.05 + sway(HH * 0.02, 6), cc - R2 * 1.32); ctx.quadraticCurveTo(hx, cc - R2 * 1.05, hx + rc * 0.15, cc - R2 * 0.92); ctx.closePath(); });
    out.push(() => { ctx.moveTo(hx + rc * 0.05, cc - R2 * 0.95); ctx.quadraticCurveTo(hx + rc * 0.32, cc - R2 * 1.2, hx + rc * 0.58 + sway(HH * 0.02, 7), cc - R2 * 1.16); ctx.quadraticCurveTo(hx + rc * 0.36, cc - R2 * 1.0, hx + rc * 0.5, cc - R2 * 0.85); ctx.closePath(); });
    out.push(() => { // casquete hasta la línea del pelo
      ctx.moveTo(hx - R2, cc + rc * 0.15);
      ctx.arc(hx, cc, R2, Math.PI * 0.95, Math.PI * 2.05);
      ctx.lineTo(hx + R2 * 0.92, cc + rc * 0.2);
      ctx.quadraticCurveTo(hx, cc - rc * 0.45, hx - R2 * 0.92, cc + rc * 0.2);
      ctx.closePath();
    });
    const n = 5;
    for (let i = 0; i < n; i++) { // flequillo: mechones anchos que caen sobre la frente, inclinados
      const u = i / (n - 1);
      const x0 = hx - rc * 0.85 + u * rc * 1.7 + fx * 0.4;
      const tipY = eY - eh * (0.85 + (i === 2 ? -0.3 : i % 2 ? 0.1 : 0.3));
      const lean = (u - 0.4) * rc * 0.45 + sway(HH * 0.02, i);
      const wdt = rc * 0.3;
      out.push(() => {
        ctx.moveTo(x0 - wdt, cc - rc * 0.62);
        ctx.bezierCurveTo(x0 - wdt * 0.8, (cc + tipY) / 2, x0 + lean * 0.5 - wdt * 0.2, tipY - rc * 0.15, x0 + lean, tipY);
        ctx.bezierCurveTo(x0 + lean * 0.4 + wdt * 0.3, tipY - rc * 0.2, x0 + wdt * 0.9, (cc + tipY) / 2 - rc * 0.05, x0 + wdt, cc - rc * 0.66);
        ctx.closePath();
      });
    }
    return out;
  };
  const est = pj.pelo.estilo;
  const fr = () => {
    const L0 = hx - rc * 1.08, R0 = hx + rc * 1.08, crown = top - HH * 0.04;
    // raya al medio, cabello recogido detrás de las orejas
    ctx.moveTo(L0, cy + rc * 0.6);
    ctx.bezierCurveTo(L0 - rc * 0.04, cy - rc * 0.95, hx - rc * 0.3, crown, hx + fx * 0.4, crown + HH * 0.01);
    ctx.bezierCurveTo(hx + rc * 0.3, crown, R0 + rc * 0.04, cy - rc * 0.95, R0, cy + rc * 0.6);
    ctx.quadraticCurveTo(R0 - rc * 0.1, cy, hx + fx * 0.4 + rc * 0.1, cy - rc * 0.62);
    ctx.lineTo(hx + fx * 0.4, cy - rc * 0.72);
    ctx.lineTo(hx + fx * 0.4 - rc * 0.1, cy - rc * 0.62);
    ctx.quadraticCurveTo(L0 + rc * 0.1, cy, L0, cy + rc * 0.6);
    ctx.closePath();
  };
  const piezas = est === "corto" ? cortoPiezas() : [fr];
  for (const pz of piezas) celV(ctx, L, pz, pelo, ld, HW * 0.035, lw, rim, [hx, hy - HH * 0.2, HW * 0.62, HH * 0.5], 0.7);
  // brillo del cabello (anillo) y mechas
  ctx.save(); ctx.beginPath(); piezas[est === "corto" ? 6 : 0](); ctx.clip();
  ctx.fillStyle = alpha(litC(L, peloHi), 0.55); // brillo: unas pocas manchas en forma de hoja sobre el anillo
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (1.2 + i * 0.14), x = hx + ld * HW * 0.05 + Math.cos(a) * rc * 0.8, y = cy - rc * 0.3 + Math.sin(a) * rc * 0.45;
    ctx.beginPath(); ctx.ellipse(x, y, rc * 0.11, rc * 0.035, a + Math.PI / 2, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = alpha(L.line, 0.45); ctx.lineWidth = lw * 0.8;
  for (let i = 0; i < 6; i++) { const x = hx - rc * 0.6 + i * rc * 0.24; ctx.beginPath(); ctx.moveTo(hx + fx * 0.3, top + HH * 0.03); ctx.quadraticCurveTo(x, cy - rc * 0.6, x + rc * 0.05, cy - rc * 0.1); ctx.stroke(); }
  ctx.restore();
  // trenza sobre el hombro
  if (est === "trenza" || pj.pelo.trenza) {
    const s = pj.pelo.lado ?? 1;
    const pts: P2[] = [];
    for (let i = 0; i < 9; i++) pts.push([hx + s * rc * (1.02 + i * 0.035) + fx * 0.3 + sway(HH * 0.05, i) * (i / 9), cy + rc * 0.82 + i * HH * 0.105]);   // nace detrás de la oreja, no sobre la cara
    for (let i = 0; i < pts.length - 1; i++) {
      const [x, y] = pts[i];
      cel(ctx, L, () => { ctx.ellipse(x, y + HH * 0.05, HW * (0.13 - i * 0.006), HH * 0.075, s * 0.25, 0, TAU); }, pelo, ld, HW * 0.03, lw);
    }
    const end = pts[pts.length - 1];
    ctx.fillStyle = litC(L, "#b8343a"); ctx.beginPath(); ctx.ellipse(end[0], end[1], HW * 0.07, HH * 0.03, 0, 0, TAU); ctx.fill(); // cinta
    ctx.strokeStyle = litC(L, pelo); ctx.lineWidth = HW * 0.06; ctx.beginPath(); ctx.moveTo(end[0], end[1]); ctx.lineTo(end[0] + sway(HH * 0.03, 12), end[1] + HH * 0.1); ctx.stroke();
  }
  const acc = pj.accesorios ?? {};
  if (acc.aretes) for (const sd of [-1, 1]) { // aretes colgantes
    const x = hx + sd * rc * (0.98 - Math.abs(giro) * 0.12) + fx * 0.3, y = cy + rc * 0.62;
    if (Math.sign(giro) === -sd && Math.abs(giro) > 0.5) continue;
    cel(ctx, L, () => { ctx.ellipse(x, y + HH * 0.05 + sway(HH * 0.005, sd), HW * 0.035, HH * 0.05, 0, 0, TAU); }, acc.aretes, ld, HW * 0.01, lw * 0.7);
  }
  if (acc.sombrero) { // sombrero de paño: ala ancha, copa con hendidura y cinta
    const sc = acc.sombrero, bY = cy - rc * 0.5, tilt = giro * 0.06 + (p.inclina ?? 0) * 0.2;
    const ala = () => { ctx.ellipse(hx + fx * 0.3, bY, rc * 1.62, rc * 0.3, tilt, 0, TAU); };
    const copa = () => {
      const w0 = rc * 1.08, w1 = rc * 0.9, h = rc * 0.95, x = hx + fx * 0.25;
      ctx.moveTo(x - w0, bY); ctx.bezierCurveTo(x - w0, bY - h * 0.5, x - w1, bY - h * 0.9, x - w1 * 0.55, bY - h);
      ctx.quadraticCurveTo(x, bY - h * 0.82, x + w1 * 0.55, bY - h);                          // hendidura de la copa
      ctx.bezierCurveTo(x + w1, bY - h * 0.9, x + w0, bY - h * 0.5, x + w0, bY);
      ctx.quadraticCurveTo(x, bY + rc * 0.12, x - w0, bY); ctx.closePath();
    };
    ctx.save(); ctx.beginPath(); face(); ctx.clip();                                       // el ala da sombra en la cara
    sombraSuave(ctx, hx + fx, bY + rc * 0.25, rc * 1.3, rc * 0.45, 0.45); ctx.restore();
    celV(ctx, L, ala, sc, ld, rc * 0.06, lw, rim, [hx, bY, rc * 1.62, rc * 0.3], 0.8);
    celV(ctx, L, copa, sc, ld, rc * 0.14, lw, rim, [hx + fx * 0.25, bY - rc * 0.5, rc * 1.08, rc * 0.55], 1);
    ctx.save(); ctx.beginPath(); copa(); ctx.clip();                                       // cinta
    ctx.fillStyle = litC(L, acc.sombreroCinta ?? mix(sc, "#000000", 0.45));
    ctx.beginPath(); ctx.moveTo(hx - rc * 1.3, bY - rc * 0.05); ctx.quadraticCurveTo(hx, bY + rc * 0.08, hx + rc * 1.3, bY - rc * 0.05);
    ctx.lineTo(hx + rc * 1.3, bY - rc * 0.26); ctx.quadraticCurveTo(hx, bY - rc * 0.14, hx - rc * 1.3, bY - rc * 0.26); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
