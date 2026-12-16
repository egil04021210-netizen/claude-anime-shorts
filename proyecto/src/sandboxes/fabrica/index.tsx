import React, { useLayoutEffect, useRef } from "react";
import { registerRoot, Composition, useCurrentFrame } from "remotion";
import { personaje, dibujar, Pose } from "../../personajes";
import { getLook } from "../../videos/cuento/style";

const NINO = personaje({ edad: 3, sexo: "h", pelo: { estilo: "corto" }, ropa: { camisa: "#f7f1e3", poncho: "#b8343a", ponchoFranja: "#e8b64a", pantalon: "#4b3b3a", calzado: "descalzo" } });
const JOVEN = personaje({ edad: 15, sexo: "h", pelo: { estilo: "corto" }, ropa: { camisa: "#f7f1e3", poncho: "#b8343a", ponchoFranja: "#e8b64a", pantalon: "#45383a", calzado: "alpargatas" } });
const MADRE = personaje({ edad: 25, sexo: "m", pelo: { estilo: "trenza", lado: 1 }, ropa: { camisa: "#fbf4e6", chalina: "#3f6aa8", chalinaFranja: "#c9d6ee", anaco: "#2e2638", anacoFranja: "#c0504a", calzado: "alpargatas" } });

// reparto de la guía de estilo (referencias/guia_cuerpos.jpg): una persona de cada edad, todas con la misma fábrica
const PANO = "#4a3f3a";
const GUIA = [
  personaje({ edad: 3, sexo: "h", pelo: { estilo: "corto" }, ropa: { camisa: "#f4ecdc", poncho: "#a8323a", pantalon: "#3a3436", calzado: "alpargatas", calzadoColor: "#9a7a58" }, accesorios: { sombrero: "#8a7460" } }),
  personaje({ edad: 8, sexo: "m", pelo: { estilo: "trenza", lado: -1 }, ropa: { camisa: "#f6f0e4", chalina: "#c9b8a0", anaco: "#2c4a7a", faja: "#c98a7a", calzado: "alpargatas", calzadoColor: "#5a4636" }, accesorios: { sombrero: PANO, collar: "#c0504a" } }),
  personaje({ edad: 15, sexo: "h", pelo: { estilo: "corto", trenza: true, lado: 1 }, ropa: { camisa: "#f6f2ea", poncho: "#2f4a78", pantalon: "#26262e", calzado: "alpargatas", calzadoColor: "#efe9dc" }, accesorios: { sombrero: PANO } }),
  personaje({ edad: 25, sexo: "m", pelo: { estilo: "trenza", lado: 1 }, ropa: { camisa: "#fbf6ec", chalina: "#2b3566", anaco: "#1f2747", faja: "#c99a8a", calzado: "alpargatas", calzadoColor: "#efe9dc" }, accesorios: { sombrero: PANO, collar: "#e0b04a", aretes: "#e0b04a" } }),
  personaje({ edad: 35, sexo: "h", pelo: { estilo: "corto", trenza: true, lado: 1 }, ropa: { camisa: "#f6f2ea", poncho: "#27315a", ponchoBorde: "#8a2a3a", pantalon: "#26262e", calzado: "alpargatas", calzadoColor: "#efe9dc" }, accesorios: { sombrero: "#2e2a2a" } }),
  personaje({ edad: 70, sexo: "h", pelo: { estilo: "corto", trenza: true, lado: 1, color: "#d8d6d2" }, ropa: { camisa: "#ece4d4", poncho: "#8a6a4a", ponchoRayas: "#5a4030", pantalon: "#4a4038", calzado: "alpargatas", calzadoColor: "#6a5040" }, accesorios: { sombrero: "#5a5048" } }),
];

// variedad: personajes de la misma ropa base pero con rasgos distintos (cara, ojos, cejas, nariz, barba, contextura)
const CAM = { camisa: "#f4ecdc", pantalon: "#3a3436", calzado: "alpargatas" as const };
const VARIOS = [
  personaje({ edad: 9, sexo: "h", pelo: { estilo: "corto" }, ropa: { ...CAM, poncho: "#b8343a" } }),
  personaje({ edad: 9, sexo: "h", pelo: { estilo: "corto", color: "#5a3a22" }, cara: "redonda", ojosForma: "grandes", pecas: true, nariz: "punto", contextura: "robusto", estatura: 0.94, ropa: { ...CAM, poncho: "#3a6a4a" } }),
  personaje({ edad: 10, sexo: "m", pelo: { estilo: "trenza", lado: -1 }, cara: "alargada", ojosForma: "rasgados", cejas: "finas", contextura: "delgado", estatura: 1.06, ropa: { camisa: "#fbf6ec", chalina: "#c07a3a", anaco: "#2c3a6a", calzado: "alpargatas" } }),
  personaje({ edad: 16, sexo: "h", pelo: { estilo: "corto" }, cara: "cuadrada", ojosForma: "pequenos", cejas: "gruesas", nariz: "grande", contextura: "robusto", ropa: { ...CAM, poncho: "#6a4a8a" } }),
  personaje({ edad: 24, sexo: "m", pelo: { estilo: "largo", color: "#3a2418" }, ojosForma: "caidos", lunar: true, boca: "ancha", ropa: { camisa: "#fbf6ec", chalina: "#2b6a8a", anaco: "#1f1d2a", calzado: "alpargatas" } }),
  personaje({ edad: 35, sexo: "h", pelo: { estilo: "corto" }, barba: "bigote", cara: "cuadrada", cejas: "gruesas", contextura: "robusto", estatura: 1.06, ropa: { ...CAM, poncho: "#27315a", ponchoBorde: "#8a2a3a" } }),
  personaje({ edad: 40, sexo: "h", pelo: { estilo: "corto", color: "#4a3a30" }, barba: "completa", cara: "alargada", ojosForma: "rasgados", nariz: "grande", contextura: "delgado", estatura: 1.1, ropa: { ...CAM, poncho: "#8a6a4a" } }),
  personaje({ edad: 45, sexo: "m", pelo: { estilo: "mono" }, cara: "redonda", ojosForma: "pequenos", contextura: "robusto", estatura: 0.92, ropa: { camisa: "#fbf6ec", chalina: "#a03a4a", anaco: "#2a2a2a", calzado: "alpargatas" } }),
  personaje({ edad: 68, sexo: "h", pelo: { estilo: "corto", color: "#d8d6d2" }, barba: "candado", cara: "alargada", ojosForma: "caidos", cejas: "gruesas", contextura: "delgado", ropa: { ...CAM, poncho: "#5a4030", ponchoRayas: "#3a2a20" } }),
  personaje({ edad: 72, sexo: "m", pelo: { estilo: "trenza", lado: 1, color: "#d8d6d2" }, cara: "redonda", ojosForma: "pequenos", lunar: true, contextura: "robusto", estatura: 0.92, ropa: { camisa: "#fbf6ec", chalina: "#4a6a3a", anaco: "#1f1d2a", calzado: "alpargatas" } }),
];
const ALTO = (e: number) => (e <= 10 ? 0.74 : e <= 16 ? 0.94 : 1);

const F: React.FC = () => {
  const f = useCurrentFrame();
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current!.getContext("2d")!;
    const L = getLook("day");
    c.fillStyle = "#d8e6dc"; c.fillRect(0, 0, 1920, 1080);
    const put = (pj: any, x: number, y: number, s: number, p: Pose, ld = 1) => { c.save(); c.translate(x, y); c.scale(s, s); dibujar(c, L, pj, { t: 1, ...p }, ld, s); c.restore(); };
    if (f === 3 || f === 4) {
      c.fillStyle = "#f4f1ea"; c.fillRect(0, 0, 1920, 1080);
      VARIOS.forEach((pj, i) => {
        const a = ALTO(pj.edad) * (pj.sexo === "m" && pj.edad > 12 ? 0.94 : 1) * pj.R.estatura;
        if (f === 3) put(pj, 110 + i * 190, 1030, 0.92 * a, { gesto: i % 3 === 0 ? "sonrisa" : "neutral", giro: 0 });
        else { const col = i % 5, row = Math.floor(i / 5); c.save(); c.beginPath(); c.rect(col * 384, row * 540, 384, 540); c.clip();
          put(pj, 192 + col * 384, row * 540 + 540 + 1000 * 2.2 - 470, 2.2, { gesto: ["neutral", "sonrisa", "triste", "sorpresa", "tierno"][i % 5] as any, giro: (i % 3 - 1) * 0.25 }); c.restore(); }
      });
      return;
    }
    if (f === 2) {
      c.fillStyle = "#ffffff"; c.fillRect(0, 0, 1920, 1080);
      const alto = [0.5, 0.68, 0.86, 0.88, 0.96, 0.9];
      GUIA.forEach((pj, i) => put(pj, 170 + i * 315, 1020, alto[i], { gesto: i === 0 ? "sonrisa" : "neutral", giro: 0 }));
      return;
    }
    if (f === 1) {
      put(NINO, 240, 1500, 1.5, { gesto: "neutral" });
      put(JOVEN, 720, 2000, 1.6, { gesto: "neutral", giro: 0.3 });
      put(MADRE, 1200, 2050, 1.6, { gesto: "tierno", giro: -0.3 });
      put(JOVEN, 1680, 2000, 1.6, { gesto: "llora", arriba: 0.6, mirada: [0, -1] });
      return;
    }
    put(NINO, 150, 1000, 0.5, { gesto: "triste", mirada: [0.3, -0.6], arriba: 0.4 });
    put(MADRE, 420, 1000, 0.85, { gesto: "tierno", base: "talones", giro: 0.5, manoD: [260, -720], abiertaD: true, manoI: [60, -300] });
    put(JOVEN, 700, 1000, 0.85, { gesto: "triste", base: "camina", fase: 0.25, giro: 0.5, arriba: -0.4 });
    put(JOVEN, 980, 1000, 0.85, { gesto: "perdido", corona: 1, manoI: [-60, -480], manoD: [60, -480] });
    put(JOVEN, 1260, 1000, 0.85, { gesto: "llora", base: "rodillas", arriba: 0.8, mirada: [0, -1], manoI: [-260, -900], manoD: [200, -950], abiertaI: true, abiertaD: true }, -1);
    put(JOVEN, 1530, 1000, 0.85, { gesto: "cerrados", base: "talones", giro: 0.45, arriba: -0.6, canas: 1, palidez: 1, inclina: 0.15 });
    put(JOVEN, 1780, 1000, 0.75, { gesto: "triste", base: "sentado", arriba: 0.6, mirada: [0, -1], manoI: [40, -260], manoD: [-40, -260] });
  }, [f]);
  return <canvas ref={ref} width={1920} height={1080} />;
};
registerRoot(() => <Composition id="Fabrica" component={F} durationInFrames={5} fps={30} width={1920} height={1080} />);
