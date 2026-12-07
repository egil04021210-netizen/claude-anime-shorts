# Personajes cel (`cel.ts`)

## Proporciones (unidades de diseño: altura 1000, origen en los pies)
| Parte | Valor |
|---|---|
| Cabeza | ancho 214, alto 236, centro en y = -858 (≈ 4,2 cabezas: niña de ~9 años) |
| Ojos | separación 0,43 del ancho de cabeza, 36x48, iris 66 % del ancho, 2 brillos (grande arriba a la izquierda, pequeño abajo a la derecha) |
| Hombros | x = ±82, y = -742 |
| Brazos | 150 + 140, grosor 40 → 34, manos r 22 |
| Vestido | de -758 a dobladillo -405, dobladillo ±172 (±250 sentada) |
| Piernas | grosor 56, de -430 a 0; calcetines desde la rodilla, botas |

Para un adulto usa ≈ 6-6,5 cabezas (cabeza 150 de alto) y ojos más pequeños (26x32, iris 55 %). Para un anciano, añade arrugas como líneas cortas a lo largo del ojo y una espalda curvada (rota el torso 8-12°).

## Sombreado
- `cel(ctx, L, forma, color, ld, off, lw, rim)`: color iluminado = base × luzCel. La sombra (base × sombraCel) es la forma MENOS la forma desplazada `off` hacia la luz, con un borde duro y un solo tono.
- Desplazamiento de la sombra: 24-34 en cuerpo y cabeza, 10-20 en piezas pequeñas.
- Rim light (golden y night): forma menos forma desplazada en contra de la luz, 7 unidades y 70 % del color rim.
- Pelo: banda de brillo discontinua (trazo de 16 con dash 34/12) recortada a la forma del flequillo.

## Línea
- Grosor en pantalla de 2,0 a 4,2 px a cualquier escala: `lw = clamp(1.6 + 1.6·px, 2, 4.2) / px`.
- El párpado superior es el trazo más grueso (2,6·lw), con un "flick" de pestaña en la esquina exterior.

## Expresiones disponibles
`neutral, smile (ojos ^ ^), determined (cejas hacia dentro, párpado 18 %), surprised (ojos mayores, boca O), tired (párpado 42 %), wonder (brillos ×1,35, boca entreabierta), sad, closed`.

## Animación
- Personajes en dos (cambian cada 2 fotogramas).
- Parpadeo de 4 f cada 2-4,2 s.
- Caminar: 1 ciclo cada 16 f, con rebote del 1,4 % de la altura y balanceo de brazos de ±0,17 rad.
- El viento mueve las puntas del pelo (peso 1 en las puntas y 0 en la coronilla), el dobladillo y los lazos.

## Crear un personaje nuevo
1. Copia `LIA` (paleta) y `drawLia` → `drawNuevo`.
2. Cambia: silueta del pelo (`backHair` y `bangs`), ropa (`dress` y cuello) y paleta. Conserva la línea, el `cel()` y los ojos para que siga siendo de la misma serie.
3. Prueba el personaje en un plano de prueba con 3 luces (day, golden, night) antes de usarlo en la historia.
