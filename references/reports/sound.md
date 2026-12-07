# Sonido (`proyecto/audio/`)

## Partitura (music.py)
- Vals en Fa mayor, 3/4 a 84 bpm, con un tema propio de 8 compases (los acordes F, Dm, Bb, F, Gm, C, C7, F van en `CH`).
- Instrumentos sintetizados: piano (parciales inarmónicos, dos cuerdas por nota, martillo), cuerdas (4 voces desafinadas con vibrato retardado), flauta, arpa, celesta, caja de música y glockenspiel. Reverb de sala cálida de 2,6 s.
- Una sección por plano, que sigue la emoción:

| Plano | Música |
|---|---|
| Mundo quieto | caja de música sola sobre un pad suave |
| Protagonista | el piano toma el tema |
| Viaje | cuerdas, pizzicato al paso, arpa y flauta |
| Vacío | una nota sostenida |
| Gesto | dos notas de piano |
| Magia | glissando de arpa en la palabra del suspiro, crescendo y tutti en la palabra del cambio |
| Noche | nana de celesta |
| Cierre | piano solo y acorde final con novena |

- Para otro cuento: escribe un tema nuevo de 8 compases en `THEME` y sus acordes en `CH`, y reasigna las secciones a los planos.

## Efectos (sfx.py)
Aire quieto, pájaros (solo de día), pasos cada 8 f mientras camina, cristal, corcho, el suspiro, viento que sigue la curva de la imagen, susurro de hierba, campanitas, grillos y crujidos de molino. Cada evento se lista en `audio/out/cues.md`.

## Mezcla (mix.py)
- La voz no se procesa (solo ganancia).
- Música a -11 LU y efectos a -15 LU respecto a la voz; la música baja 4 dB bajo las palabras.
- Máster a -14 LUFS con pico verdadero de -1 dBTP y la duración exacta de la imagen.
- Sin voz todavía, mezcla solo música y efectos para ver el montaje con sonido.
