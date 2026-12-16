# Claude Anime Shorts — cuentos en anime retro y Van Gogh

Una skill para Claude que hace **cortos verticales de cuentos (55-75 s) con estética de anime retro pintado a mano** (TV y cine de los 80-90):
- fondos de gouache y cúmulos con sombras lila;
- personajes cel con línea marrón fina y una sombra dura;
- cámara multiplano;
- grano de película;
- narración en español;
- música original de vals pastoral y efectos de sonido sintetizados.

Todo se dibuja en tu propio PC con Canvas2D dentro de [Remotion]. No usa generadores de video con IA ni APIs de pago: la única opción con internet es la voz gratis de Edge TTS.

Dos estilos con el mismo motor (uno por cuento): **anime retro** y **Van Gogh** (pinceladas en remolino y cielos estrellados).

Ejemplo incluido: **El frasco del viento** (63 s, 11 planos), en `proyecto/`, con videos de ejemplo en `ejemplo/` (solo en tu copia local).

## Un solo comando
```
cd proyecto
python tools/hacer_video.py cuento                    # estilo del cuento (anime)
python tools/hacer_video.py huerfanito                # «El huerfanito» de Pablo Palacio (anime)
python tools/hacer_video.py flauta                    # «La flauta del pastorcito»: cuento genérico, sin código propio
python tools/hacer_video.py cuento --estilo vangogh
python tools/hacer_video.py cuento --estilo vangogh --2k --subtitulos
python tools/hacer_video.py cuento --estilo vangogh --prueba   # solo 8 fotos para revisar el look
python tools/hacer_video.py cuento --publicar youtube,facebook,instagram,tiktok --para-ninos  # y lo publica (references/PUBLICAR.md)
```
Un cuento nuevo solo necesita `stories/<nombre>/SCRIPT.md` y `stories/<nombre>/escenas.json` (ver `references/ESCENAS.md`).

Hace la voz narrada, los tiempos, la música, los efectos, el render y el mp4 final (`proyecto/out/cuento/cuento_<estilo>.mp4`). Opciones: `--subtitulos` (palabra por palabra, con un diseño para cada estilo), `--voz es-EC-LuisNeural`, `--velocidad -12%`, `--mi-voz` (tu grabación en `stories/cuento/voice.wav`), `--reusar-voz`, `--sin-voz`, `--subtitulos`, `--hilos 2`.

## Qué hay dentro
| Ruta | Qué es |
|---|---|
| `SKILL.md` | La skill: el pipeline completo, las reglas, los valores del look y las trampas ya resueltas |
| `proyecto/src/videos/cuento/` | El motor y el cuento de ejemplo: escenas, pintores de fondos, personajes cel, cámara, efectos, post |
| `proyecto/src/videos/huerfanito/` | «El huerfanito» de Pablo Palacio: sus planos, escenarios y personajes (usa el motor de `cuento/`) |
| `proyecto/audio/` | Partitura original (vals), efectos sintetizados, mezcla a -14 LUFS |
| `proyecto/tools/` | Voz TTS con tiempos por palabra, tiempos con Whisper para voz propia, `timing.py`, mux |
| `proyecto/scripts/` | Fotogramas fijos, hojas comparativas, QA fotograma a fotograma |
| `proyecto/stories/cuento/` | Guion, `words.json` y (cuando la generes) la voz |
| `references/PUBLICAR.md` | Publicar en YouTube, Facebook, Instagram y TikTok: qué es automático, configuración y límites |
| `references/YOUTUBE.md` | Subir a YouTube Shorts: configuración de una sola vez, uso y límites |
| `references/STYLE_BIBLE.md` | La fórmula de guion y de imagen del anime retro, con números |
| `references/reports/` | Color, fondos, personajes, movimiento, post, sonido y estilos: valores y recetas |
| `references/frames/` | Fotogramas del ejemplo (nuestros) para comparar tus planos |

## Instalación
1. Copia la carpeta del repositorio (o solo `SKILL.md` y `references/`) a `~/.claude/skills/anime-retro-short/`. En Windows es `C:\Users\<tú>\.claude\skills\anime-retro-short\`.
2. Necesitas Node 18+ ([nodejs.org](https://nodejs.org)), Python 3.10+ con `pip install numpy scipy pillow` y [ffmpeg] en el PATH.
3. Instala el proyecto (en Windows usa `npm.cmd`):
   ```
   cd proyecto
   npm.cmd install
   python -m pip install numpy scipy pillow edge-tts
   ```
4. En Claude Code, dentro de `proyecto/`, di: *"Usa la skill de anime retro y haz un cuento sobre …"*.

## Uso manual, paso a paso (lo mismo que hace el comando)
```
cd proyecto
npm.cmd run estudio                                    # vista previa interactiva en el navegador
python tools/voice_tts.py stories/cuento           # voz gratis + tiempos por palabra (pip install edge-tts)
python tools/timing.py stories/cuento src/videos/cuento
python audio/mix.py                                # música + efectos + voz -> audio/out/mix.wav
npm.cmd run render2k                                   # imagen 1440x2560 -> out/cuento/video_noaudio.mp4
python tools/mux.py out/cuento/video_noaudio.mp4 audio/out/mix.wav out/cuento/cuento_final.mp4
```
Sin voz, `python tools/timing.py stories/cuento src/videos/cuento --estimate` estima los tiempos para que puedas armar la imagen primero.

## Notas
- La estética de anime retro es un género y se puede usar libremente. Lo que no se usa es la obra concreta de nadie: personajes, escenas, nombres o música de estudios o películas. Historia, diseños y música siempre propios (ver `SKILL.md`).
- El render en 2K de 69 s tarda unos 20-25 min en un PC normal. Las vistas previas con `stills.mjs` tardan segundos.
- Si un render se queda sin espacio, define `REMOTION_TMP` en un disco con espacio.

## Ideas tomadas de otros proyectos
- **Pintura por capas con pinceles de varios tamaños y trazos curvos** (estilo Van Gogh): Aaron Hertzmann, *Painterly Rendering with Curved Brush Strokes of Multiple Sizes*, SIGGRAPH 1998.
- **Subtítulos por páginas con la palabra activa resaltada:** la idea de `createTikTokStyleCaptions()` de `@remotion/captions` y de las plantillas de Remotion, hecha aquí sin dependencias a partir de `timing.json`.
- **Revisados y descartados por ahora** (no encajan con un proyecto local, gratis y en español):
  - *gyoridavid/short-video-maker*: Kokoro TTS + Whisper + Pexels + Remotion. Kokoro tiene voces en español, pero su paquete ONNX aún no soporta Python 3.14.
  - *ShortGPT*, *MoneyPrinterTurbo*, *auto-shorts*: generan con video de archivo y APIs.
  - *youtube-studio* (openclaw): sube videos, muestra estadísticas y responde comentarios. No funciona en Windows tal como está y usa una API de pago, así que escribimos nuestro propio `subir_youtube.py` (ver `references/YOUTUBE.md`).
  - *Rhubarb Lip Sync*: anima la boca a partir del audio. Útil cuando los personajes tengan diálogos propios.

## Créditos y licencia
- Estructura del pipeline, el kit DSP de audio (`dsp.py`, `instruments.py`) y los scripts de QA y comparación vienen de [mromidev/claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts) (MIT). El motor de anime 2D, el estilo, el cuento, los personajes y la música son nuevos.
- Código y documentación bajo licencia MIT (ver `LICENSE`).

[Remotion]: https://www.remotion.dev/
[ffmpeg]: https://ffmpeg.org/
