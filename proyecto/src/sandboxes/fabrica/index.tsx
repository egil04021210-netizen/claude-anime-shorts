import React, { useLayoutEffect, useRef } from "react";
import { registerRoot, Composition, useCurrentFrame } from "remotion";
import { personaje, dibujar, Pose } from "../../personajes";
import { getLook } from "../../videos/cuento/style";

const NINO = personaje({ edad: 3, sexo: "h", pelo: { estilo: "corto" }, ropa: { camisa: "#f7f1e3", poncho: "#b8343a", ponchoFranja: "#e8b64a", pantalon: "#4b3b3a", calzado: "descalzo" } });
const JOVEN = personaje({ edad: 15, sexo: "h", pelo: { estilo: "corto" }, ropa: { camisa: "#f7f1e3", poncho: "#b8343a", ponchoFranja: "#e8b64a", pantalon: "#45383a", calzado: "alpargatas" } });
const MADRE = personaje({ edad: 25, sexo: "m", pelo: { estilo: "trenza", lado: 1 }, ropa: { camisa: "#fbf4e6", chalina: "#3f6aa8", chalinaFranja: "#c9d6ee", anaco: "#2e2638", anacoFranja: "#c0504a", calzado: "alpargatas" } });

const F: React.FC = () => {
  const f = useCurrentFrame();
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current!.getContext("2d")!;
    const L = getLook("day");
    c.fillStyle = "#d8e6dc"; c.fillRect(0, 0, 1920, 1080);
    const put = (pj: any, x: number, y: number, s: number, p: Pose, ld = 1) => { c.save(); c.translate(x, y); c.scale(s, s); dibujar(c, L, pj, { t: 1, ...p }, ld, s); c.restore(); };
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
registerRoot(() => <Composition id="Fabrica" component={F} durationInFrames={2} fps={30} width={1920} height={1080} />);
