# Cambios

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
