# Cámara y movimiento (`camera.ts`, `story.ts`)

## Cámara multiplano
- `screen = (mundo − cam·p) · zp + centro`, con `zp = cam.z ^ p`. El cielo (p 0,05-0,1) casi no se mueve y la hierba de primer plano (p 1,0-1,2) se mueve más que el personaje.
- `aim(p, wx, wy, zp, sx, sy)` coloca el punto del mundo (wx, wy) en el offset de pantalla (sx, sy) con zoom de plano zp. Así se encuadran los primeros planos: la cara de Lía en zp 2,5-3,1 con sy = 100-140.

## Tipos de plano usados en el ejemplo
| Plano | Cámara | Duración |
|---|---|---|
| Gancho: tilt del cielo al valle | y −1250 → 40, z 1 → 1,08, smooth en el 78 % del plano | 6 s |
| Paneo del pueblo | x −330 → 300, lineal | 6 s |
| Primer plano emocional | zp 2,5 → 3,0, blur 4-9 px en el fondo | 6 s |
| Seguimiento del viaje | x −520 → 260, lineal, personaje en p 0,85 | 8 s |
| Soledad | general, personaje a 0,26 de escala, push mínimo | 4 s |
| Magia | primer plano → zoom-out a zp 1,6 con `ease: "out"`, kick de 8 f, flash de 8 f | 7 s |
| Cierre | push-in lento z 1 → 1,22 y fadeOut de 40 f | 8,5 s |

## Reglas
- Cada evento hablado va en `W("palabra")`. Las reacciones visuales caen 0-8 fotogramas ANTES de su palabra.
- Corte directo dentro del mismo lugar; `xfade` de 18-24 f al cambiar de lugar o de hora.
- Ningún plano se queda quieto: `camAt` añade un push del 0,025 % por fotograma.
- Las sacudidas (`kicks`) cambian de signo en cada fotograma y decaen en 8 f, con amplitud de 14 px.
