---
name: anime-retro-short
description: Crea cortos verticales de cuentos (~55-75 s, 1080x1920 o 2K) en dos estilos — anime retro pintado a mano de los 80-90 o pintura postimpresionista tipo Van Gogh (pinceladas en remolino, cielos estrellados) — (fondos de gouache, cúmulos con sombras lila, personajes cel con línea marrón fina y una sombra dura, cámara multiplano, grano de película, halación), narración en español con tiempos por palabra, música original de vals pastoral y efectos sintetizados. Todo se dibuja con Canvas2D dentro de Remotion en tu propio PC, sin generadores de video con IA. Usar cuando el usuario pida un video de un cuento "estilo anime retro", "como el del frasco del viento", "anime pintado a mano", un corto animado de una fábula, leyenda o cuento infantil, o diga "usa la skill de anime", "estilo Van Gogh", o pida publicar el cuento en YouTube, Facebook, Instagram o TikTok.
---

# Corto de cuento en anime retro o Van Gogh (Canvas2D + Remotion)

## Comando único
```
python tools/hacer_video.py <nombre> [--estilo anime|vangogh] [--2k] [--prueba] [--reusar-voz] [--sin-voz] [--mi-voz] [--voz es-EC-LuisNeural] [--subtitulos] [--subir privado|oculto|publico --para-ninos|--no-para-ninos [--programar "AAAA-MM-DD HH:MM"]]
```
El comando hace voz → tiempos → audio → render → mp4 final en `out/<nombre>/<nombre>_<estilo>.mp4`. En Windows también prepara el Chrome de Remotion y abre el video al terminar.
- Para un cuento NUEVO, el trabajo de Claude es preparar `stories/<nombre>/SCRIPT.md` (+ `publicar.json` con el crédito al autor) y `src/videos/<nombre>/`. El motor se queda en `src/videos/cuento/` y NO se copia: la carpeta nueva solo tiene `story.ts` (planos), `scenes.ts` (escenarios), sus personajes, `render.ts`, `<Nombre>.tsx`, `Subtitles.tsx` y `timing.json`, e importa el resto de `../cuento/`. Ejemplo completo: `src/videos/huerfanito/`. Registra las composiciones `<Nombre>` y `<Nombre>2K` en `Root.tsx`. El sonido va en `audio/sonido_<nombre>.py` con `build_music()` y `build_sfx()` (mix.py lo usa solo si existe). Después el usuario solo ejecuta el comando.
- Si la voz gratis falla (sin internet o servicio caído), el comando no se detiene: reutiliza la narración anterior si el guion no cambió, y si no, sigue sin voz con tiempos estimados y lo avisa.
- `--prueba` renderiza solo 8 fotogramas para revisar el look en ~1 minuto. Úsalo siempre antes del render completo de un cuento nuevo o de un estilo nuevo.

## Modo ilustrado (imágenes pintadas por IA)
- Si existe `stories/<nombre>/ilustrado/plan.json`, el comando anima esas imágenes con `tools/render_ilustrado.py` en lugar de dibujar con código. `--dibujado` fuerza el motor de código.
- Para hacer las imágenes, usa una sola conversación de Gemini:
  1. Primero una hoja de personajes; después una escena vertical 9:16 por plano, siempre con «mismo estilo y personajes».
  2. Descárgalas en tamaño completo.
  3. En `plan.json` pon por plano la imagen, las claves de cámara (`x`, `y` y `z`, con `u` o `w`+`off` para anclarlas a una palabra), los `fx` (`motes`, `stars`, `mist`, `petals`, `glow`), `xfade`, `cut` (un segundo dibujo dentro del plano), `kick` y `fadeOut`.
- La animación de cada imagen la hace `tools/animar.py`, con código y sin IA, a partir de `plan.json` → `anim` → `"NN.jpg"`:
  - `sky`: línea de horizonte (lista de `[x, y]`).
  - `skyObjects`: torres, cipreses o cabezas que entran en el cielo.
  - `skyBlock`: zonas que nunca son cielo, como el follaje ralo.
  - `skySpeed`.
  - `wind`.
  - `chars`: lista de personajes, cada uno con `rect`, `extra`, `core`, `breathe`, `sway`, `sob`, `still`, `eyes` (`[x, y, ancho, alto]` de cada ojo), `tears` (`[x0, y0, x1, y1]`), `hair`, `jitter` y `path` (`[dx, dy, escala]`).
- Antes de renderizar todo, mide los ojos en recortes ampliados (una cuadrícula a ojo falla por varios puntos) y revisa las máscaras.
- No generes video con IA (Veo, etc.) sin permiso explícito del usuario: gasta sus créditos, y el movimiento lo hace `animar.py`.
- Nunca pidas el estilo de un estudio concreto (p. ej. Ghibli): describe la época y la técnica.
- Ejemplo completo: `stories/huerfanito/ilustrado/`.

## Publicar en las redes
`tools/publicar.py <nombre> --para-ninos|--no-para-ninos [--en youtube,facebook,instagram,tiktok] [--programar ...] [--prueba]`, o `--publicar` en `hacer_video.py`:
- YouTube, el Reel de la Página de Facebook y el Reel de Instagram se publican por API.
- TikTok queda listo (video + texto + TikTok Studio abierto) para el último clic a mano: su API publica solo en privado sin auditoría.
- Textos y **crédito al autor** salen de `stories/<nombre>/publicar.json` (`autor`, `obra`, `fuente`, `permiso`, `hashtags`).
- En adaptaciones de autores con derechos vigentes (vida + 70 años en Ecuador), Claude pide la autorización escrita antes de preparar la publicación.
- Guía completa en `references/PUBLICAR.md`.

## YouTube
`tools/subir_youtube.py` sube el mp4 final con la API oficial: título y descripción salen del guion; por defecto en privado; `--programar` fija la hora de publicación; `--canal` muestra estadísticas. Configuración y límites en `references/YOUTUBE.md`.
- Siempre pide `--para-ninos` o `--no-para-ninos` (COPPA). Claude no lo decide por el usuario.
- Claude nunca sube ni publica por su cuenta: el usuario ejecuta el comando o lo pide explícitamente.
- Las credenciales viven en `~/.claude-anime-shorts/youtube/` y jamás van al repositorio.

## Estilos
Un estilo por cuento: la constante `STYLE` de `story.ts` o `--estilo`. Detalle completo en `references/reports/styles.md`.
- **anime:** fondos de gouache retro y personajes cel.
- **vangogh:** las mismas escenas repintadas con pinceladas empastadas que siguen los contornos, cielos con vórtices y espirales, estrellas con halos concéntricos, un cielo que "hierve" (3 variantes) y contornos ultramar. Lía va con pinceladas en el vestido.
- **Regla:** son estilos de época. No se copia ningún cuadro (nada de reproducir *La noche estrellada*). En lo que se publica se describe como "inspirado en el postimpresionismo".

Ejemplo probado: **El frasco del viento**, un cuento original de 69 s (11 planos). Lía, una niña de un pueblo donde hace cien años no sopla el viento, sube una colina con un frasco vacío.
- Proyecto completo y listo para usar: `proyecto/` (composiciones `Cuento` en 1080x1920 y `Cuento2K` en 1440x2560, a 30 fps).
- Guion: `proyecto/stories/cuento/SCRIPT.md`.
- Código del video: `proyecto/src/videos/cuento/`.
- Sonido: `proyecto/audio/`.
- Guía de estilo: `references/` (STYLE_BIBLE.md y reports/*.md). Los fotogramas de `references/frames/` son NUESTROS, renderizados del ejemplo.

## Reglas de contenido (no negociables)
- La estética es un GÉNERO: anime de TV y cine de los 80-90 con fondos pintados a mano. Eso se puede usar libremente. Lo que no se usa nunca es la obra concreta de nadie:
  - No se copian personajes, criaturas, diseños de vestuario reconocibles, escenas, encuadres icónicos ni lugares de ninguna película o estudio.
  - No se usan nombres ni logos de estudios o películas en el video, el título ni la descripción. No se escribe "estilo <estudio>" en lo que se publica: se describe como "anime retro", "anime pintado a mano" o "estilo años 90".
  - La música es siempre original y no se imitan melodías reconocibles.
- Historia, personajes, voz y música son SIEMPRE nuestros. Un cuento clásico de dominio público (Esopo, Grimm, Andersen, leyendas populares) se puede adaptar, pero con diseños propios.
- Narración en español, con una sola voz cálida y un tono estable. Sin actuación exagerada por línea.
- Subtítulos apagados por defecto. Con `--subtitulos` (o props `{"subs":true}`) salen **palabra por palabra** al estilo de los shorts: páginas de hasta 4 palabras y la palabra que se está diciendo resaltada con un pequeño rebote.
  - Cada estilo los dibuja distinto: anime con letra redonda crema y amarilla; Van Gogh con serif inclinada en amarillo cromo.
  - Las páginas se cortan por frase o por pausa, y nunca terminan en "de", "la" o "y".
- Mezcla estándar: música -11 LU y efectos -15 LU respecto a la voz, la música baja 4 dB bajo las palabras y el máster queda en -14 LUFS con pico verdadero de -1 dBTP.
- Exportación final en 2K vertical: composición `Cuento2K` (1440x2560).
- Guardar después de cada paso. "Hazlo" basta una vez aprobado el guion.

## Pipeline (lo que hace el comando, paso a paso)
1. **Cuento.** Elige un cuento con UNA imagen mágica central que se pueda mostrar (un frasco que atrapa el viento, una linterna que guarda una estrella…). Pocos lugares (3-5 escenas) y un solo protagonista, o dos como mucho.
2. **Guion** (~2,7-3 palabras/s, 160-200 palabras, 55-75 s) en `stories/<nombre>/SCRIPT.md`, **una línea = una frase = un plano**. Fórmula probada:
   - **Gancho:** el mundo raro en una frase ("En el pueblo de Valle Quieto, hacía cien años que no soplaba el viento.").
   - **Mundo:** una imagen concreta de cómo es ese mundo.
   - **Protagonista y deseo:** nombre, edad y una cualidad.
   - **Gesto inicial:** un objeto y una decisión.
   - **Viaje:** una frase con tres pasos que crecen.
   - **Vacío:** el momento en que no pasa nada, con frases cortas.
   - **Gesto pequeño:** algo cotidiano (destapar un frasco).
   - **Magia:** el clímax, con una pausa marcada por "…" en el texto.
   - **Revelación:** la idea del cuento, dicha con sencillez.
   - **Consecuencia:** el mundo cambia.
   - **Cierre tierno:** una imagen íntima que devuelve al principio.
   - Nunca narres lo que el espectador ya ve. La voz cuenta el porqué y la imagen muestra el qué.
3. **Voz y tiempos por palabra.**
   - Opción gratis: `python tools/voice_tts.py stories/<nombre>` usa Edge TTS (voces es-EC, es-MX, es-CO, es-ES…) y entrega `voice.wav` y `words.json` exactos.
   - Voz propia o de ElevenLabs: guarda `stories/<nombre>/voice.wav` y luego `python tools/words_whisper.py stories/<nombre>`.
   - Sin voz todavía: `python tools/timing.py stories/<nombre> src/videos/<nombre> --estimate` estima los tiempos y así puedes construir la imagen primero.
   - Siempre después: `python tools/timing.py stories/<nombre> src/videos/<nombre>` genera `timing.json` (planos y palabras). Imagen y sonido leen ese archivo, así que todo se re-sincroniza solo.
4. **Plan de planos** en `src/videos/<nombre>/story.ts`. Copia la carpeta `cuento/` como base y registra la composición en `src/Root.tsx`. Por plano defines:
   - `scene`, `light` (day | tarde | golden | night) y `keys` (cámara: x, y, z y roll por fotograma local; `aim()` encuadra un punto del mundo).
   - `wind(lf)`, `blur` (profundidad de campo por capa), `cast` (personajes), `over` (efectos en pantalla) y `hide` (capas que no se dibujan).
   - `kicks` (sacudidas de impacto), `flash`, `xfade` (fundido de entrada) y `fadeOut`.
   - Todo lo que cae en una palabra usa `W("palabra")`. Nunca escribas números de fotograma a mano para un evento hablado.
5. **Escenas** en `scenes.ts`: pilas de capas multiplano con paralaje `p` (0 = cielo infinito, 1 = plano del personaje, >1 = primer plano).
   - Capas estáticas pintadas UNA vez y cacheadas: cielo, nubes, montañas, colinas, árboles y casas, con los pintores de `paint.ts`.
   - Elementos dinámicos dibujados en cada fotograma: hierba con viento, aspas de molino, ropa tendida, luciérnagas.
   - Un `slot` marca dónde van los personajes.
   - El `rect` de cada capa debe cubrir TODOS los movimientos de cámara que la usan, incluida la parte de abajo. Si ves zonas vacías al hacer zoom, agranda el rect.
6. **Personajes** en `cel.ts`:
   - `drawLia()` es la plantilla: proporciones de niña de 9 años (≈4,2 cabezas), ojos grandes con dos brillos, rubor con tramas y pelo con banda de brillo.
   - Una sombra cel dura con `cel()`: forma menos forma desplazada hacia la luz. Luz de borde (rim) en golden y night.
   - Poses como números: `walk`, `sit` (de rodillas con la falda extendida), `armL`/`armR`, `turn`, `headUp`, `expr`, `blink`, `wind` y `jar`.
   - Un personaje nuevo = copiar `drawLia` y cambiar paleta, pelo y siluetas. Mantén la línea, la sombra y los ojos para conservar la familia de estilo.
   - Animación en dos: los personajes y la hierba cambian cada 2 fotogramas y la cámara se mueve en cada fotograma.
7. **Post** en `post.ts`, en este orden: gradación por luz (saturación, sombras levantadas hacia `lift`, `gain` cálido) → halación (los brillos sangran suave y cálido) → viñeta → grano fino (~7 % overlay, distinto en cada fotograma) → gate weave subpíxel. Cada valor en píxeles escala con el alto de salida / 1920.
8. **Sonido** en `audio/` (Python con numpy y scipy):
   - `music.py`: partitura original en vals, una sección por plano.
   - `sfx.py`: aire quieto, pájaros, pasos cada 8 fotogramas al caminar, cristal, corcho, el suspiro del aire, viento que sigue la curva de la imagen, susurro de hierba, campanitas, grillos y crujidos de molino.
   - `mix.py`: voz más música agachada más efectos, -14 LUFS, salida en `audio/out/mix.wav` con stems y `cues.md`.
   - Fija los tiempos de la imagen ANTES del sonido. Cualquier cambio de tiempos obliga a volver a correr `mix.py`.
9. **Revisión de imagen.**
   - `node scripts/stills.mjs out/<nombre>/x_ 100,400,900 0.5` genera fotogramas fijos rápidos (unos 2-4 s cada uno tras un bundle de ~40 s).
   - Haz una hoja de contactos de 10-12 fotogramas repartidos (uno por plano) y míralos con calma. Lista de trampas más abajo.
   - Comparar con referencias: `python scripts/sbs_sheet.py out.jpg --ours a.jpg b.jpg --ref references/frames/r1.jpg`.
   - Si el usuario quiere el máximo de calidad, que un agente verificador nuevo puntúe de 0 a 10 color, fondos, personajes, movimiento y composición, y entregue una lista numerada de arreglos con número de fotograma.
10. **Render final.**
    - `npx remotion render src/index.ts Cuento2K out/<nombre>/video_noaudio.mp4 --codec h264 --crf 16`
    - `python tools/mux.py out/<nombre>/video_noaudio.mp4 audio/out/mix.wav out/<nombre>/<nombre>_final.mp4`
    - QA: `python scripts/shots_json.py <nombre>` y luego `python scripts/short_qa.py out/<nombre>/<nombre>_final.mp4 out/<nombre>/qa out/<nombre>/shots.json`. Revisa fotogramas negros, blancos, congelados y saltos, la sonoridad y las hojas de contacto de cada 2 s.
11. **Entregar** el mp4 final y anotar en `stories/<nombre>/NOTAS.md` qué cambió.

## Valores del look (del ejemplo; viven en `look.ts`, `paint.ts`, `cel.ts` y `post.ts`)
- **Cielo de día:** `#2f6fc4` → `#5a9be0` → horizonte `#cfe6f2`. Pinceladas horizontales al 5-12 %.
- **Atardecer (golden):** `#4a4f98` → `#d98a7a` → `#ffd395`. Sol en el horizonte con rayos, sombras violetas (nunca marrones) y rim cálido `#ffe2a0` en los personajes.
- **Noche:** `#0b1533` → `#3f5d8f`, ventanas `#ffc46a` con resplandor, luna y estrellas con algunos destellos en cruz.
- **Cúmulos:** masa de sombra lila → medio → cimas iluminadas desplazadas hacia el sol, base plana, toques de gouache y un borde brillante del lado del sol. Bordes suaves con `blur(1.4px)`.
- **Verdes:** savia profunda. El follaje va en macizos (sombra profunda → media → luz) con hojitas sueltas en el borde superior y huecos oscuros abajo. Nunca verde neón.
- **Línea de personajes:** `#3a2723` de día y `#1f1a2e` de noche, ~2,4-4 px en pantalla a cualquier tamaño. Los fondos NO llevan línea.
- **Sombra cel:** color base × `celShadow` (lila), borde duro y un solo tono. La luz es color base × `celLight` (crema).
- **Profundidad de campo:** solo en primeros planos y planos medios, con blur de 4-9 px en las capas lejanas. Los planos generales van nítidos.
- **Cámara:** paneos lentos y lineales para "mostrar el mundo", tilt desde el cielo en el gancho, push-in constante del 0,025 % por fotograma (nunca queda congelada) y zoom-out con `ease: "out"` en los momentos mágicos.
- **Post:** halación de 0,18 (día) a 0,38 (golden), viñeta de 0,22-0,38 y grano de 0,07.

## Trampas que ya salieron (revisa cada plano nuevo)
- `alpha()` y `hex()` deben aceptar colores `rgb(...)`. Si un color sale negro de repente, es casi seguro un color mal parseado.
- Si un hueco hecho con `destination-out` usa un `fillStyle` semitransparente, deja un velo pálido encima de lo que hay detrás. Usa siempre `#000` para cortar.
- Si los rect de las capas se quedan cortos por abajo, aparecen franjas vacías al hacer zoom o bajar la cámara.
- La hierba alta de primer plano en un primer plano del personaje tapa la cara: usa `hide: ["grassFG"]`.
- Las montañas dibujadas en tiras verticales hacen "código de barras". Se dibujan como un solo polígono con cuñas de sombra suavizadas.
- La pose sentada con rodillas hacia la cámara no se lee en vista frontal. Usa la pose de rodillas con la falda extendida (`sit: true`).
- Los brazos se dibujan DESPUÉS del vestido; si no, desaparecen detrás de la falda.
- Las mangas abullonadas perfectamente redondas parecen pelotas: van como elipses rotadas con el brazo.
- Personaje iluminado por una habitación cálida de noche: pasa `look: "tarde"` a `lia()`.

## Gotchas de Windows (aprendidos en la primera instalación real)
- PowerShell bloquea `npm.ps1` y `npx.ps1`: usa `npm.cmd` y `npx.cmd`, o `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`. `hacer_video.py` ya usa `.cmd`.
- ffmpeg instalado pero "no reconocido": `winget install --id Gyan.FFmpeg -e` y luego abre una terminal nueva.
- Con Node 24+ la descarga del Chrome de Remotion termina pero la descompresión se cuelga. Solución: `Expand-Archive` del zip en `node_modules\.remotion\chrome-headless-shell\win64` (`hacer_video.py` lo detecta y lo descomprime solo).
- Python 3.14 funciona con numpy, scipy y edge-tts. Las advertencias "not on PATH" de pip no importan.

## Gotchas técnicos
- Fija TypeScript 5.x en el proyecto (`npm i -D typescript@5`): el bundler de Remotion 4.0.290 falla con TS 7.
- Cada bundle de Remotion copia `public/` a la carpeta temporal. Define `REMOTION_TMP` en un disco con espacio y bórralo al terminar el proyecto.
- Nunca uses `Math.random()` en el video, porque Remotion renderiza fotogramas en cualquier orden. Usa `rng(seed)`.
- Remotion escribe una pista de audio muda: mezcla con `tools/mux.py` (`-map 0:v:0 -map 1:a:0`).
- Si ves fotogramas con bloques repetidos de la imagen, el compositor de Chrome capturó tiles a medio rasterizar (pasa con CPU lenta o Chrome por software). `Cuento.tsx` ya espera dos `requestAnimationFrame` antes de cada captura. Si aun así aparecen, renderiza con `--concurrency 1`. El QA (`short_qa.py`, sección POPS) los detecta.
- Los canvas se crean con `willReadFrequently: true` (en CPU): los canvas de GPU se pueden perder bajo presión de memoria con muchas capas cacheadas.
- Con muchos hilos (`--concurrency 8`) cada pestaña pinta sus escenas a la vez al empezar y Remotion corta a los 33 s ("TimeoutError: waiting for the page to render"). Los scripts usan `--concurrency 3 --timeout 180000` (`--hilos` en `hacer_video.py`).
- Un render HD de 69 s tarda unos 13 min con 2 núcleos. En 2K, ~1,8 veces más.
