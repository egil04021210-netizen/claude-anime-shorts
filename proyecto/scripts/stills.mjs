// usage: node scripts/stills.mjs <outPrefix> <frame,frame,...> [scale] [compositionId]
// Bundles once, renders JPEG stills. ENTRY=src/sandboxes/<name>/index.tsx renders a sandbox copy instead.
// STYLE=<anime|vangogh> previews a style. PROPS=<file.json> passes full props (generic stories). CHROME=<path to chrome/chromium> uses your own browser (otherwise Remotion downloads its headless shell once).
// REMOTION_TMP=<folder on a big drive>: Remotion bundles copy public/ into the temp folder every time.
import fs from "node:fs";
import path from "node:path";
if (process.env.REMOTION_TMP) { fs.mkdirSync(process.env.REMOTION_TMP, { recursive: true }); process.env.TEMP = process.env.TMP = process.env.TMPDIR = process.env.REMOTION_TMP; }
const { bundle } = await import("@remotion/bundler");
const { renderStill, selectComposition } = await import("@remotion/renderer");
const [prefix, frames, scale = "0.5", id = "Cuento"] = process.argv.slice(2);
const browserExecutable = process.env.CHROME || null;
const chromiumOptions = { gl: process.env.GL || "angle" };
fs.mkdirSync(path.dirname(path.resolve(prefix)), { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve(process.env.ENTRY || "src/index.ts"), publicDir: path.resolve("public") });
// STYLE=vangogh|anime previews another style without touching story.ts; SUBS=1 shows the captions
// PROPS=<archivo.json>: props completas (cuentos genéricos: plan + timing, los arma hacer_video.py)
const fileProps = process.env.PROPS ? JSON.parse(fs.readFileSync(process.env.PROPS, "utf-8")) : {};
const inputProps = { ...fileProps, ...(process.env.STYLE ? { style: process.env.STYLE } : {}), ...(process.env.SUBS ? { subs: true } : {}) };
const composition = await selectComposition({ serveUrl, id, browserExecutable, chromiumOptions, inputProps });
const onBrowserLog = (l) => { if (l.type === "error" || l.type === "warning") console.log(`[${l.type}]`, l.text.slice(0, 300)); };
for (const f of frames.split(",").map(Number)) {
  const t0 = Date.now();
  await renderStill({ composition, serveUrl, frame: f, output: `${prefix}${f}.jpg`, imageFormat: "jpeg", jpegQuality: 88, scale: Number(scale),
    browserExecutable, chromiumOptions, timeoutInMilliseconds: 180000, onBrowserLog, inputProps });
  console.log("still", f, ((Date.now() - t0) / 1000).toFixed(1) + "s");
}
