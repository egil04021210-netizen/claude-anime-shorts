# PUBLISH EVERYWHERE: YouTube Shorts + Facebook Reel + Instagram Reel automatically, and a ready-to-post TikTok
# package (TikTok's API only allows public posts to audited apps, so the last click on TikTok is yours).
#
#   python tools/publicar.py cuento --para-ninos --prueba        (shows every text, publishes nothing)
#   python tools/publicar.py cuento --para-ninos                 (asks once, then publishes)
#   python tools/publicar.py cuento --no-para-ninos --programar "2026-12-20 19:00"
#   python tools/publicar.py cuento --para-ninos --en youtube,tiktok
#
# Options: <nombre> | --en youtube,facebook,instagram,tiktok (default: all) | --video RUTA |
#   --para-ninos / --no-para-ninos (YouTube requires it) | --privacidad privado|oculto|publico (YouTube; default publico) |
#   --programar "AAAA-MM-DD HH:MM" (YouTube + Facebook scheduled; Instagram is skipped that day) | --prueba | --si
import os, shutil, subprocess, sys, webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
os.chdir(ROOT)
sys.path.insert(0, str(ROOT / "tools"))
from textos import textos, pick_video  # noqa: E402

args = sys.argv[1:]
flag = lambda f: f in args
def opt(f, d=None):
    i = args.index(f) + 1 if f in args else -1
    return args[i] if 0 < i < len(args) and not args[i].startswith("--") else d
VALUED = ("--en", "--video", "--privacidad", "--programar")
pos = [a for i, a in enumerate(args) if not a.startswith("--") and (i == 0 or args[i - 1] not in VALUED)]
name = pos[0] if pos else "cuento"
PY = sys.executable
where = [w.strip() for w in opt("--en", "youtube,facebook,instagram,tiktok").split(",") if w.strip()]
video = pick_video(name, opt("--video"))
T = textos(name)
common = [name, "--video", video] + (["--prueba"] if flag("--prueba") else [])
when = ["--programar", opt("--programar")] if opt("--programar") else []

if not flag("--prueba") and not flag("--si"):
    plan = ", ".join(where)
    ok = input(f"Se va a publicar «{T['title_short']}» en: {plan}{' (programado ' + opt('--programar') + ')' if when else ''}. ¿Seguir? (s/n): ")
    if ok.strip().lower() not in ("s", "si", "sí", "y"):
        sys.exit("Cancelado: no se publicó nada.")

done, failed = [], []
if "youtube" in where:
    print("\n========== YouTube")
    kids = [f for f in ("--para-ninos", "--no-para-ninos") if flag(f)]
    if not kids:
        failed.append("youtube (falta --para-ninos o --no-para-ninos)")
    else:
        r = subprocess.run([PY, "tools/subir_youtube.py", *common, *kids, "--privacidad", opt("--privacidad", "publico"), *when])
        (done if r.returncode == 0 else failed).append("youtube")
meta = [w for w in ("facebook", "instagram") if w in where]
for w in meta:
    print(f"\n========== {w.capitalize()}")
    r = subprocess.run([PY, "tools/subir_meta.py", *common, "--solo", w, "--si", *when])
    (done if r.returncode == 0 else failed).append(w)
if "tiktok" in where:
    print("\n========== TikTok (último paso a mano)")
    d = Path(f"out/{name}/tiktok")
    d.mkdir(parents=True, exist_ok=True)
    mp4 = d / f"{name}_tiktok.mp4"
    if not flag("--prueba"):
        shutil.copy2(video, mp4)
    (d / "texto_tiktok.txt").write_text(T["tiktok_text"], encoding="utf-8")
    print(f"Video: {mp4}\nTexto (cópialo): {d / 'texto_tiktok.txt'}\n\n{T['tiktok_text']}\n")
    print("Súbelo en tiktok.com/tiktokstudio/upload: arrastra el video, pega el texto y, si quieres, programa la hora ahí mismo.")
    if not flag("--prueba") and os.name == "nt":
        os.startfile(str(d.resolve()))
        webbrowser.open("https://www.tiktok.com/tiktokstudio/upload")
    done.append("tiktok (paquete listo)")
print(f"\nResumen → hecho: {', '.join(done) or 'nada'}" + (f" | con problemas: {', '.join(failed)}" if failed else ""))
