# Fondos pintados (`paint.ts`, `brush.ts`, `scenes.ts`)

## Pintores disponibles
| Función | Qué pinta | Parámetros clave |
|---|---|---|
| `sky(ctx, L, rect, horizonte)` | degradado + pinceladas horizontales | horizonte en coordenadas del mundo |
| `sunDisc(ctx, L, x, y, r, noche?)` | sol con halo / luna con cráteres | |
| `stars(ctx, rect, abajo)` | 420 estrellas, algunas en cruz | |
| `cumulus(ctx, L, cx, baseY, w, h, seed)` | cúmulo: sombra → medio → luz hacia el sol + borde | w 300-760, h 110-460 |
| `streaks(ctx, L, y, W, n, seed)` | nubes alargadas (atardecer y noche) | |
| `mountains(ctx, L, W, base, amp, seed)` | cordillera con caras en sombra y bruma al pie | dos pasadas: lejana más clara |
| `hill(ctx, L, W, abajo, cresta(x), seed, {flowers, dark, tex})` | colina con pinceladas de hierba y luz en la cresta | |
| `tree(ctx, L, x, suelo, tamaño, seed)` | árbol viejo: tronco torcido + 24 macizos | tamaño = radio de copa |
| `clump / bush` | macizo de follaje / arbusto | |
| `cottage(ctx, L, x, suelo, w, h, seed, {roof, side, night, flowers})` | casita de yeso con tejado, contraventanas, chimenea | `night` enciende ventanas |
| `windmillTower` + `sails(…, ángulo)` | molino (las aspas son dinámicas) | |
| `path`, `fence`, `laundry` | camino, cerca, ropa tendida (dinámica) | |

## Reglas de composición
- Mínimo 4 profundidades por escena (cielo, lejos, medio, cerca). El paralaje es lo que hace "cine".
- Cada capa pinta en coordenadas de SU plano y su `rect` debe cubrir el encuadre en el peor caso: `y_max ≥ cam.y·p + 960/zp`.
- El horizonte va en el tercio inferior en los planos de mundo y bajo en los de cielo: el cielo ocupa el 55-70 % del cuadro.
- Las casas y los árboles que se repiten entre escenas usan la MISMA semilla, así el árbol de la colina es reconocible desde el pueblo.
- La hierba de primer plano (dinámica, `FX.grass`) da escala. En primeros planos ocúltala con `hide`.

## Rendimiento
- Las capas estáticas se pintan una vez por (escena, luz, resolución, blur) y se cachean (28 entradas). Pintar una capa grande tarda 0,2-1 s; dibujarla después, ~1 ms.
- La profundidad de campo es la capa cacheada ya desenfocada: no cuesta nada por fotograma.
