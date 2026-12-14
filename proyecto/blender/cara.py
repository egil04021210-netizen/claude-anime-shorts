# Cabeza anime para el motor de Blender, todo con código.
# - La cara (ojos, cejas, nariz, boca, rubor, lágrimas) se PINTA con numpy en una textura y se proyecta de frente
#   sobre la cabeza: así los ojos quedan integrados en la cara (no pegados encima) y siempre se ven vivos.
# - El pelo son mechones con volumen: tubos aplanados contra el cráneo que caen con la gravedad y terminan en punta.
# numpy viene con Blender, así que funciona igual en el Blender de Windows que aquí.
import bpy, bmesh, math, os, tempfile
import numpy as np
from mathutils import Vector
import comun as C

GESTOS = ("neutral", "triste", "llora", "cerrados", "sonrisa", "sorpresa")


# ---------------------------------------------------------------- pintor 2D con distancias (antialias suave)
class Lienzo:
    def __init__(self, n=1024):
        self.n = n
        v, u = np.mgrid[0:n, 0:n]
        self.U = (u + 0.5) / n; self.V = 1 - (v + 0.5) / n          # u a la derecha, v hacia arriba
        self.rgba = np.zeros((n, n, 4), np.float32)
        self.px = 1.0 / n

    def cob(self, d, suave=1.2):
        return np.clip(0.5 - d / (self.px * suave), 0, 1)

    def capa(self, cov, col, a=1.0):
        """pinta 'col' con cobertura cov (0..1) encima de lo que hay"""
        c = np.array(col[:3], np.float32); al = (cov * a)[..., None]
        self.rgba[..., :3] = c * al + self.rgba[..., :3] * (1 - al)
        self.rgba[..., 3:] = al + self.rgba[..., 3:] * (1 - al)

    # formas
    def elipse(self, cx, cy, rx, ry, rot=0.0):
        x = self.U - cx; y = self.V - cy
        if rot: x, y = x * math.cos(rot) + y * math.sin(rot), -x * math.sin(rot) + y * math.cos(rot)
        q = np.sqrt((x / rx) ** 2 + (y / ry) ** 2)
        return (q - 1) * min(rx, ry)

    def curva(self, pts, n=40):
        """distancia a una curva bezier cuadrática/cúbica dada por sus puntos de control"""
        P = np.array(pts, np.float32); t = np.linspace(0, 1, n)[:, None]
        if len(P) == 2: S = (1 - t) * P[0] + t * P[1]
        elif len(P) == 3: S = (1 - t) ** 2 * P[0] + 2 * (1 - t) * t * P[1] + t ** 2 * P[2]
        else: S = (1 - t) ** 3 * P[0] + 3 * (1 - t) ** 2 * t * P[1] + 3 * (1 - t) * t ** 2 * P[2] + t ** 3 * P[3]
        d = np.full(self.U.shape, 9.0, np.float32)
        for i in range(n - 1):
            a, b = S[i], S[i + 1]; ab = b - a; L2 = float(ab @ ab) or 1e-9
            h = np.clip(((self.U - a[0]) * ab[0] + (self.V - a[1]) * ab[1]) / L2, 0, 1)
            d = np.minimum(d, np.hypot(self.U - a[0] - ab[0] * h, self.V - a[1] - ab[1] * h))
        return d

    def trazo(self, pts, grosor, col, a=1.0, afina=False):
        d = self.curva(pts)
        if afina:  # trazo que se afina hacia las puntas (como pincel)
            P = np.array(pts); mid = P.mean(0)
            r = np.hypot(self.U - mid[0], self.V - mid[1]); span = np.ptp(P[:, 0]) / 2 + 1e-6
            g = grosor * np.clip(1.15 - (r / span) ** 2 * 0.8, 0.25, 1.15)
            self.capa(self.cob(d - g / 2), col, a)
        else:
            self.capa(self.cob(d - grosor / 2), col, a)

    def guardar(self, path):
        n = self.n
        img = bpy.data.images.new(os.path.basename(path), n, n, alpha=True)
        flip = self.rgba[::-1].copy()                                     # Blender guarda de abajo hacia arriba
        lin = flip.copy(); lin[..., :3] = lin[..., :3] / np.maximum(lin[..., 3:], 1e-4)   # alfa recto (sin premultiplicar)
        img.pixels.foreach_set(lin.ravel())
        img.filepath_raw = path; img.file_format = "PNG"; img.save()
        bpy.data.images.remove(img)
        return path


def _hex(h):
    h = h.lstrip("#"); return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]


# ---------------------------------------------------------------- la cara pintada
def pintar_cara(path, gesto="neutral", iris="#5a3424", piel="#f3d3b8", nino=False, mujer=False, n=1024):
    """dibuja ojos, cejas, nariz, boca, rubor y lágrimas en coordenadas de la cara (0..1, de frente)"""
    L = Lienzo(n)
    LINEA = _hex("#2a1a1e"); IR = _hex(iris); IRo = [c * 0.45 for c in IR]; IRc = [min(1, c * 1.55 + 0.08) for c in IR]
    BL = [1, 1, 1]; ROSA = _hex("#f08a8a"); BOCA = _hex("#8a3a3a"); LAGR = _hex("#bfe4ff")
    sombra = [c * 0.78 for c in _hex(piel)]
    ey = 0.43; ex = 0.185                       # altura y separación de los ojos
    ew, eh = (0.105, 0.125) if not nino else (0.115, 0.14)
    if mujer: ew *= 0.97; eh *= 0.94
    cerr = gesto == "cerrados"; feliz = gesto == "sonrisa"; triste = gesto in ("triste", "llora"); sorp = gesto == "sorpresa"

    # rubor (debajo de todo)
    for s in (-1, 1):
        L.capa(np.clip(1 - (L.elipse(0.5 + s * 0.27, 0.3, 0.085, 0.045) / 0.04 + 1), 0, 1) ** 1.5, ROSA, 0.45 if not triste else 0.6)
        for k in range(3):  # rayitas del rubor
            x = 0.5 + s * (0.24 + k * 0.028)
            L.trazo([(x - 0.006, 0.285), (x + 0.008, 0.315)], 0.004, ROSA, 0.55)
    for s in (-1, 1):
        cx = 0.5 + s * ex
        if cerr or feliz:
            # ojo cerrado: una curva (hacia abajo = en paz; hacia arriba = feliz)
            k = -1 if cerr else 1
            L.trazo([(cx - s * ew * 1.0, ey + 0.005), (cx, ey + k * eh * 0.55), (cx + s * ew * 1.05, ey + 0.01)], 0.016, LINEA, afina=True)
            if cerr: L.trazo([(cx + s * ew * 0.9, ey + 0.012), (cx + s * ew * 1.25, ey + 0.03)], 0.007, LINEA, afina=True)  # pestañas
            continue
        top = ey + eh * (0.78 if not triste else 0.62)                       # párpado de arriba (más bajo si está triste)
        sclera = L.elipse(cx, ey, ew, eh * (1.18 if sorp else 1.0))
        tapa = L.V - (top - (L.U - cx) * s * (0.18 if triste else -0.1))     # recorta lo que queda sobre el párpado
        sc_d = np.maximum(sclera, tapa)
        L.capa(L.cob(sc_d), BL)
        L.capa(L.cob(np.maximum(sc_d, -(L.V - (top - eh * 0.25)))), sombra, 0.55)  # sombra del párpado sobre el blanco
        # iris: degradado oscuro arriba -> claro abajo, borde oscuro, pupila, brillos
        icx, icy = cx + s * 0.006, ey - eh * 0.05
        irx, iry = ew * (0.66 if not sorp else 0.5), eh * (0.82 if not sorp else 0.62)
        di = np.maximum(L.elipse(icx, icy, irx, iry), sc_d)
        g = np.clip((L.V - (icy - iry)) / (2 * iry), 0, 1)[..., None]
        col = np.array(IRc) * (1 - g) + np.array(IR) * g
        cov = L.cob(di)[..., None]
        L.rgba[..., :3] = col * cov + L.rgba[..., :3] * (1 - cov); L.rgba[..., 3:] = cov + L.rgba[..., 3:] * (1 - cov)
        L.capa(L.cob(np.maximum(L.elipse(icx, icy + iry * 0.35, irx * 0.95, iry * 0.55), di)), IRo, 0.75)   # oscuro arriba
        L.capa(L.cob(np.maximum(np.abs(L.elipse(icx, icy, irx, iry)) - 0.004, sc_d)), IRo)                 # aro
        L.capa(L.cob(np.maximum(L.elipse(icx, icy + iry * 0.05, irx * 0.42, iry * 0.48), sc_d)), _hex("#1a1012"))
        L.capa(L.cob(np.maximum(L.elipse(icx - s * irx * 0.35, icy + iry * 0.38, irx * 0.32, iry * 0.26), sc_d)), BL)
        L.capa(L.cob(np.maximum(L.elipse(icx + s * irx * 0.3, icy - iry * 0.45, irx * 0.13, iry * 0.1), sc_d)), BL, 0.9)
        # párpado superior: línea gruesa con pestaña hacia afuera
        x0, x1 = cx - s * ew * 1.05, cx + s * ew * 1.12
        yl = lambda x: top - (x - cx) * s * (0.18 if triste else -0.1)
        L.trazo([(x0, yl(x0) - eh * 0.25), (cx - s * ew * 0.4, yl(cx) + 0.004), (cx + s * ew * 0.5, yl(cx) + 0.002), (x1, yl(x1) - eh * 0.18)], 0.02, LINEA, afina=True)
        L.trazo([(x1 - s * 0.01, yl(x1) - eh * 0.15), (x1 + s * 0.03, yl(x1) - eh * 0.05)], 0.008, LINEA, afina=True)
        # línea de abajo, corta y fina
        L.trazo([(cx + s * ew * 0.2, ey - eh * 0.98), (cx + s * ew * 0.85, ey - eh * 0.72)], 0.006, LINEA, 0.8, afina=True)
        if gesto == "llora":  # lágrimas que bajan por la mejilla
            L.trazo([(cx + s * ew * 0.2, ey - eh * 0.9), (cx + s * ew * 0.35, ey - 0.12), (cx + s * ew * 0.3, ey - 0.2)], 0.018, LAGR, 0.9, afina=True)
            L.capa(L.cob(L.elipse(cx + s * ew * 0.3, ey - 0.205, 0.012, 0.016)), LAGR, 0.9)
    # cejas
    for s in (-1, 1):
        cx = 0.5 + s * ex; by = ey + eh * 1.45
        lift_in = 0.035 if triste else (0.02 if sorp else 0.0); lift_out = -0.012 if triste else (0.02 if sorp else 0.008)
        L.trazo([(cx - s * ew * 0.85, by + lift_in), (cx, by + 0.018 + (lift_in + lift_out) / 2), (cx + s * ew * 1.0, by + lift_out)], 0.012, LINEA, afina=True)
    # nariz: una sombrita y un punto de luz
    L.trazo([(0.515, 0.33), (0.52, 0.305), (0.505, 0.295)], 0.007, sombra, 0.9, afina=True)
    # boca
    my = 0.2
    if feliz:
        d = np.maximum(L.elipse(0.5, my + 0.01, 0.06, 0.04), L.V - (my + 0.012))
        L.capa(L.cob(d), BOCA); L.capa(L.cob(np.maximum(L.elipse(0.5, my - 0.03, 0.035, 0.02), d)), ROSA, 0.9)
        L.trazo([(0.44, my + 0.012), (0.5, my + 0.018), (0.56, my + 0.012)], 0.007, LINEA)
    elif gesto == "llora":
        d = L.elipse(0.5, my, 0.038, 0.026)
        L.capa(L.cob(d), BOCA); L.trazo([(0.462, my + 0.008), (0.48, my + 0.02), (0.5, my + 0.015), (0.538, my + 0.008)], 0.006, LINEA)
    elif sorp:
        L.capa(L.cob(L.elipse(0.5, my, 0.022, 0.03)), BOCA); L.capa(L.cob(np.abs(L.elipse(0.5, my, 0.022, 0.03)) - 0.003), LINEA)
    else:
        k = -0.012 if triste else 0.006
        L.trazo([(0.465, my + 0.004), (0.5, my + 0.004 + k), (0.535, my + 0.004)], 0.007, LINEA, afina=True)
    return L.guardar(path)


# ---------------------------------------------------------------- la cabeza 3D
def cabeza(centro, hh, gesto="neutral", piel="#f3d3b8", pelo="#2a2026", iris="#5a3424", nino=False, mujer=False,
           giro=0.0, nombre="cabeza", semilla=1):
    """crea cabeza + orejas + cuello corto + pelo. centro = centro de la cabeza; hh = alto de la cabeza (coronilla-barbilla).
    Devuelve la lista de objetos (para emparentarlos al cuerpo)."""
    c = Vector(centro); objs = []
    W, D, H = hh * 0.41, hh * 0.43, hh * 0.5
    tex = pintar_cara(os.path.join(tempfile.gettempdir(), f"cara_{nombre}_{gesto}.png"), gesto, iris, piel, nino, mujer)
    mat = C.toon_con_textura(f"piel_{nombre}", piel, tex, 0.72)

    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        # cráneo redondo arriba; cara más plana adelante; mandíbula angosta y barbilla suave
        if z < 0:
            q = max(0.0, -z - 0.12) / 0.88                              # las mejillas llenas hasta abajo, luego la barbilla
            k = 1 - 0.42 * q ** 1.25; x *= k; y *= 1 - 0.22 * q ** 1.3
            z *= 0.94
        if y < 0: y *= 0.86 - 0.1 * max(0, -z)                         # cara aplanada
        v.co = Vector((x * W, y * D, z * H))
    # UV "frente": proyección plana desde adelante (u = derecha, v = arriba)
    uv = bm.loops.layers.uv.new("frente")
    for f in bm.faces:
        for lo in f.loops:
            p = lo.vert.co
            if p.y < D * 0.15:   # sólo la parte de adelante; atrás queda fuera (la textura no se repite)
                lo[uv].uv = (0.5 + p.x / (2 * W * 1.02), 0.5 + p.z / (2 * H * 1.05))
            else:
                lo[uv].uv = (-1, -1)
    for v in bm.verts: v.co += c
    ob = C.nuevo(nombre, bm, mat, 2, 0.006); objs.append(ob)
    for s in (-1, 1):  # orejas
        objs.append(C.esfera("oreja", c + Vector((s * W * 0.98, D * 0.05, -H * 0.12)), (W * 0.12, W * 0.07, H * 0.2), C.toon("oreja", piel, 0.72), 1, 0.004))

    # pelo: casco que cubre el cráneo + mechones con volumen
    PE = C.toon(f"pelo_{nombre}", pelo, 0.45)
    cap = C.esfera("pelo_base", c + Vector((0, D * 0.04, H * 0.1)), (W * 1.07, D * 1.08, H * 1.02), PE, 2, 0.006)
    me = cap.data; bmc = bmesh.new(); bmc.from_mesh(me)
    kill = [v for v in bmc.verts if (v.co.y - c.y) < -D * 0.35 and (v.co.z - c.z) < H * 0.45]     # deja libre la cara
    kill += [v for v in bmc.verts if (v.co.z - c.z) < -H * 0.35]
    kill += [v for v in bmc.verts if (v.co.y - c.y) < 0 and (v.co.z - c.z) < H * 0.05 and abs(v.co.x - c.x) < W * 0.95]
    bmesh.ops.delete(bmc, geom=list(set(kill)), context="VERTS"); bmc.to_mesh(me); bmc.free()
    objs.append(cap)
    import random; R = random.Random(semilla)
    nrm = lambda p: (p - c).normalized()
    def sobre(th, ph, r=1.06):  # punto sobre el cráneo: th = ángulo alrededor (0 = adelante), ph = altura (-1..1)
        return c + Vector((math.sin(th) * W * r * math.cos(ph * 1.2), -math.cos(th) * D * r * math.cos(ph * 1.2), math.sin(ph * 1.2) * H * r))
    # flequillo: mechones gruesos que bajan sobre la frente y se separan en puntas
    nf = 7
    for i in range(nf):
        u = i / (nf - 1) - 0.5
        th = u * 1.5; base = sobre(th, 0.95, 1.0)
        mid = sobre(th * 1.05, 0.55, 1.1)
        tip = sobre(th * 1.15 + R.uniform(-0.06, 0.06), 0.2 - abs(u) * 0.35 + R.uniform(-0.04, 0.04), 1.12)
        objs.append(C.tubo("flequillo", [base, mid, tip], [W * 0.34, W * 0.26, W * 0.05], PE, 0.004, 10, nrm, 0.4))
    # lados: caen tapando parte de la oreja
    for s in (-1, 1):
        for k in range(2):
            th = s * (1.35 + k * 0.35); base = sobre(th, 0.8, 1.0)
            tip = sobre(th * 1.02, -0.25 - k * 0.15, 1.1)
            objs.append(C.tubo("lado", [base, sobre(th, 0.3, 1.08), tip], [W * 0.34, W * 0.27, W * 0.07], PE, 0.004, 10, nrm, 0.42))
    # coronilla y nuca: mechones hacia atrás que terminan en puntas despeinadas
    for i in range(9):
        th = math.pi + (i / 8 - 0.5) * 2.6; base = sobre(th * 0.2, 1.3, 0.95)
        tip = sobre(th, -0.15 + R.uniform(-0.1, 0.1), 1.12)
        objs.append(C.tubo("nuca", [base, sobre(th * 0.7, 0.75, 1.1), tip], [W * 0.32, W * 0.3, W * 0.06], PE, 0.004, 10, nrm, 0.45))
    for i in range(2):  # remolino de puntas arriba (despeinado)
        th = (i - 1) * 0.6 + math.pi * 0.15; base = sobre(th, 1.1, 1.0)
        tip = base + Vector((R.uniform(-0.3, 0.3) * W, R.uniform(0.1, 0.4) * D, H * R.uniform(0.25, 0.4)))
        objs.append(C.tubo("punta", [base, (base + tip) / 2 + Vector((0, 0, H * 0.05)), tip], [W * 0.18, W * 0.1, W * 0.01], PE, 0.004, 8))
    return objs
