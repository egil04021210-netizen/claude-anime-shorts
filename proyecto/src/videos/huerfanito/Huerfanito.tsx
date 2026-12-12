import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, delayRender, continueRender } from "remotion";
import { renderFrame } from "./render";
import { TOTAL, FPS, STYLE } from "./story";
import { StyleName } from "../cuento/style";
import { Subtitles } from "./Subtitles";

export const HUERFANITO_FRAMES = TOTAL;
export const HUERFANITO_FPS = FPS;

/** props: subs = burn subtitles (off by default) */
export const Huerfanito: React.FC<{ subs?: boolean; style?: StyleName }> = ({ subs = false, style = STYLE }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    // wait two paints after drawing before Remotion screenshots the page: with several render tabs on a busy CPU
    // the compositor can otherwise capture half-rastered canvas tiles (repeated blocks of the image)
    const h = delayRender(`frame ${frame}`);
    ref.current.getContext("2d", { willReadFrequently: true }); // CPU-backed (see brush.ts)
    renderFrame(ref.current, frame, style);
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => continueRender(h)); });
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); continueRender(h); };
  }, [frame, width, height, style]);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <canvas ref={ref} width={width} height={height} style={{ width: "100%", height: "100%" }} />
      {subs ? <Subtitles style={style} /> : null}
    </AbsoluteFill>
  );
};
