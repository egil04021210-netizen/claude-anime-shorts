# MODO ILUSTRADO: anima un cuento hecho de imágenes pintadas (una por plano, p. ej. generadas con Gemini a partir de
# una hoja de personajes) con la misma narración, tiempos y sonido del proyecto.
#   stories/<nombre>/ilustrado/plan.json   planos: imagen, claves de cámara (x, y, z), efectos, fundidos
#   stories/<nombre>/ilustrado/NN.jpg      las imágenes (verticales 9:16, idealmente 1512x2688)
#   src/videos/<nombre>/timing.json        tiempos por plano y por palabra (tools/timing.py)
# Cámara: cada clave pone el punto (x, y) de la imagen (0..1) en el centro del cuadro con zoom z (1 = la imagen
# llena el cuadro). La clave va en 'u' (fracción del plano) o en 'w' (palabra; 'palabra#2' = segunda vez) + 'off'.
# Efectos: motes (polvo de luz), stars (estrellas que titilan), mist (neblina que se mueve), petals (pétalos
# blancos), glow (más resplandor). Después: halación, viñeta, grano y temblor de película.
#
#   python tools/render_ilustrado.py huerfanito                 -> out/huerfanito/video_noaudio.mp4
#   python tools/render_ilustrado.py huerfanito --2k            -> 1440x2560
#   python tools/render_ilustrado.py huerfanito --fotos 100,900 -> solo esos fotogramas en JPG (revisar rápido)
import json, os, re, subprocess, sys, unicodedata
import numpy as np
try:
    import cv2
except ImportError:
    subprocess.run([sys.executable, "-m", "pip", "install", "opencv-python"], check=True)
    import cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
args = sys.argv[1:]
name = next((a for a in args if not a.startswith("--") and (args.index(a) == 0 or args[args.index(a) - 1] != "--fotos")), "cuento")
W, H = (1440, 2560) if "--2k" in args else (1080, 1920)
K = W / 1080
FOTOS = [int(x) for x in args[args.index("--fotos") + 1].split(",")] if "--fotos" in args else None

D = f"stories/{name}/ilustrado"
PLAN = json.load(open(f"{D}/plan.json", encoding="utf-8"))
T = json.load(open(f"src/videos/{name}/timing.json", encoding="utf-8"))
FPS, TOTAL = T["fps"], T["total"]
RANGES = [(s["a"], s["b"]) for s in T["shots"]]
SH = PLAN["shots"]
if len(SH) != len(RANGES):
    sys.exit(f"plan.json tiene {len(SH)} planos y el guion {len(RANGES)} líneas: deben coincidir.")


def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    return re.sub(r"[^a-z0-9]", "", "".join(c for c in s if unicodedata.category(c) != "Mn"))


def word(w):
    n = 0
    if "#" in w:
        w, n = w.split("#"); n = int(n) - 1
    hits = [x["f"] for x in T["words"] if norm(x["w"]) == norm(w)]
    if not hits:
        sys.exit(f"plan.json: la palabra '{w}' no está en el guion")
    return hits[min(n, len(hits) - 1)]


def key_frame(k, a, b):
    """local frame of a key inside a segment that starts at global a and lasts until b"""
    if "w" in k:
        return word(k["w"]) + k.get("off", 0) - a
    return round(k.get("u", 0) * (b - a))


smooth = lambda u: u * u * u * (u * (u * 6 - 15) + 10)


def cam(keys, lf, a, b):
    fr = sorted(((key_frame(k, a, b), k) for k in keys), key=lambda p: p[0])
    if lf <= fr[0][0]:
        k = fr[0][1]; return k["x"], k["y"], k["z"] * (1 + 0.0002 * lf)
    for (f0, k0), (f1, k1) in zip(fr, fr[1:]):
        if lf <= f1:
            u = smooth(min(1, max(0, (lf - f0) / max(1, f1 - f0))))
            z = k0["z"] * (k1["z"] / k0["z"]) ** u
            return k0["x"] + (k1["x"] - k0["x"]) * u, k0["y"] + (k1["y"] - k0["y"]) * u, z * (1 + 0.0002 * lf)
    k = fr[-1][1]; return k["x"], k["y"], k["z"] * (1 + 0.0002 * lf)


CACHE = {}
ANIM = {}
sys.path.insert(0, os.path.join(ROOT, "tools"))
from animar import Animada


def pic(fn, f, lf, n):
    """the picture fn animated at global frame f (layers: sky, wind, characters)"""
    if fn not in ANIM:
        if len(ANIM) > 3:
            ANIM.pop(next(iter(ANIM)))
        spec = PLAN.get("anim", {}).get(fn)
        ANIM[fn] = Animada(f"{D}/{fn}", spec, f"out/{name}/cache_animacion") if spec else None
    A = ANIM[fn]
    return A.frame(f / FPS, lf, n) if A else img(fn)


def img(fn):
    if fn not in CACHE:
        if len(CACHE) > 4:
            CACHE.pop(next(iter(CACHE)))
        im = cv2.imread(f"{D}/{fn}")
        if im is None:
            sys.exit(f"No encuentro {D}/{fn}")
        CACHE[fn] = im
    return CACHE[fn]


def view(im, x, y, z, shake=(0, 0)):
    h, w = im.shape[:2]
    s = W / w * z                         # output px per image px
    vw, vh = W / s, H / s                 # visible area in image px
    cx = min(max(x * w, vw / 2), w - vw / 2) if vw < w else w / 2
    cy = min(max(y * h, vh / 2), h - vh / 2) if vh < h else h / 2
    M = np.float32([[s, 0, W / 2 - cx * s + shake[0]], [0, s, H / 2 - cy * s + shake[1]]])
    return cv2.warpAffine(im, M, (W, H), flags=cv2.INTER_CUBIC if s > 1 else cv2.INTER_AREA, borderMode=cv2.BORDER_REFLECT)


def segment(i, f):
    """(image file, keys, local frame, segment start, segment end, xfade-in) for shot i at global frame f"""
    S, (a, b) = SH[i], RANGES[i]
    if "cut" in S:
        c = S["cut"]; fc = word(c["w"]) + c.get("off", 0)
        if f >= fc:
            return c["img"], c["keys"], f - fc, fc, b, c.get("xfade", 0), (S["img"], S["keys"], a, b)
    return S["img"], S["keys"], f - a, a, b, 0, None


rng = np.random.default_rng(7)
MOTES = rng.uniform([0, 0, 0.6, 0], [1, 1, 2.4, 6.28], (80, 4))
STARS = rng.uniform([0, 0, 1.2, 0, 1.5], [1, 0.55, 3.2, 6.28, 4.0], (70, 5))
PETALS = rng.uniform([0, 0, 0.7, 0, 0.6], [1, 1, 1.6, 6.28, 1.4], (46, 5))
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
VIG = np.clip(1 - 0.4 * (((xx - W / 2) / (W * 0.62)) ** 2 + ((yy - H / 2) / (H * 0.62)) ** 2), 0.5, 1)[..., None]
del yy, xx
NOISE = [cv2.resize(rng.normal(0, 1, (H // 8, W // 8)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC) for _ in range(2)]


def shot_frame(i, f):
    S = SH[i]
    fn, keys, lf, a, b, xf, prev = segment(i, f)
    shake = (0, 0)
    if "kick" in S:
        d = f - word(S["kick"]["w"])
        if 0 <= d < 10:
            amp = 12 * K * (1 - d / 10)
            shake = (amp * np.sin(d * 2.3), amp * np.cos(d * 3.1))
    out = view(pic(fn, f, lf, b - a), *cam(keys, lf, a, b), shake).astype(np.float32)
    if prev and lf < xf:  # dissolve of an internal cut
        pf, pk, pa, pb = prev
        old = view(pic(pf, f, f - pa, pb - pa), *cam(pk, f - pa, pa, pb)).astype(np.float32)
        u = (lf + 1) / (xf + 1); out = old * (1 - u) + out * u
    return out


def effects(out, i, f):
    S, t = SH[i], f / FPS
    fx = S.get("fx", [])
    if "motes" in fx or "petals" in fx or "stars" in fx:
        ml = np.zeros((H // 2, W // 2, 3), np.float32)
        if "motes" in fx:
            for (mx, my, sz, ph) in MOTES:
                x = (mx * W + 22 * K * np.sin(t * 0.6 + ph)) % W; y = (my * H - t * 20 * K * sz) % H
                a = 0.3 + 0.3 * np.sin(t * 1.7 + ph)
                cv2.circle(ml, (int(x / 2), int(y / 2)), max(1, int(sz * K)), (110 * a, 190 * a, 255 * a), -1, cv2.LINE_AA)
        if "stars" in fx:
            for (sx, sy, sz, ph, sp) in STARS:
                a = max(0, np.sin(t * sp + ph)) ** 3
                if a < 0.05:
                    continue
                x, y, r = int(sx * W / 2), int(sy * H / 2), sz * K * (0.6 + a)
                c = (255 * a, 245 * a, 235 * a)
                cv2.circle(ml, (x, y), max(1, int(r * 0.7)), c, -1, cv2.LINE_AA)
                cv2.line(ml, (int(x - r * 4), y), (int(x + r * 4), y), c, 1, cv2.LINE_AA)
                cv2.line(ml, (x, int(y - r * 4)), (x, int(y + r * 4)), c, 1, cv2.LINE_AA)
        out += cv2.resize(cv2.GaussianBlur(ml, (0, 0), 1.0), (W, H))
        if "petals" in fx:
            lf = f - RANGES[i][0]
            pl = np.zeros((H, W, 4), np.float32)
            for (px, py, sp, ph, sz) in PETALS:
                y = (py * H * 1.2 - H * 0.2 + t * 90 * K * sp) % (H * 1.1) - H * 0.05
                x = (px * W + 60 * K * np.sin(t * 1.2 + ph)) % W
                ang = np.degrees(t * 1.6 + ph)
                ax = (int(14 * K * sz), max(2, int(9 * K * sz * abs(np.sin(t * 2.1 + ph)))))
                cv2.ellipse(pl, (int(x), int(y)), ax, ang, 0, 360, (246, 250, 255, 1), -1, cv2.LINE_AA)
            al = pl[..., 3:4] * min(1, (f - RANGES[i][0]) / 50) * 0.92
            out = out * (1 - al) + pl[..., :3] * al
    if "mist" in fx:
        m = (NOISE[0] * np.cos(t * 0.25) + NOISE[1] * np.sin(t * 0.25)) * 0.5 + 0.5
        m = np.roll(m, int(t * 14 * K), axis=1)
        out = out * (1 - 0.18 * m[..., None]) + 235 * 0.18 * m[..., None]
    return out


def post(out, i, f, glow):
    hi = np.clip(out - 150, 0, 255)
    small = cv2.resize(hi, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    out += cv2.resize(cv2.GaussianBlur(small, (0, 0), 10), (W, H)) * (0.55 if glow else 0.32)
    out *= VIG
    out += cv2.resize(rng.normal(0, 4.0, (H // 2, W // 2)).astype(np.float32), (W, H), interpolation=cv2.INTER_NEAREST)[..., None]
    t = f / FPS
    o = np.clip(out, 0, 255).astype(np.uint8)
    o = cv2.warpAffine(o, np.float32([[1, 0, 0.6 * K * np.sin(t * 7.1)], [0, 1, 0.6 * K * np.sin(t * 5.3)]]), (W, H), borderMode=cv2.BORDER_REFLECT)
    return o


def frame(f):
    i = next((k for k, (a, b) in enumerate(RANGES) if a <= f < b), len(RANGES) - 1)
    S, (a, b) = SH[i], RANGES[i]
    out = effects(shot_frame(i, f), i, f)
    xf = S.get("xfade", 0)
    if i > 0 and f - a < xf:  # dissolve from the previous shot, which keeps moving underneath
        old = effects(shot_frame(i - 1, f), i - 1, f)
        u = (f - a + 1) / (xf + 1); out = old * (1 - u) + out * u
    fo = S.get("fadeOut", 0)
    if fo and f > b - fo:
        out *= max(0, (b - f) / fo)
    if f < 8:
        out *= f / 8
    return post(out, i, f, "glow" in S.get("fx", []))


if FOTOS:
    os.makedirs(f"out/{name}", exist_ok=True)
    for f in FOTOS:
        cv2.imwrite(f"out/{name}/ilustrado_{f}.jpg", frame(f), [cv2.IMWRITE_JPEG_QUALITY, 88])
        print("foto", f)
    sys.exit(0)

os.makedirs(f"out/{name}", exist_ok=True)
dst = f"out/{name}/video_noaudio.mp4"
FRAMES = range(TOTAL)
if "--tramos" in args:  # only some frame ranges, e.g. --tramos 300-420,900-960 (a quick moving preview)
    FRAMES = [f for r in args[args.index("--tramos") + 1].split(",") for f in range(int(r.split("-")[0]), int(r.split("-")[1]))]
    dst = f"out/{name}/tramos.mp4"
p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                      "-c:v", "libx264", "-preset", "veryfast", "-crf", "19" if K > 1 else "20", "-pix_fmt", "yuv420p", dst], stdin=subprocess.PIPE)
for i, f in enumerate(FRAMES):
    p.stdin.write(frame(f).tobytes())
    if i % 150 == 0:
        print(f"   {i}/{len(FRAMES)} fotogramas", flush=True)
p.stdin.close()
if p.wait():
    sys.exit("ffmpeg falló")
print("listo:", dst)
