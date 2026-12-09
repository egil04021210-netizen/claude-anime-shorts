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

## Cómo pinta el estilo Van Gogh (desde v1.2)
1. **Pintura por capas (Hertzmann, SIGGRAPH 98):**
   - Primero un pincel grande que cubre todo, después pinceles medianos y pequeños, pero SOLO donde el lienzo todavía difiere del modelo, que se desenfoca al tamaño de cada pincel (umbral `T = 22`).
   - Los trazos son curvas largas que siguen los contornos y terminan cuando el color del modelo se aleja del color del trazo, con un filtro de curvatura de 0,35.
   - Resultado: trazos anchos en el cielo y los campos, y finos solo en bordes y detalles.
2. **Rayitas cortas encima:** la firma del estilo. Siguen el mismo flujo y los vórtices, con un brillo que varía ±13 % para que vibren, y se saltan los bordes.
3. **Estructura fija:** vórtices y espirales, estrellas con halos y contornos ultramar.

## Parámetros para ajustar
- **Van Gogh** (`vangogh()`):
  - Pinceles `radii`: cielo [15, 8, 4,5] y resto [12, 6,5, 3,5].
  - Umbral `T`: más bajo = más detalle y más trazos finos.
  - Largo máximo del trazo: `maxLen`, 14 pasos en el cielo y 9 en el resto.
  - Rayitas finales: espaciado `sp` 9-9,5, largo 22 o 15.
  - Más remolinos: sube `n` de vórtices o el factor de las bandas espirales.
- **Picasso** (`picasso()`):
  - Tamaño mínimo y máximo de faceta: `Amin` (46 px) y `Amax` (330 px cielo, 230 px resto). Más grande = planos más amplios y escena más legible.
  - El umbral de varianza 0,014 decide cuándo se corta una faceta. La escena original se ve debajo con las facetas al 80 % de opacidad.
- **Personajes:** `CHARS` en `style.ts` (grosor de línea, modo de sombra, cara y colores de vestuario).

## Costos
- La primera vez que una escena aparece, estilizarla tarda unos 2-5 s por capa (Van Gogh pinta tres capas de pinceles más las rayitas). Después queda en caché.
- El cielo de Van Gogh hierve con 3 variantes: triplica la memoria de esa capa, y por eso el caché guarda 30 capas.
- Un render HD con 2 núcleos tarda unos 9 min (anime 7 min).
