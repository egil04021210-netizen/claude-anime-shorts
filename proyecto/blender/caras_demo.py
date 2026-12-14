# Etapa 1 del motor 3D: hoja de caras anime (gestos) hecha solo con código.
#   blender --background --python caras_demo.py -- caras.png      (o: python caras_demo.py -- caras.png con el módulo bpy)
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
import comun as C, cara

OUT = C.salida("/tmp/caras.png")
C.escena_nueva()
hh = 0.27
gestos = ["neutral", "sonrisa", "triste", "llora", "cerrados", "sorpresa"]
for i, g in enumerate(gestos):
    x = (i - 2.5) * 0.38
    objs = cara.cabeza((0, 0, 0), hh, g, nombre=f"c{i}", semilla=i + 1)
    root = bpy.data.objects.new(f"r{i}", None); bpy.context.scene.collection.objects.link(root)
    for o in objs: o.parent = root
    root.location = (x, 0, 1.0); root.rotation_euler = (0, 0, math.radians(-18 if i % 2 else 12))
    # cuello y hombros sencillos para dar contexto
    C.tubo("cuello", [Vector((x, 0.01, 1.0 - hh * 0.75)), Vector((x, 0.01, 1.0 - hh * 0.42))], [hh * 0.14, hh * 0.13], C.toon("cuello", "#f3d3b8", 0.72), 0.004)
    C.esfera("hombros", (x, 0.02, 1.0 - hh * 0.95), (hh * 0.55, hh * 0.3, hh * 0.25), C.toon("poncho", "#b8343a", 0.55), 2, 0.006)
C.mundo("#e6ece8")
C.sol((74, 0, -20), 2.4)
C.camara((0, -3.1, 0.98), (90, 0, 0), 50)
C.render(OUT, 1600, 640, 16)
