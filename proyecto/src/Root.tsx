import React from "react";
import { Composition } from "remotion";
import { Cuento, CUENTO_FRAMES, CUENTO_FPS } from "./videos/cuento/Cuento";
import { STYLE } from "./videos/cuento/story";

// Each story = one folder in src/videos/<name>/ + its compositions here.
// HD for previews and stills, 2K (1440x2560) for the final export.
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Cuento" component={Cuento} durationInFrames={CUENTO_FRAMES} fps={CUENTO_FPS} width={1080} height={1920} defaultProps={{ subs: false, style: STYLE }} />
    <Composition id="Cuento2K" component={Cuento} durationInFrames={CUENTO_FRAMES} fps={CUENTO_FPS} width={1440} height={2560} defaultProps={{ subs: false, style: STYLE }} />
  </>
);
