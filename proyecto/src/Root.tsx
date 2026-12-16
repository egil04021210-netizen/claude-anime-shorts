import React from "react";
import { Composition } from "remotion";
import { Cuento, CUENTO_FRAMES, CUENTO_FPS } from "./videos/cuento/Cuento";
import { STYLE } from "./videos/cuento/story";
import { Huerfanito, HUERFANITO_FRAMES, HUERFANITO_FPS } from "./videos/huerfanito/Huerfanito";
import { STYLE as STYLE_H } from "./videos/huerfanito/story";
import { Generico, DEMO, GenericoProps } from "./videos/generico/Generico";

// Each story = one folder in src/videos/<name>/ + its compositions here.
// HD for previews and stills, 2K (1440x2560) for the final export.
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Cuento" component={Cuento} durationInFrames={CUENTO_FRAMES} fps={CUENTO_FPS} width={1080} height={1920} defaultProps={{ subs: false, style: STYLE }} />
    <Composition id="Cuento2K" component={Cuento} durationInFrames={CUENTO_FRAMES} fps={CUENTO_FPS} width={1440} height={2560} defaultProps={{ subs: false, style: STYLE }} />
    <Composition id="Huerfanito" component={Huerfanito} durationInFrames={HUERFANITO_FRAMES} fps={HUERFANITO_FPS} width={1080} height={1920} defaultProps={{ subs: false, style: STYLE_H }} />
    <Composition id="Huerfanito2K" component={Huerfanito} durationInFrames={HUERFANITO_FRAMES} fps={HUERFANITO_FPS} width={1440} height={2560} defaultProps={{ subs: false, style: STYLE_H }} />
    {/* cualquier cuento con stories/<nombre>/escenas.json: el plan y los tiempos llegan como props (hacer_video.py) */}
    <Composition id="Generico" component={Generico} fps={30} width={1080} height={1920} durationInFrames={DEMO.timing.total} defaultProps={DEMO}
      calculateMetadata={({ props }) => ({ durationInFrames: (props as GenericoProps).timing.total, fps: (props as GenericoProps).timing.fps || 30 })} />
    <Composition id="Generico2K" component={Generico} fps={30} width={1440} height={2560} durationInFrames={DEMO.timing.total} defaultProps={DEMO}
      calculateMetadata={({ props }) => ({ durationInFrames: (props as GenericoProps).timing.total, fps: (props as GenericoProps).timing.fps || 30 })} />
  </>
);
