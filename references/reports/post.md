# Post de película (`post.ts`)

Orden fijo, todo escalado por alto/1920:
1. **Gate weave:** desplazamiento suave por ruido, ±0,7 px en x y ±1 px en y.
2. **Gradación:** `saturate(sat) contrast(1.03)`, luego `screen` con el color `lift` al 55 % (levanta las sombras hacia azul o violeta) y `multiply` con `gain` (calienta las luces).
3. **Halación:** copia a 1/6 de tamaño con `brightness(.95) contrast(2.6) saturate(1.3) blur(5px)`, teñida de #ffcfa0 y sumada en `screen` × halación de la luz.
4. **Viñeta** radial desde el 25 % hasta el 75 % del alto, un poco más fría en los bordes.
5. **Grano:** 6 tiles de 384 px de ruido gaussiano, `overlay` al 7 % y desplazamiento aleatorio en cada fotograma.
6. **Flash** (blanco cálido, 55 % → 0 en 8 f) y **fade** a azul muy oscuro.

## Ajustes
- Más "VHS/TV": grano 0,1, halación ×1,3, saturación −0,05 y lift más claro.
- Más "cine limpio": grano 0,04 y weave 0,5.
- No subas el grano por encima de 0,12: las plataformas lo convierten en papilla y el archivo crece mucho.
