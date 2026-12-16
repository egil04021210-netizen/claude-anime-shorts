// Composición genérica: cualquier cuento descrito en stories/<nombre>/escenas.json, sin código propio.
// Props: plan (escenas.json), timing (timing.json del cuento), style, subs. hacer_video.py las arma en out/<nombre>/props.json.
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, delayRender, continueRender } from "remotion";
import { renderFrame } from "./render";
import { Plan, Timing, revisar } from "./plan";
import type { StyleName } from "../cuento/style";
import { Subtitles } from "./Subtitles";
import demoPlan from "../../../stories/flauta/escenas.json";
import demoTiming from "./demo_timing.json";

export type GenericoProps = { plan: Plan; timing: Timing; style?: StyleName; subs?: boolean };
export const DEMO: GenericoProps = { plan: demoPlan as unknown as Plan, timing: demoTiming as Timing, style: "anime", subs: false };

export const Generico: React.FC<GenericoProps> = ({ plan, timing, style, subs = false }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const st: StyleName = style ?? plan.estilo ?? "anime";
  useLayoutEffect(() => {
    if (!ref.current) return;
    const errs = revisar(plan, timing);
    if (errs.length) throw new Error("El cuento no cuadra: " + errs.join("; "));
    const h = delayRender(`frame ${frame}`);
    ref.current.getContext("2d", { willReadFrequently: true });
    renderFrame(ref.current, frame, st, plan, timing);
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => continueRender(h)); });
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); continueRender(h); };
  }, [frame, width, height, st, plan, timing]);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <canvas ref={ref} width={width} height={height} style={{ width: "100%", height: "100%" }} />
      {subs ? <Subtitles style={st} words={timing.words} shots={timing.shots} /> : null}
    </AbsoluteFill>
  );
};
