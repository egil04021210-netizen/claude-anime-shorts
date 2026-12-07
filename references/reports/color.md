# Color: paletas por luz (fuente de verdad: `proyecto/src/videos/cuento/look.ts`)

| Clave | day | tarde | golden | night |
|---|---|---|---|---|
| skyTop → skyMid → horizonte | #2f6fc4 → #5a9be0 → #cfe6f2 | #3d6db8 → #7ea9dc → #f3dcc0 | #4a4f98 → #d98a7a → #ffd395 | #0b1533 → #1d3266 → #3f5d8f |
| nube luz / medio / sombra | #fffbf1 / #e9eef6 / #a7b4d3 | #fff1dc / #f0dccd / #a59ac0 | #ffc98d / #e79a86 / #7d6597 | #6f86b6 / #4a5f91 / #2a3866 |
| colina luz / medio / sombra | #9ccb5a / #6fae4b / #3f7d47 | #b3c95a / #7ea64a / #4a6e4c | #c9b45a / #8c8e50 / #4e4e6a | #3d6a72 / #2c5160 / #1b3349 |
| sombra cel (multiplica) | #b5a9d6 | #b39cc8 | #9a7fb8 | #5d6597 |
| luz cel (multiplica) | #fff6e6 | #fff0d8 | #ffd9a8 | #c8d6f0 |
| línea de personaje | #3a2723 | #3b2622 | #3a2228 | #1f1a2e |
| gradación lift / gain / sat | #14203a / #fffaf0 / 1.04 | #1c1c38 / #fff3e0 / 1.05 | #2a1638 / #ffe9cf / 1.08 | #0a1030 / #e8eeff / 0.96 |
| halación / viñeta | 0.18 / 0.22 | 0.25 / 0.25 | 0.38 / 0.30 | 0.30 / 0.38 |

## Reglas
- Las sombras SIEMPRE tiran a lila o azul (nunca a gris ni marrón). Las luces SIEMPRE tiran a crema.
- El negro puro no existe: el valor más oscuro de la línea es #1f1a2e (noche).
- Para cambiar el humor del cuento cambia la luz del plano y no los colores sueltos: la luz re-colorea todo junto.
- Para una paleta nueva (por ejemplo "otoño"), añade una entrada a `LOOKS` copiando la más parecida y moviendo el tono de los verdes hacia ocre y rojo. Las sombras se mantienen lila.
