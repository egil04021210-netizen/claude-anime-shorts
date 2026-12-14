# Motor 3D en Blender (en construcción)

Personajes y escenas en 3D hechos **solo con código** (Python de Blender), con aspecto anime: sombreado cel de dos tonos, contorno negro y caras pintadas con código. La fábrica 2D (`src/personajes`) sigue haciendo los videos publicados mientras este motor madura.

## Cómo probar
En el PC, con Blender 5.2 instalado:
```
blender --background --python blender/caras_demo.py -- out/blender/caras.png
blender --background --python blender/juanito.py -- out/blender/juanito.png
```
También funciona con `python blender/caras_demo.py -- salida.png` si está instalado el módulo `bpy` (`pip install bpy`).

## Archivos
- `comun.py`: materiales anime (cel con *Shader to RGB*), contorno de casco invertido que no proyecta sombra, esferas y tubos suaves, mundo, sol, cámara y render.
- `cara.py`: cabeza anime. La cara (ojos, cejas, nariz, boca, rubor, lágrimas) se pinta con numpy en una textura y se proyecta de frente, así los ojos quedan dentro de la cara. Gestos: `neutral`, `sonrisa`, `triste`, `llora`, `cerrados`, `sorpresa`. Pelo en mechones con volumen.
- `caras_demo.py`: hoja con los seis gestos.
- `juanito.py`: primera prueba de cuerpo (de pie y sobre los talones, poncho drapeado). Se rehará con la fábrica 3D.

## Hoja de ruta
1. ✅ **Cara anime**: ojos integrados, pelo con volumen, gestos (13/12/2026).
2. ⬜ **Cuerpo y ropa**: cadera, manos con dedos, piernas con forma; poncho, chalina, anaco con faja, sombrero de paño (según `referencias/guia_cuerpos.jpg`).
3. ⬜ **Fábrica 3D** (`fabrica.py`): un personaje se describe en una llamada (edad, sexo, pelo, ropa, accesorios).
4. ⬜ **Esqueleto y animación**: caminar, arrodillarse, brazos arriba, parpadear, respirar.
5. ⬜ **Escenarios**: casa andina, iglesia, cementerio, cerros de Loja; cielo y luz de cada hora.
6. ⬜ **`hacer_video.py --blender`**: el mismo comando renderiza en el Blender del PC y une la narración y la música.
