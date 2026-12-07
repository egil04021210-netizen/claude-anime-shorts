// Optional subtitles, retro-anime TV style: two lines max, cream text with a soft dark edge, lower third.
// Off by default (render with --props='{"subs":true}' to burn them in).
import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import timing from "./timing.json";

export const Subtitles: React.FC = () => {
  const f = useCurrentFrame();
  const { height } = useVideoConfig();
  const k = height / 1920;
  const shot = timing.shots.find((s) => f >= s.a && f < s.b);
  if (!shot) return null;
  // show the sentence from its first word until 6 frames after its last word
  if (f < shot.s * timing.fps - 2 || f > shot.e * timing.fps + 6) return null;
  return (
    <div style={{ position: "absolute", left: 90 * k, right: 90 * k, top: 1420 * k, textAlign: "center",
      fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 54 * k, lineHeight: 1.25, color: "#fff7e6",
      textShadow: `0 0 ${6 * k}px rgba(20,10,30,.9), 0 ${3 * k}px ${4 * k}px rgba(20,10,30,.8)` }}>
      {shot.text}
    </div>
  );
};
