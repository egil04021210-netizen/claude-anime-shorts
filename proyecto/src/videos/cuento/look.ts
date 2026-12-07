// LOOK: the colour script of the retro-anime style. One palette per light. Every painter and the cel shader read only
// from here, so changing a light here re-colours sky, clouds, hills, trees, houses and characters together.
// Values follow references/STYLE_BIBLE.md (hand-painted 80s-90s TV/film anime backgrounds: gouache skies, cumulus
// with lilac shadows, deep sap greens, warm cream highlights, never neon, never pure black).

export type LightName = "day" | "tarde" | "golden" | "night";

export type Look = {
  skyTop: string; skyMid: string; skyHorizon: string;
  cloudLit: string; cloudMid: string; cloudShade: string; cloudRim: string;
  far: string; farShade: string; haze: string;            // distant mountains + air
  hillLit: string; hillMid: string; hillShade: string;   // grass
  leafLit: string; leafMid: string; leafShade: string; leafDeep: string;
  trunk: string; trunkShade: string;
  ground: string; groundShade: string;                    // dirt path
  wall: string; wallShade: string; roof: string; roofShade: string; wood: string;
  window: string;                                          // window glass / light
  water: string;
  /** cel shading for characters: multiply colours on the shadow side, and the key-light tint on the lit side */
  celShadow: string; celLight: string; rim: string;
  line: string;                                            // character line colour (never pure black)
  sun: { x: number; y: number; color: string; glow: number }; // sun position in screen fractions (can be off screen)
  grade: { lift: string; gain: string; sat: number; vignette: number; halation: number };
};

export const LOOKS: Record<LightName, Look> = {
  day: {
    skyTop: "#2f6fc4", skyMid: "#5a9be0", skyHorizon: "#cfe6f2",
    cloudLit: "#fffbf1", cloudMid: "#e9eef6", cloudShade: "#a7b4d3", cloudRim: "#ffffff",
    far: "#86a6cf", farShade: "#6e8dbb", haze: "#d6e8f3",
    hillLit: "#9ccb5a", hillMid: "#6fae4b", hillShade: "#3f7d47",
    leafLit: "#8fc356", leafMid: "#4f9443", leafShade: "#2e6a3f", leafDeep: "#1d4733",
    trunk: "#7a5a43", trunkShade: "#4a3a3c",
    ground: "#e1c99b", groundShade: "#b69a7a",
    wall: "#f4ecd8", wallShade: "#bdb6c8", roof: "#c4553f", roofShade: "#7d3a40", wood: "#8a6448",
    window: "#4e6f96",
    water: "#6fa8d8",
    celShadow: "#b5a9d6", celLight: "#fff6e6", rim: "#ffffff",
    line: "#3a2723",
    sun: { x: 0.85, y: -0.25, color: "#fff4d6", glow: 0.25 },
    grade: { lift: "#14203a", gain: "#fffaf0", sat: 1.04, vignette: 0.22, halation: 0.18 },
  },
  tarde: { // late afternoon: warmer, longer shadows, slightly hazier
    skyTop: "#3d6db8", skyMid: "#7ea9dc", skyHorizon: "#f3dcc0",
    cloudLit: "#fff1dc", cloudMid: "#f0dccd", cloudShade: "#a59ac0", cloudRim: "#fff8ea",
    far: "#9aa3c9", farShade: "#7d86b4", haze: "#f0dfd0",
    hillLit: "#b3c95a", hillMid: "#7ea64a", hillShade: "#4a6e4c",
    leafLit: "#a8c255", leafMid: "#5d8d44", leafShade: "#355f45", leafDeep: "#223f38",
    trunk: "#7f5a42", trunkShade: "#4b3842",
    ground: "#e6c696", groundShade: "#b0907c",
    wall: "#f6e6cc", wallShade: "#b5a8c2", roof: "#c75a40", roofShade: "#7b3a48", wood: "#8b6246",
    window: "#5a6c94",
    water: "#7aa2d0",
    celShadow: "#b39cc8", celLight: "#fff0d8", rim: "#fff3d6",
    line: "#3b2622",
    sun: { x: 0.92, y: 0.08, color: "#ffe6b8", glow: 0.35 },
    grade: { lift: "#1c1c38", gain: "#fff3e0", sat: 1.05, vignette: 0.25, halation: 0.25 },
  },
  golden: { // sunset: peach horizon, violet shadows, rim light on everything
    skyTop: "#4a4f98", skyMid: "#d98a7a", skyHorizon: "#ffd395",
    cloudLit: "#ffc98d", cloudMid: "#e79a86", cloudShade: "#7d6597", cloudRim: "#fff0c4",
    far: "#8e6f9e", farShade: "#6a5588", haze: "#f6c09a",
    hillLit: "#c9b45a", hillMid: "#8c8e50", hillShade: "#4e4e6a",
    leafLit: "#c2a84e", leafMid: "#6f7444", leafShade: "#424760", leafDeep: "#2b2c45",
    trunk: "#7c5048", trunkShade: "#3f2f48",
    ground: "#e7b486", groundShade: "#9a7488",
    wall: "#ffd9b0", wallShade: "#a283a8", roof: "#cc5a45", roofShade: "#6e3550", wood: "#8a5a48",
    window: "#6a5a8a",
    water: "#e2a08e",
    celShadow: "#9a7fb8", celLight: "#ffd9a8", rim: "#ffe2a0",
    line: "#3a2228",
    sun: { x: 0.5, y: 0.47, color: "#fff0c0", glow: 0.75 },
    grade: { lift: "#2a1638", gain: "#ffe9cf", sat: 1.08, vignette: 0.3, halation: 0.38 },
  },
  night: { // moonlit blue, warm windows, fireflies
    skyTop: "#0b1533", skyMid: "#1d3266", skyHorizon: "#3f5d8f",
    cloudLit: "#6f86b6", cloudMid: "#4a5f91", cloudShade: "#2a3866", cloudRim: "#a9bde0",
    far: "#2b3c68", farShade: "#1f2c55", haze: "#3a5385",
    hillLit: "#3d6a72", hillMid: "#2c5160", hillShade: "#1b3349",
    leafLit: "#3a6670", leafMid: "#264a5a", leafShade: "#183245", leafDeep: "#0f2034",
    trunk: "#3e3c55", trunkShade: "#24243e",
    ground: "#5a6283", groundShade: "#3b4268",
    wall: "#8d97b8", wallShade: "#55608a", roof: "#5e4a6e", roofShade: "#3a2f52", wood: "#4c4560",
    window: "#ffc46a",
    water: "#3a5c8c",
    celShadow: "#5d6597", celLight: "#c8d6f0", rim: "#bcd2ff",
    line: "#1f1a2e",
    sun: { x: 0.78, y: 0.12, color: "#f4f2dc", glow: 0.3 }, // the moon
    grade: { lift: "#0a1030", gain: "#e8eeff", sat: 0.96, vignette: 0.38, halation: 0.3 },
  },
};
