# Prueba: Juanito (15 años) en Blender, todo con código. Sombreado anime (cel) + contorno de "casco invertido".
import bpy, bmesh, math, sys
from mathutils import Vector, Matrix

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "/tmp/juanito.png"

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def hexc(h, a=1.0):
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x ** 2.2 for x in c] + [a]

# ---------------------------------------------------------------- materiales
def toon(name, col, shade=0.55):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; n = nt.nodes; l = nt.links; n.clear()
    out = n.new("ShaderNodeOutputMaterial")
    dif = n.new("ShaderNodeBsdfDiffuse")
    s2r = n.new("ShaderNodeShaderToRGB")
    ramp = n.new("ShaderNodeValToRGB"); ramp.color_ramp.interpolation = "CONSTANT"
    e = ramp.color_ramp.elements; e[0].position = 0; e[0].color = (shade, shade * 0.93, shade * 1.05, 1)
    e[1].position = 0.35; e[1].color = (1, 1, 1, 1)
    hi = ramp.color_ramp.elements.new(0.9); hi.color = (1.12, 1.1, 1.06, 1)
    mul = n.new("ShaderNodeMix"); mul.data_type = "RGBA"; mul.blend_type = "MULTIPLY"; mul.inputs[0].default_value = 1
    mul.inputs[6].default_value = hexc(col)
    em = n.new("ShaderNodeEmission")
    l.new(dif.outputs[0], s2r.inputs[0]); l.new(s2r.outputs[0], ramp.inputs[0])
    l.new(ramp.outputs[0], mul.inputs[7]); l.new(mul.outputs[2], em.inputs[0]); l.new(em.outputs[0], out.inputs[0])
    return m

LINEA = bpy.data.materials.new("linea"); LINEA.use_nodes = True
_n = LINEA.node_tree.nodes; _n.clear()
_o = _n.new("ShaderNodeOutputMaterial"); _e = _n.new("ShaderNodeEmission"); _e.inputs[0].default_value = hexc("#2a1c24")
_t = _n.new("ShaderNodeBsdfTransparent"); _lp = _n.new("ShaderNodeLightPath"); _mx = _n.new("ShaderNodeMixShader")
LINEA.node_tree.links.new(_lp.outputs["Is Shadow Ray"], _mx.inputs[0])          # el contorno no proyecta sombra
LINEA.node_tree.links.new(_e.outputs[0], _mx.inputs[1]); LINEA.node_tree.links.new(_t.outputs[0], _mx.inputs[2])
LINEA.node_tree.links.new(_mx.outputs[0], _o.inputs[0])
if hasattr(LINEA, "use_transparent_shadow"): LINEA.use_transparent_shadow = True
if hasattr(LINEA, "surface_render_method"): LINEA.surface_render_method = "DITHERED"
LINEA.use_backface_culling = True

def contorno(ob, w=0.006):
    ob.data.materials.append(LINEA)
    so = ob.modifiers.new("contorno", "SOLIDIFY"); so.thickness = -w; so.offset = 1
    so.use_flip_normals = True; so.material_offset = len(ob.data.materials) - 1; so.use_rim = False

def suave(ob, lv=2):
    ob.modifiers.new("sub", "SUBSURF").levels = lv
    for p in ob.data.polygons: p.use_smooth = True

def nuevo(name, bm, mat, sub=2, line=0.006):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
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

def tubo(name, pts, radios, mat, line=0.006, n=12):
    """tubo suave que pasa por los puntos (brazos, piernas, mechones)"""
    bm = bmesh.new(); rings = []
    P = [Vector(p) for p in pts]
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        a = t.cross(Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))).normalized(); b = t.cross(a)
        rings.append([bm.verts.new(p + (a * math.cos(k / n * 6.2832) + b * math.sin(k / n * 6.2832)) * radios[i]) for k in range(n)])
    for i in range(len(rings) - 1):
        for k in range(n):
            bm.faces.new((rings[i][k], rings[i][(k + 1) % n], rings[i + 1][(k + 1) % n], rings[i + 1][k]))
    for ring, end in ((rings[0], P[0]), (rings[-1], P[-1])):  # tapas redondas
        c = bm.verts.new(end)
        for k in range(n): 
            try: bm.faces.new((ring[k], ring[(k + 1) % n], c) if ring is rings[-1] else (ring[(k + 1) % n], ring[k], c))
            except ValueError: pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return nuevo(name, bm, mat, 1, line)

PIEL = toon("piel", "#f3d3b8", 0.72); PELO = toon("pelo", "#2a2026", 0.5)
CAMISA = toon("camisa", "#f7f1e3", 0.7); PONCHO = toon("poncho", "#b8343a", 0.55)
PANT = toon("pantalon", "#45383a", 0.6); ALP = toon("alpargata", "#efe6d2", 0.7)
FRANJA = toon("franja", "#e8b64a", 0.6)
BLANCO = toon("blanco", "#ffffff", 0.85); IRIS = toon("iris", "#4a2e24", 0.7); NEGRO = toon("negro", "#1c1418", 1)

# ---------------------------------------------------------------- personaje
def juanito(ox, rotz, kneel=False):
    objs = []
    H = 1.62; hh = H / 6.0                     # alto y alto de cabeza
    drop = 0.36 if kneel else 0.0             # cuánto baja la cadera al sentarse sobre los talones
    hipZ = 0.47 * H - drop; shZ = H - hh - 0.06; neckZ = H - hh + 0.01
    shZ -= drop; neckZ -= drop
    headC = Vector((0, 0, H - hh * 0.5 - drop))
    # cabeza: esfera con barbilla afinada (cara anime)
    def cara(x, y, z):
        if z < 0: k = 1 - 0.42 * (-z / (hh * 0.55)) ** 1.4; x *= k; y *= (1 - 0.18 * (-z / (hh * 0.55)))
        return x, y, z
    objs.append(esfera("cabeza", headC, (hh * 0.42, hh * 0.44, hh * 0.53), PIEL, deform=cara))
    for s in (-1, 1):  # orejas
        objs.append(esfera("oreja", headC + Vector((s * hh * 0.42, 0.01, -hh * 0.05)), (hh * 0.06, hh * 0.04, hh * 0.1), PIEL, 1, 0.003))
    # ojos grandes: esclera, iris, brillo (aplanados sobre la cara)
    for s in (-1, 1):
        e = headC + Vector((s * hh * 0.17, -hh * 0.38, -hh * 0.06))
        objs.append(esfera("esclera", e, (hh * 0.115, hh * 0.03, hh * 0.14), BLANCO, 1, 0.004))
        objs.append(esfera("iris", e + Vector((0, -hh * 0.022, -hh * 0.012)), (hh * 0.085, hh * 0.02, hh * 0.11), IRIS, 1, 0))
        objs.append(esfera("pupila", e + Vector((0, -hh * 0.034, -hh * 0.015)), (hh * 0.035, hh * 0.012, hh * 0.045), NEGRO, 1, 0))
        objs.append(esfera("brillo", e + Vector((s * hh * 0.025, -hh * 0.045, hh * 0.04)), (hh * 0.024, hh * 0.008, hh * 0.026), BLANCO, 0, 0, seg=12))
        objs.append(tubo("ceja", [e + Vector((-s * hh * 0.08, -hh * 0.02, hh * 0.15)), e + Vector((0, -hh * 0.04, hh * 0.18)), e + Vector((s * hh * 0.09, -hh * 0.01, hh * 0.165))], [hh * 0.012] * 3, PELO, 0.0, 6))
    objs.append(tubo("boca", [headC + Vector((-hh * 0.05, -hh * 0.36, -hh * 0.3)), headC + Vector((0, -hh * 0.375, -hh * 0.315)), headC + Vector((hh * 0.05, -hh * 0.36, -hh * 0.3))], [hh * 0.008] * 3, NEGRO, 0.0, 6))
    # pelo: casco + mechones puntiagudos (flequillo y coronilla)
    def casco(x, y, z):
        return x, y, z
    cap = esfera("pelo", headC + Vector((0, 0.005, hh * 0.06)), (hh * 0.46, hh * 0.47, hh * 0.52), PELO, deform=casco)
    # recorta la cara: borra los vértices de adelante-abajo
    me = cap.data; bm = bmesh.new(); bm.from_mesh(me)
    kill = [v for v in bm.verts if (v.co.y - headC.y) < -hh * 0.1 and (v.co.z - headC.z) < hh * 0.18]
    kill += [v for v in bm.verts if (v.co.z - headC.z) < -hh * 0.25]
    bmesh.ops.delete(bm, geom=list(set(kill)), context="VERTS"); bm.to_mesh(me); bm.free()
    cap.modifiers.new("grosor", "SOLIDIFY").thickness = 0.01; cap.modifiers.move(2, 0)
    objs.append(cap)
    import random; R = random.Random(3)
    for i in range(9):  # flequillo
        u = (i / 8 - 0.5)
        base = headC + Vector((u * hh * 0.75, -hh * 0.33 - abs(u) * hh * 0.05 * -1, hh * 0.3))
        tip = base + Vector((u * hh * 0.12 + R.uniform(-0.01, 0.01), -hh * 0.12 + abs(u) * hh * 0.1, -hh * (0.32 - abs(u) * 0.12) + R.uniform(-0.01, 0.01)))
        objs.append(tubo("mechon", [base, (base + tip) / 2 + Vector((0, -hh * 0.03, 0)), tip], [hh * 0.11, hh * 0.075, hh * 0.008], PELO, 0.004, 8))
    for i in range(7):  # puntas de atrás/arriba
        a = i / 7 * 6.28
        base = headC + Vector((math.cos(a) * hh * 0.3, math.sin(a) * hh * 0.25 + hh * 0.08, hh * 0.38))
        tip = base + Vector((math.cos(a) * hh * 0.18, math.sin(a) * hh * 0.18 + hh * 0.08, hh * R.uniform(0.05, 0.16)))
        objs.append(tubo("punta", [base, tip], [hh * 0.1, hh * 0.008], PELO, 0.004, 8))
    # cuello y torso (bajo el poncho)
    objs.append(tubo("cuello", [Vector((0, 0.005, shZ - 0.02)), Vector((0, 0.01, neckZ + 0.04))], [hh * 0.15, hh * 0.14], PIEL, 0.004))
    objs.append(tubo("torso", [Vector((0, 0.01, hipZ - 0.02)), Vector((0, 0.01, shZ - 0.1)), Vector((0, 0.01, shZ - 0.06))], [0.13, 0.14, 0.08], CAMISA, 0.004))
    # poncho: cuadrado de tela "drapeado" sobre los hombros (hombros caídos, cae recto fuera del cuerpo)
    bm = bmesh.new(); NR, NA = 18, 64; verts = {}
    Rt = 0.56                                                  # radio del poncho (tela)
    for i in range(NR + 1):
        for j in range(NA):
            r = 0.02 + (Rt - 0.02) * i / NR; a = j / NA * 6.2832
            xr, yr = math.cos(a) * r, math.sin(a) * r
            sx, sy = 0.21, 0.12                                # hombros: más anchos que profundos
            d = math.hypot(xr / sx, yr / sy)                   # 1 = borde de los hombros
            top = shZ + 0.04 - 0.09 * min(d, 1.0) ** 1.5      # caída del cuello al hombro
            if d <= 1: px, py, pz = xr, yr, top
            else:
                ex = r - r / d                                 # tela que sobra fuera del hombro
                k = (1 + (ex / r) * 0.35) / d
                px, py, pz = xr * k, yr * k, top - ex * (0.9 + 0.15 * abs(math.cos(a)))
            verts[(i, j)] = bm.verts.new((px, py - 0.005, pz))
    for i in range(NR):
        for j in range(NA):
            bm.faces.new([verts[(i, j)], verts[(i + 1, j)], verts[(i + 1, (j + 1) % NA)], verts[(i, (j + 1) % NA)]])
    # franja dorada: anillo cerca del borde
    ring = [verts[(NR - 2, j)].co.copy() + Vector((0, 0, 0)) for j in range(NA)]
    pon = nuevo("poncho", bm, PONCHO, 1, 0.007)
    pon.modifiers.new("tela", "SOLIDIFY").thickness = 0.012; pon.modifiers.move(2, 0)
    objs.append(pon)
    fr = tubo("franja", ring + [ring[0]], [0.008] * (NA + 1), FRANJA, 0.0, 6); objs.append(fr)
    # franja dorada cerca del borde (anillo de tubo siguiendo el borde a cierta altura)
    # brazos: salen bajo el poncho
    for s in (-1, 1):
        S = Vector((s * 0.15, 0.01, shZ - 0.08)); E = Vector((s * 0.2, -0.0, shZ - 0.3)); W = Vector((s * 0.17, -0.06, shZ - 0.52))
        if kneel: E = Vector((s * 0.19, -0.03, shZ - 0.29)); W = Vector((s * 0.13, -0.17, hipZ - 0.02))
        objs.append(tubo("brazo", [S, E, W], [0.042, 0.038, 0.032], CAMISA, 0.005))
        objs.append(esfera("mano", W + Vector((0, -0.01, -0.045)), (0.03, 0.022, 0.05), PIEL, 1, 0.004))
    # piernas y alpargatas
    for s in (-1, 1):
        Hh = Vector((s * 0.08, 0.01, hipZ))
        if not kneel:
            K = Vector((s * 0.085, 0.0, hipZ * 0.52)); A = Vector((s * 0.09, 0.02, 0.07))
            objs.append(tubo("pierna", [Hh, K, A], [0.088, 0.07, 0.056], PANT, 0.006))
            objs.append(esfera("pie", A + Vector((0, -0.05, -0.045)), (0.05, 0.11, 0.035), ALP, 1, 0.005))
        else:  # sobre los talones: muslo hacia adelante, espinilla bajo el muslo
            K = Vector((s * 0.1, -0.4, 0.07)); A = Vector((s * 0.09, 0.05, 0.06))
            objs.append(tubo("muslo", [Hh, (Hh + K) / 2 + Vector((0, 0, 0.02)), K], [0.08, 0.075, 0.06], PANT, 0.006))
            objs.append(tubo("espinilla", [K, A], [0.058, 0.048], PANT, 0.006))
            objs.append(esfera("pie", A + Vector((0, 0.07, 0)), (0.045, 0.1, 0.03), ALP, 1, 0.005))
    # agrupar y colocar
    root = bpy.data.objects.new("juanito", None); sc.collection.objects.link(root)
    for o in objs: o.parent = root
    root.location = (ox, 0, 0); root.rotation_euler = (0, 0, rotz)
    return root

juanito(-0.5, math.radians(-20))
juanito(0.55, math.radians(35), kneel=True)

# piso, luz, cámara
bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, 0))
piso = bpy.context.object; piso.data.materials.append(toon("piso", "#cfe0c8", 0.8))
sun = bpy.data.lights.new("sol", "SUN"); sun.energy = 2.2
so = bpy.data.objects.new("sol", sun); sc.collection.objects.link(so); so.rotation_euler = (math.radians(50), math.radians(-10), math.radians(-35))
w = bpy.data.worlds.new("mundo"); sc.world = w; w.use_nodes = True
wn = w.node_tree.nodes; wl = w.node_tree.links
bgc = wn["Background"]; bgc.inputs[0].default_value = hexc("#dfe8ee"); bgc.inputs[1].default_value = 1.0      # lo que ve la cámara
amb = wn.new("ShaderNodeBackground"); amb.inputs[0].default_value = hexc("#c8d4e8"); amb.inputs[1].default_value = 0.18  # luz ambiente tenue
lp = wn.new("ShaderNodeLightPath"); mx = wn.new("ShaderNodeMixShader")
wl.new(lp.outputs["Is Camera Ray"], mx.inputs[0]); wl.new(amb.outputs[0], mx.inputs[1]); wl.new(bgc.outputs[0], mx.inputs[2])
wl.new(mx.outputs[0], wn["World Output"].inputs[0])
cam = bpy.data.cameras.new("cam"); cam.lens = 50
co = bpy.data.objects.new("cam", cam); sc.collection.objects.link(co); sc.camera = co
co.location = (0.0, -3.6, 1.0); co.rotation_euler = (math.radians(87), 0, 0)
sc.render.engine = "BLENDER_EEVEE"
sc.eevee.taa_render_samples = 16
sc.render.resolution_x = 1200; sc.render.resolution_y = 1000
sc.view_settings.view_transform = "Standard"
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
