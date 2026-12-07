# Estilos (`style.ts`): anime, Van Gogh y Picasso

Un mismo motor y un mismo cuento pueden verse en tres estilos. Se elige con la constante `STYLE` en `story.ts` o al renderizar con `--estilo` (`hacer_video.py`) o `--props='{"style":"vangogh"}'` (Remotion).

Se trata de **estilos de época**, no de copias: nunca se reproduce un cuadro concreto (ni *La noche estrellada* ni ninguna obra de Picasso). Las escenas, los personajes y la composición son siempre del cuento.

## Qué cambia en cada estilo
| | anime | vangogh | picasso |
|---|---|---|---|
| Paletas | `look.ts` (gouache retro) | cobalto y ultramar, amarillo cromo, verdes vivos, sat 1,1-1,14 | ocres, terracota, grises azulados, sat 0,9-0,98; la noche es el "período azul" |
| Capas estáticas | sin cambio | trazos empastados que siguen los contornos, 2-4 vórtices en el cielo, espirales, halos concéntricos en luces y estrellas, contornos ultramar | facetas convexas por cortes rectos según el contenido, color plano tirado a una paleta cubista y dividido en dos tonos, contornos oscuros |
| Cielo vivo | — | el cielo "hierve": 3 variantes de trazos que se alternan cada 4 f; estrellas y vórtices quedan fijos | — |
| Personaje | sombra cel en media luna | media luna + textura de pinceladas, línea ultramar ×1,7 | planos rectos (luz, sombra y una cuña pálida), línea ×2,3, cara cubista |
| Cara | ojos anime | ojos anime sin rubor | un ojo de frente, otro de perfil más alto, nariz de perfil que sale del contorno, boca desplazada |
| Vestuario de Lía | turquesa y rojo | vestido cobalto, pelo cobrizo, lazo amarillo | vestido terracota, pelo negro, lazo azul |
| Post | grano 7 % | lienzo de lino (overlay 16 %), grano 3,5 % | papel (overlay 22 %), sin halación |

## Parámetros para ajustar
- **Van Gogh** (`vangogh()`):
  - Espaciado de trazos: 8 (cielo) y 7 (resto).
  - Largo: 34 y 22; ancho: 9 y 7,5. En los bordes los trazos se acortan hasta un 55 %.
  - Más remolinos: sube `n` de vórtices o el factor de las bandas espirales.
- **Picasso** (`picasso()`):
  - Tamaño mínimo y máximo de faceta: `Amin` (46 px) y `Amax` (330 px cielo, 230 px resto). Más grande = planos más amplios y escena más legible.
  - El umbral de varianza 0,014 decide cuándo se corta una faceta. La escena original se ve debajo con las facetas al 80 % de opacidad.
- **Personajes:** `CHARS` en `style.ts` (grosor de línea, modo de sombra, cara y colores de vestuario).

## Costos
- La primera vez que una escena aparece, estilizarla tarda unos 1-3 s por capa (Van Gogh pinta unas 60-90 mil pinceladas). Después queda en caché.
- El cielo de Van Gogh hierve con 3 variantes: triplica la memoria de esa capa, y por eso el caché guarda 30 capas.
- Un render HD con 2 núcleos tarda unos 9 min (anime 7 min).
