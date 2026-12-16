# Cuentos genéricos: `escenas.json`

Un cuento nuevo **no necesita código**: basta con dos archivos en `proyecto/stories/<nombre>/`.

- `SCRIPT.md`: el guion. **Una línea = una frase = un plano.**
- `escenas.json`: el reparto y un plano por cada línea, en el mismo orden.

Después:
```
python tools/hacer_video.py <nombre> --prueba   # 8 fotos para revisar
python tools/hacer_video.py <nombre>            # el video completo
```
El comando revisa antes de empezar que haya tantos planos como líneas y que cada personaje esté en el reparto, y lo dice en español si algo no cuadra. Ejemplo completo: `stories/flauta/`.

## Estructura
```json
{
  "titulo": "La flauta del pastorcito",
  "estilo": "anime",
  "reparto": {
    "tomas":  { "edad": 9,  "sexo": "h", "pelo": { "estilo": "corto" },
                "ropa": { "poncho": "#b8343a", "ponchoFranja": "#e8b64a", "pantalon": "#3e3438", "calzado": "alpargatas" },
                "accesorios": { "sombrero": "#5a4a40" } },
    "abuela": { "edad": 70, "sexo": "m", "pelo": { "estilo": "trenza", "lado": 1, "color": "#d8d6d2" },
                "ropa": { "chalina": "#6a4a8a", "anaco": "#1f1d2a", "faja": "#c0504a", "calzado": "alpargatas" } }
  },
  "planos": [
    { "lugar": "cerro", "hora": "dia", "encuadre": "general", "camara": "baja",
      "personajes": [ { "quien": "tomas", "x": -0.3, "pose": "camina", "hacia": 1, "gesto": "sonrisa", "objeto": "baston" } ],
      "efectos": ["hojas"] }
  ]
}
```
El reparto usa la misma descripción que la fábrica de personajes (`src/personajes`): `edad`, `sexo` (`h` o `m`), `pelo` (`corto`, `trenza`, `largo`, `mono`; `trenza: true` para hombres con trenza), `ropa` (camisa, poncho, ponchoFranja, ponchoRayas, ponchoBorde, chalina, anaco, faja, pantalon, calzado, mangas) y `accesorios` (sombrero, collar, aretes). La estatura sale sola de la edad.

**Rasgos** (para que dos personajes de la misma edad no salgan iguales):

| Campo | Valores |
|---|---|
| `cara` | `ovalada` (normal), `redonda`, `alargada`, `cuadrada` |
| `ojosForma` | `normales`, `grandes`, `rasgados`, `caidos`, `pequenos` |
| `cejas` | `finas`, `normales`, `gruesas` |
| `nariz` | `punto`, `normal`, `grande` |
| `boca` | `pequena`, `normal`, `ancha` |
| `pecas`, `lunar` | `true` |
| `barba` | `ninguna`, `bigote`, `candado`, `completa` (y `barbaColor`); solo adultos |
| `contextura` | `delgado`, `normal`, `robusto` |
| `estatura` | 0.9 (bajo) a 1.1 (alto), respecto a lo normal para su edad |
| `semilla` | un número; cambia detalles pequeños. Si no se pone, sale de la descripción, así que dos personajes descritos distinto nunca son idénticos |

## Cada plano
| Campo | Valores |
|---|---|
| `lugar` | `casa`, `campo`, `camino`, `pueblo`, `cerro`, `iglesia`, `cementerio` |
| `hora` | `dia`, `manana`, `alba`, `tarde`, `atardecer`, `ocaso`, `noche` |
| `encuadre` | `general` (cuerpo entero y paisaje), `medio` (de las rodillas para arriba), `cerca` (la cara) |
| `camara` | `quieta`, `acerca`, `aleja`, `izquierda`, `derecha`, `sube` (hacia el cielo), `baja` (del cielo al suelo) |
| `niebla` | 0 a 1 |
| `efectos` | `hojas`, `petalos`, `luciernagas`, `notas` (notas musicales) |
| `final` | `true` funde a negro al terminar (el último plano lo hace siempre) |

## Cada personaje dentro del plano
| Campo | Valores |
|---|---|
| `quien` | una clave del reparto |
| `x` | -1 (izquierda) a 1 (derecha) |
| `pose` | `pie`, `camina` (con `hacia`: 1 derecha, -1 izquierda), `sentado`, `talones` (de rodillas sobre los talones), `rodillas` |
| `mira` | `izq`, `der`, `frente`, `arriba`, `abajo` |
| `gesto` | `neutral`, `sonrisa`, `tierno`, `triste`, `llora` (con lágrimas), `perdido`, `sorpresa`, `cerrados` |
| `accion` | `da`, `recibe`, `abraza`, `abraza_rodillas`, `toca_flauta`, `mano_oreja`, `brazos_arriba`, `saluda`, `senala`, `reza`, `cara_en_manos`, `manos_regazo` |
| `objeto` | `flauta`, `farol` (brilla de noche), `baston`, `corona` |
| `habla` | `true` mueve la boca mientras suena su línea |

## Sonido
Sale solo del plan (`audio/sonido_generico.py`):
- **Música:** vals en re mayor; los planos tristes (llora, triste, perdido o de noche) pasan a re menor.
- **Melodía:** flauta si alguien toca la flauta, celesta de noche y caja de música al inicio.
- **Efectos:** pájaros de día, grillos de noche, pasos cuando alguien camina y viento con niebla.

Si un cuento necesita algo que el catálogo no tiene (un lugar, una acción, un objeto), se agrega **al motor** (`src/videos/generico/render.ts`) y queda para todos los cuentos.
