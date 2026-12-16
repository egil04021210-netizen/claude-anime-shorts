# Cambios

## 2026-12-16 — v1.18: personajes distintos entre sí
Antes, todos los personajes de la misma edad tenían la misma cara y el mismo cuerpo. La fábrica ahora acepta rasgos:
- **Cara:** `cara` (ovalada, redonda, alargada, cuadrada), `ojosForma` (grandes, rasgados, caídos, pequeños), `cejas` (finas, gruesas), `nariz` (punto, normal, grande), `boca` (pequeña, ancha), `pecas`, `lunar`, `barba` (bigote, candado, completa).
- **Cuerpo:** `contextura` (delgado, normal, robusto) y `estatura` (más bajo o más alto que lo normal para su edad).
- **Sello propio:** cada descripción distinta produce variaciones pequeñas (ojos, separación, mandíbula, estatura), así que ni dos personajes "iguales" salen idénticos; `semilla` permite elegirlas.
- Banco de pruebas: cuadros 3 (cuerpos) y 4 (caras) con diez personajes distintos. Tomás y la abuela de «La flauta del pastorcito» ya usan rasgos propios.

## 2026-12-15 — v1.17: cuentos sin código
Prueba de punta a punta con un cuento nuevo («La flauta del pastorcito»). Antes, cada cuento necesitaba ~1200 líneas de código propio (planos, escenarios, render, sonido): sin eso el comando se detenía con "Falta src/videos/…". Ahora:
- **Motor genérico** (`src/videos/generico`, composición `Generico`): el cuento se describe en `stories/<nombre>/escenas.json` (reparto + un plano por línea: lugar, hora, encuadre, cámara, niebla, personajes con pose, mirada, gesto, acción y objeto, y efectos). La cámara encuadra sola a los personajes y la estatura sale de la edad. Catálogo en `references/ESCENAS.md`.
- **Objetos y efectos nuevos:** flauta de caña, farol que brilla de noche, bastón, notas musicales, niebla.
- **Sonido genérico** (`audio/sonido_generico.py`): música y efectos armados desde el plan. Antes, un cuento sin `sonido_<nombre>.py` usaba la partitura del cuento de ejemplo, que buscaba sus propias palabras y fallaba.
- `hacer_video.py` detecta el cuento genérico, revisa que haya un plano por línea y que cada personaje esté en el reparto (con mensajes en español) y pasa el cuento como props. `scripts/stills.mjs` acepta `PROPS=<archivo>`.
- Fábrica: `puntos(pj, pose)` dice dónde quedan cabeza, boca, pecho y regazo (para objetos y cámara).

Correcciones encontradas en la prueba:
- Si la voz gratis falla, ya no aparece un error técnico largo: un mensaje corto y el comando sigue sin voz.
- El render pedía 3 hilos fijos y se caía en computadoras de 2 núcleos; ahora usa como máximo los núcleos que haya.
- `timeline.py` encuentra los tiempos de los cuentos genéricos; `mix.py` dice qué archivo de sonido usa.

## 2026-12-13 — v1.16
- **Poncho que cae en diagonal desde el cuello**, como en la guía de estilo: los hombros quedan más bajos que el cuello y la tela baja recta hasta las puntas, que tapan el codo; los antebrazos asoman por debajo. La camisa queda angosta bajo el poncho y ya no se ve por los hombros.
- **Blusa con mangas abombadas** para las mujeres (por defecto con anaco, o `ropa.mangas: "abombadas"`): manga ancha y suave, vuelo de encaje en el puño y un bordado de flores de colores.

## 2026-12-13 — Blender, etapa 1: cara anime
- `proyecto/blender/cara.py`: cabeza anime en 3D hecha con código. La cara se pinta con numpy (ojos con iris en degradado, pupila, dos brillos, párpado grueso con pestaña, cejas, nariz, boca, rubor y lágrimas) y se proyecta de frente sobre la cabeza: los ojos quedan dentro de la cara. Seis gestos: neutral, sonrisa, triste, llora, ojos cerrados y sorpresa.
- Pelo con volumen: casco y mechones aplanados contra el cráneo que caen con la gravedad (flequillo, lados, nuca y un par de puntas despeinadas).
- `comun.py` reúne las piezas compartidas del motor (materiales cel, contorno, formas, luz, cámara, render). Hoja de ruta en `proyecto/blender/README.md`.
- Probar: `blender --background --python blender/caras_demo.py -- out/blender/caras.png`.

## 2026-12-13 — Experimento: Blender
- `proyecto/blender/juanito.py`: primera prueba de personajes en 3D hechos solo con código (Blender 5 por Python). Juanito de pie y sobre los talones, con sombreado anime (cel de dos tonos), contorno negro (casco invertido) y poncho "drapeado" sobre los hombros con su franja.
- Se ejecuta con `blender --background --python blender/juanito.py -- salida.png`, o con `python blender/juanito.py -- salida.png` si está instalado el módulo `bpy`. Tarda unos 30 s por cuadro sin tarjeta gráfica.
- Aún es una prueba: no reemplaza a la fábrica 2D.

## 2026-12-13 — v1.15
- **Siluetas suaves.** Poncho, torso, chalina y anaco ya no se arman con esquinas y rectas: se dibujan con una curva suave (`curva`, Catmull-Rom) que pasa por puntos clave. El poncho tiene hombros caídos, se abomba sobre los brazos y termina en puntas redondeadas; la falda tiene caderas y un borde ondulado.
- La camisa queda escondida bajo el poncho o la chalina (ya no asoman esquinas blancas en los hombros).

## 2026-12-13 — v1.14
- **Guía de estilo para todos los personajes.** Dos láminas de referencia (`proyecto/referencias/`, solo en el PC): una fila de cuerpos por edad (niño pequeño, niña, adolescente, mujer, hombre, anciano) y una hoja de caras y peinados. Sirven de guía; los videos siguen siendo 100 % código.
- Proporciones según la guía: menos cabezones (3.9 cabezas a los 3 años, 6.0 a los 15, 6.6 de adulto), ojos un poco más pequeños, cuello más ancho, piernas y pies más firmes, brazos relajados.
- Poncho más corto (hasta la cadera) y menos ancho; nuevos `ponchoRayas` (rayas verticales) y `ponchoBorde` (ribete de color).
- **Accesorios nuevos:** `sombrero` de paño (ala, copa con hendidura, cinta y sombra en la cara), `collar` de cuentas en varias vueltas y `aretes`.
- `pelo.trenza: true` añade la trenza también con pelo corto (hombres de Otavalo y Saraguro); la trenza nace detrás de la oreja y ya no tapa la cara.
- Arrugas automáticas desde los 55 años (frente, patas de gallo y surcos junto a la boca).
- Banco de pruebas, cuadro 2: el reparto de la guía hecho con la fábrica.

## 2026-12-13 — v1.13
- **Personajes con volumen (ya no se ven planos).** Encima del color cel, cada pieza lleva un degradado suave que la redondea: luz del lado de la luz y oclusión en los bordes del lado contrario.
  - Brazos y piernas: núcleo de sombra difuso y un brillo a lo largo (se ven cilíndricos).
  - Poncho: pliegues como valles de sombra con filo de luz, y la tela se dobla sobre los brazos.
  - Cara: el flequillo da sombra en la frente, sombra suave bajo la boca y bajo la barbilla en el cuello; la cabeza oscurece el pecho.
- `volumen(0)` vuelve al cel plano de antes; `volumen(1)` es el valor normal.

## 2026-12-13 — v1.12
- **Nueva pose `talones`:** de rodillas sentado sobre los talones, con los muslos hacia adelante y los pies bajo la cadera; se ve natural de frente y de tres cuartos (el muslo se acorta con el giro). Con anaco, la falda se abre sobre las piernas.
- «El huerfanito» usa `talones` en todas las escenas de rodillas (la madre con Juanito, la caída, la noche y el final).

## 2026-12-13 — v1.11
- **Las palabras de la narración ya no se desordenan entre planos.** Antes, si una sola palabra de la voz no coincidía con el guion (por ejemplo, un diálogo con rayas pegadas como `—Madre—dijo`, que Edge TTS lee como dos palabras, o una palabra mal oída por Whisper), todas las palabras siguientes caían en el último plano y `timing.py` se caía con `IndexError`.
- Nuevo `tools/alinear.py`, usado por `voice_tts.py` y `words_whisper.py`: alinea la voz con el guion completo y coloca las palabras dudosas entre sus vecinas, así una palabra rara no mueve el resto del cuento. Con los dos cuentos actuales da exactamente el mismo resultado que antes.
- Para revisar un `words.json`: `python tools/alinear.py stories/huerfanito` (muestra cuántas palabras tiene cada plano).
- Si la voz se salta una línea entera, `timing.py` ya no se cae: avisa con «OJO: la línea N no tiene palabras…» y sigue.

## 2026-12-13 — v1.10
- **Fábrica de personajes pulida:** poncho con hombros caídos y redondos que se abre hacia abajo (ya no parece una caja); la camisa ya no asoma por encima; brazos más llenos, cuello más corto y piernas menos pesadas.
- Mujeres con cintura y **faja tejida** (colores `faja` y `fajaFranja`) sobre el anaco; la blusa va metida en la falda. La chalina cae de los hombros.

## 2026-12-12 — v1.9
- **Fábrica de personajes (`proyecto/src/personajes`).** Los personajes ya no se dibujan a mano en cada cuento: se describen (edad, sexo, pelo, ropa) y la fábrica los arma con proporciones según la edad, ojos grandes estilo anime, pelo por mechones y brazos que llegan a donde se les pide (las manos van a un punto, el codo se calcula solo).
- Ropa andina lista: poncho con franja, chalina, anaco, camisa, pantalón, alpargatas o descalzo. Poses: de pie, caminando, de rodillas y sentado; gestos: triste, llora, ojos cerrados, perdido, tierno, sonrisa, sorpresa.
- «El huerfanito» usa la fábrica para Juanito (3 y 15 años) y su madre.
- Banco de pruebas: `ENTRY=src/sandboxes/fabrica/index.tsx`, composición `Fabrica`.

## 2026-12-12 — v1.8
- **Vuelta a todo con código.** Se quitaron el modo ilustrado y las imágenes de Gemini (v1.6–v1.7). «El huerfanito» se hace otra vez con el motor de dibujo.

## 2026-12-12 — v1.7
- **Animación por capas en el modo ilustrado (`tools/animar.py`), hecha con código y sin IA.** Cada imagen pintada se separa en cielo, personajes y fondo:
  - el cielo se desliza detrás de montañas, iglesias y cipreses, como nubes de verdad;
  - la hierba y los árboles se mecen con ráfagas de viento;
  - los personajes respiran, se balancean, parpadean, lloran (lágrimas que caen), sollozan, tiemblan, mueven el cabello con el viento o caminan (el caballo que se aleja).
- La anotación de cada imagen va en `plan.json` → `anim`. Los cálculos pesados se guardan en caché en `out/<nombre>/cache_animacion`.
- `render_ilustrado.py --tramos 300-420,900-960` renderiza solo unos tramos, para revisar el movimiento rápido.

## 2026-12-12 — v1.6
- **Modo ilustrado:** un cuento puede usar imágenes pintadas (por ejemplo, con Gemini) en lugar de los dibujos hechos con código. `stories/<nombre>/ilustrado/` guarda las imágenes y `plan.json`, donde va la cámara de cada plano, los fundidos y los efectos: polvo de luz, estrellas que titilan, neblina, pétalos y resplandor. `tools/render_ilustrado.py` lo anima con los mismos tiempos de la narración. `hacer_video.py` usa este modo solo si encuentra `plan.json`; con `--dibujado` vuelve al motor de código.
- «El huerfanito» tiene su versión ilustrada: 13 escenas y una hoja de personajes, con los prompts en `PROMPTS.md`.

## 2026-12-11 — v1.5
- **Primer cuento ecuatoriano: «El huerfanito» de Pablo Palacio** (Loja, dominio público). `python tools/hacer_video.py huerfanito`.
  - Personajes nuevos: Juanito a los tres años, Juanito a los quince (con su corona de rosas blancas) y su madre, con poncho, chalina y anaco.
  - Escenarios nuevos: la casita de campo en un valle andino con chacras y eucaliptos, el sendero, la loma y el cementerio con la vieja iglesia, cruces y cipreses.
  - Dos luces nuevas: `ocaso` (cielo rojo) y `alba` (amanecer con neblina).
  - Música original en re menor, con campana de iglesia, grillos y perros a lo lejos (`audio/sonido_huerfanito.py`).
- **Varios cuentos en el mismo proyecto:** cada cuento tiene su carpeta `src/videos/<nombre>/` y usa el motor de `src/videos/cuento/` sin copiarlo; `mix.py` usa `audio/sonido_<nombre>.py` si existe.

## 2026-12-08 — v1.4
- **Publicar en todas las redes con un comando:** `tools/publicar.py`, o `--publicar` en `hacer_video.py`.
  - YouTube Shorts, el Reel de la Página de Facebook y el Reel de Instagram se publican por API, con el video subido directo desde el PC.
  - TikTok queda preparado para el último clic: su API solo publica en privado sin auditoría.
- `tools/subir_meta.py` con `--configurar`: canjea por un token de Página que no caduca y lo guarda fuera del proyecto.
- `tools/textos.py`: títulos, descripciones y hashtags por plataforma, con el **crédito al autor** de `stories/<nombre>/publicar.json`.
- Guía `references/PUBLICAR.md`.

## 2026-12-08 — v1.3
- **Se quita el estilo Picasso:** el proyecto queda con anime retro y Van Gogh. Se borran las facetas cubistas, la cara cubista y su paleta.
- **Subida a YouTube Shorts** (`tools/subir_youtube.py`, o `--subir` en `hacer_video.py`): API oficial con OAuth, privado por defecto, `--programar` en hora de Ecuador, `--para-ninos`/`--no-para-ninos` obligatorio, miniatura opcional y `--canal` para ver estadísticas. Guía en `references/YOUTUBE.md`.

## 2026-12-08 — v1.2
- **Van Gogh más pictórico:** pintura por capas con pinceles de tres tamaños (Hertzmann 1998). Trazos curvos largos que siguen los contornos y se cortan donde cambia el color; detalle fino solo donde hace falta. Encima van las rayitas cortas que vibran, característica del estilo.
- **Subtítulos palabra por palabra** (`--subtitulos`): páginas cortas, palabra activa resaltada con rebote, con un diseño propio para cada estilo.
- **`hacer_video.py` más robusto:** si falla la voz gratis, reutiliza la narración anterior o sigue sin voz en vez de abortar.
- La vista previa (`stills.mjs`) acepta `SUBS=1` para ver los subtítulos.

## 2026-12-06 — v1.1
- Estilos Van Gogh y Picasso, comando único `hacer_video.py` y arreglos para Windows (`npm.cmd`, Chrome de Remotion, `--concurrency 3`).

## 2026-12-06 — v1.0
- Motor de anime retro (Canvas2D + Remotion), cuento de ejemplo "El frasco del viento", música y efectos sintetizados.
