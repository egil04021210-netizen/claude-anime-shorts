# Piezas comunes del motor de Blender: materiales anime (cel), contorno y formas suaves.
# Todo con código. Se importa desde los demás scripts de esta carpeta.
import bpy, bmesh, math, os, sys
from mathutils import Vector

AQUI = os.path.dirname(os.path.abspath(__file__))


def salida(defecto):
    """ruta de salida: lo que va después de '--' en la línea de comandos"""
    return sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 1 else defecto


def escena_nueva():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global LINEA
    LINEA = None
    return bpy.context.scene


def hexc(h, a=1.0):
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x ** 2.2 for x in c] + [a]


# ---------------------------------------------------------------- materiales
def _cel(nt, col_socket_or_rgba, shade):
    """devuelve el nodo de salida (color) del sombreado cel: luz difusa -> 2 tonos (+ brillo) x color"""
    n, l = nt.nodes, nt.links
    dif = n.new("ShaderNodeBsdfDiffuse"); s2r = n.new("ShaderNodeShaderToRGB")
    ramp = n.new("ShaderNodeValToRGB"); ramp.color_ramp.interpolation = "CONSTANT"
    e = ramp.color_ramp.elements; e[0].position = 0; e[0].color = (shade, shade * 0.92, shade * 1.06, 1)
    e[1].position = 0.35; e[1].color = (1, 1, 1, 1)
    hi = ramp.color_ramp.elements.new(0.92); hi.color = (1.1, 1.08, 1.05, 1)
    mul = n.new("ShaderNodeMix"); mul.data_type = "RGBA"; mul.blend_type = "MULTIPLY"; mul.inputs[0].default_value = 1
    if isinstance(col_socket_or_rgba, (list, tuple)): mul.inputs[6].default_value = col_socket_or_rgba
    else: l.new(col_socket_or_rgba, mul.inputs[6])
    l.new(dif.outputs[0], s2r.inputs[0]); l.new(s2r.outputs[0], ramp.inputs[0]); l.new(ramp.outputs[0], mul.inputs[7])
    return mul.outputs[2]


def toon(name, col, shade=0.6):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(_cel(nt, hexc(col), shade), em.inputs[0]); nt.links.new(em.outputs[0], out.inputs[0])
    return m


def toon_con_textura(name, col, img_path, shade=0.7, uv="frente"):
    """piel con la cara pintada encima (ojos, cejas, boca): la textura NO se oscurece con la sombra (ojos siempre vivos)"""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; n, l = nt.nodes, nt.links; n.clear()
    out = n.new("ShaderNodeOutputMaterial"); em = n.new("ShaderNodeEmission")
    tex = n.new("ShaderNodeTexImage"); tex.image = bpy.data.images.load(img_path); tex.extension = "CLIP"
    tex.interpolation = "Cubic"
    uvn = n.new("ShaderNodeUVMap"); uvn.uv_map = uv; l.new(uvn.outputs[0], tex.inputs[0])
    shaded = _cel(nt, hexc(col), shade)
    # las partes oscuras de la textura (pestañas, boca) se sombrean un poco; los blancos no
    mix = n.new("ShaderNodeMix"); mix.data_type = "RGBA"
    l.new(tex.outputs["Alpha"], mix.inputs[0]); l.new(shaded, mix.inputs[6]); l.new(tex.outputs["Color"], mix.inputs[7])
    l.new(mix.outputs[2], em.inputs[0]); l.new(em.outputs[0], out.inputs[0])
    return m


LINEA = None
def linea():
    """material del contorno: oscuro, solo por detrás (casco invertido) y sin proyectar sombra"""
    global LINEA
    if LINEA: return LINEA
    m = bpy.data.materials.new("linea"); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links; n.clear()
    o = n.new("ShaderNodeOutputMaterial"); e = n.new("ShaderNodeEmission"); e.inputs[0].default_value = hexc("#2a1c24")
    t = n.new("ShaderNodeBsdfTransparent"); lp = n.new("ShaderNodeLightPath"); mx = n.new("ShaderNodeMixShader")
    l.new(lp.outputs["Is Shadow Ray"], mx.inputs[0]); l.new(e.outputs[0], mx.inputs[1]); l.new(t.outputs[0], mx.inputs[2])
    l.new(mx.outputs[0], o.inputs[0])
    if hasattr(m, "use_transparent_shadow"): m.use_transparent_shadow = True
    if hasattr(m, "surface_render_method"): m.surface_render_method = "DITHERED"
    m.use_backface_culling = True
    LINEA = m
    return m


def contorno(ob, w=0.006):
    ob.data.materials.append(linea())
    so = ob.modifiers.new("contorno", "SOLIDIFY"); so.thickness = -w; so.offset = 1
    so.use_flip_normals = True; so.material_offset = len(ob.data.materials) - 1; so.use_rim = False


def suave(ob, lv=2):
    ob.modifiers.new("sub", "SUBSURF").levels = lv
    for p in ob.data.polygons: p.use_smooth = True


def nuevo(name, bm, mat, sub=2, line=0.006):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat)
    if sub: suave(ob, sub)
    if line: contorno(ob, line)
    return ob


def esfera(name, c, r, mat, sub=2, line=0.005, deform=None, seg=24):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1)
    for v in bm.verts:
        x, y, z = v.co; x *= r[0]; y *= r[1]; z *= r[2]
        if deform: x, y, z = deform(x, y, z)
        v.co = Vector((x, y, z)) + Vector(c)
    return nuevo(name, bm, mat, sub, line)


def tubo(name, pts, radios, mat, line=0.006, n=12, plano=None, aplana=1.0):
    """tubo suave que pasa por los puntos. plano(p) -> normal: si se da, la sección se aplana contra esa normal
    (aplana < 1), útil para mechones de pelo pegados a la cabeza."""
    bm = bmesh.new(); rings = []
    P = [Vector(p) for p in pts]
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        if plano:
            nrm = plano(p); a = t.cross(nrm).normalized(); b = a.cross(t).normalized()
        else:
            a = t.cross(Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))).normalized(); b = t.cross(a)
        rings.append([bm.verts.new(p + (a * math.cos(k / n * 6.2832) + b * math.sin(k / n * 6.2832) * aplana) * radios[i]) for k in range(n)])
    for i in range(len(rings) - 1):
        for k in range(n):
            bm.faces.new((rings[i][k], rings[i][(k + 1) % n], rings[i + 1][(k + 1) % n], rings[i + 1][k]))
    for ring, end in ((rings[0], P[0]), (rings[-1], P[-1])):
        c = bm.verts.new(end)
        for k in range(n):
            try: bm.faces.new((ring[k], ring[(k + 1) % n], c) if ring is rings[-1] else (ring[(k + 1) % n], ring[k], c))
            except ValueError: pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return nuevo(name, bm, mat, 1, line)


# ---------------------------------------------------------------- luz, mundo y cámara
def mundo(cielo="#dfe8ee", ambiente="#c8d4e8", fuerza=0.18):
    """la cámara ve el color de cielo; la luz ambiente que reciben los objetos es tenue (para que el cel tenga sombra)"""
    sc = bpy.context.scene
    w = bpy.data.worlds.new("mundo"); sc.world = w; w.use_nodes = True
    wn = w.node_tree.nodes; wl = w.node_tree.links
    bgc = wn["Background"]; bgc.inputs[0].default_value = hexc(cielo); bgc.inputs[1].default_value = 1.0
    amb = wn.new("ShaderNodeBackground"); amb.inputs[0].default_value = hexc(ambiente); amb.inputs[1].default_value = fuerza
    lp = wn.new("ShaderNodeLightPath"); mx = wn.new("ShaderNodeMixShader")
    wl.new(lp.outputs["Is Camera Ray"], mx.inputs[0]); wl.new(amb.outputs[0], mx.inputs[1]); wl.new(bgc.outputs[0], mx.inputs[2])
    wl.new(mx.outputs[0], wn["World Output"].inputs[0])


def sol(rot=(50, -10, -35), energia=2.2):
    sc = bpy.context.scene
    s = bpy.data.lights.new("sol", "SUN"); s.energy = energia
    o = bpy.data.objects.new("sol", s); sc.collection.objects.link(o)
    o.rotation_euler = tuple(math.radians(a) for a in rot)
    return o


def camara(loc, rot, lente=50):
    sc = bpy.context.scene
    c = bpy.data.cameras.new("cam"); c.lens = lente
    o = bpy.data.objects.new("cam", c); sc.collection.objects.link(o); sc.camera = o
    o.location = loc; o.rotation_euler = tuple(math.radians(a) for a in rot)
    return o


def render(path, w=1200, h=1000, muestras=16):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"; sc.eevee.taa_render_samples = muestras
    sc.render.resolution_x = w; sc.render.resolution_y = h
    sc.view_settings.view_transform = "Standard"
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
