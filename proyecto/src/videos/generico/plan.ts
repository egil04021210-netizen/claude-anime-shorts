// El "plan" de un cuento genérico: todo lo que antes era código propio de cada cuento, ahora son datos.
// Vive en stories/<nombre>/escenas.json (un plano por línea del guion, en el mismo orden) y llega al video como props.
import type { Spec, Gesto, Pose } from "../../personajes";
import type { StyleName } from "../cuento/style";

export type Hora = "dia" | "manana" | "alba" | "tarde" | "atardecer" | "ocaso" | "noche";
export type Lugar = "casa" | "campo" | "camino" | "pueblo" | "cerro" | "iglesia" | "cementerio";
export type Encuadre = "general" | "medio" | "cerca";
export type Camara = "quieta" | "acerca" | "aleja" | "izquierda" | "derecha" | "sube" | "baja";
export type Accion =
  | "da" | "recibe" | "abraza" | "abraza_rodillas" | "toca_flauta" | "mano_oreja" | "brazos_arriba" | "saluda"
  | "senala" | "reza" | "cara_en_manos" | "manos_regazo";
export type Objeto = "flauta" | "farol" | "baston" | "corona";
export type Efecto = "hojas" | "petalos" | "luciernagas" | "notas" | "estrellas";

export type EnPlano = {
  quien: string;                 // clave del reparto
  x?: number;                    // -1 (izquierda) .. 1 (derecha) dentro del lugar
  pose?: Pose["base"];           // pie | camina | sentado | talones | rodillas
  hacia?: 1 | -1;                // al caminar: hacia la derecha (1) o la izquierda (-1)
  mira?: "izq" | "der" | "frente" | "arriba" | "abajo";
  gesto?: Gesto;
  accion?: Accion;
  objeto?: Objeto;
  habla?: boolean;               // mueve la boca mientras suena la línea
};

export type Plano = {
  lugar: Lugar; hora: Hora;
  encuadre?: Encuadre; camara?: Camara;
  niebla?: number;               // 0..1
  personajes?: EnPlano[];
  efectos?: Efecto[];
  final?: boolean;               // funde a negro al terminar
};

export type Plan = { titulo?: string; estilo?: StyleName; reparto: Record<string, Spec>; planos: Plano[] };

export type Timing = {
  fps: number; total: number;
  shots: { a: number; b: number; text?: string }[];
  words: { w: string; f: number; fe: number }[];
};

/** errores claros en español cuando escenas.json no cuadra con el guion */
export function revisar(plan: Plan, timing: Timing): string[] {
  const e: string[] = [];
  if (!plan?.planos?.length) e.push("escenas.json no tiene 'planos'");
  if (plan?.planos && timing?.shots && plan.planos.length !== timing.shots.length)
    e.push(`escenas.json tiene ${plan.planos.length} planos pero el guion tiene ${timing.shots.length} líneas`);
  plan?.planos?.forEach((p, i) => p.personajes?.forEach((c) => { if (!plan.reparto[c.quien]) e.push(`plano ${i + 1}: '${c.quien}' no está en el reparto`); }));
  return e;
}
