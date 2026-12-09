# Publish a finished story as a Reel on your Facebook Page and on your Instagram professional account,
# with Meta's official Graph API (Reels Publishing API + Instagram Content Publishing, resumable upload of the
# local mp4: no web hosting needed).
#
#   python tools/subir_meta.py --configurar                          (one time: connects your Page + Instagram)
#   python tools/subir_meta.py cuento --prueba                       (shows the texts, publishes nothing)
#   python tools/subir_meta.py cuento                                (Facebook + Instagram, asks for confirmation)
#   python tools/subir_meta.py cuento --solo facebook --programar "2026-12-20 19:00"
#   python tools/subir_meta.py cuento --solo instagram --si          (no confirmation question)
#
# Options: <nombre> (default cuento) | --video RUTA | --solo facebook|instagram | --programar "AAAA-MM-DD HH:MM"
# (Ecuador time; Facebook only: the Instagram API cannot schedule) | --prueba | --si
# Setup and limits: references/PUBLICAR.md. Credentials live in ~/.claude-anime-shorts/meta.json, never in the repo.
#   pip install requests
import datetime as dt
import getpass, json, os, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
os.chdir(ROOT)
sys.path.insert(0, str(ROOT / "tools"))
from textos import textos, pick_video  # noqa: E402

API = "v25.0"
G = f"https://graph.facebook.com/{API}"
CONF = Path.home() / ".claude-anime-shorts" / "meta.json"
TZ = dt.timezone(dt.timedelta(hours=-5))
args = sys.argv[1:]
flag = lambda f: f in args
def opt(f, d=None):
    i = args.index(f) + 1 if f in args else -1
    return args[i] if 0 < i < len(args) and not args[i].startswith("--") else d
VALUED = ("--video", "--solo", "--programar")
pos = [a for i, a in enumerate(args) if not a.startswith("--") and (i == 0 or args[i - 1] not in VALUED)]
name = pos[0] if pos else "cuento"


def rq():
    try:
        import requests
        return requests
    except ImportError:
        sys.exit("Falta instalar:  python -m pip install requests")


def check(r, what):
    try:
        j = r.json()
    except Exception:
        j = {"raw": r.text[:300]}
    if r.status_code >= 400 or "error" in j:
        err = j.get("error", j)
        msg = err.get("error_user_msg") or err.get("message") or str(err)
        sys.exit(f"\n{what}: Meta respondió {r.status_code}: {msg}\n(Si dice que el token expiró o no tiene permisos, vuelve a correr --configurar.)")
    return j


# ------------------------------------------------------------------------------------------------ setup
def configurar():
    R = rq()
    print("Conectar tu Página de Facebook e Instagram (pasos en references/PUBLICAR.md, sección 1).\n")
    app_id = input("App ID de tu app de Meta: ").strip()
    secret = getpass.getpass("App secret (no se guarda; no se ve al escribir): ").strip()
    short = getpass.getpass("Token de usuario del Explorador de la API Graph (no se ve al escribir): ").strip()
    j = check(R.get(f"{G}/oauth/access_token", params={"grant_type": "fb_exchange_token", "client_id": app_id,
                                                      "client_secret": secret, "fb_exchange_token": short}), "Canjear token")
    long_user = j["access_token"]
    pages = check(R.get(f"{G}/me/accounts", params={"fields": "id,name,access_token,instagram_business_account{id,username}",
                                                    "access_token": long_user}), "Leer tus Páginas").get("data", [])
    if not pages:
        sys.exit("No encontré Páginas. ¿Eres administrador de la Página y diste el permiso pages_show_list?")
    for i, p in enumerate(pages):
        ig = p.get("instagram_business_account")
        print(f"  [{i}] {p['name']}" + (f"  · Instagram @{ig.get('username')}" if ig else "  · (sin Instagram vinculado)"))
    k = int(input("Número de la Página a usar: ") or 0)
    p = pages[k]
    ig = p.get("instagram_business_account") or {}
    CONF.parent.mkdir(parents=True, exist_ok=True)
    CONF.write_text(json.dumps({"page_id": p["id"], "page_name": p["name"], "page_token": p["access_token"],
                                "ig_user_id": ig.get("id"), "ig_username": ig.get("username"),
                                "saved": dt.datetime.now(TZ).isoformat()}, indent=1), encoding="utf-8")
    print(f"\nListo: {p['name']}" + (f" + Instagram @{ig.get('username')}" if ig else " (Instagram no vinculado: solo Facebook)"))
    print(f"Guardado en {CONF} (fuera del proyecto). El token de Página no caduca mientras sigas siendo admin.")


def conf():
    if not CONF.exists():
        sys.exit("Primero conecta tus cuentas:  python tools/subir_meta.py --configurar   (references/PUBLICAR.md)")
    return json.loads(CONF.read_text(encoding="utf-8"))


# ------------------------------------------------------------------------------------------------ upload
def facebook(video, title, text, when):
    R, c = rq(), conf()
    pid, tok = c["page_id"], c["page_token"]
    j = check(R.post(f"{G}/{pid}/video_reels", data={"upload_phase": "start", "access_token": tok}), "Facebook: iniciar")
    vid = j["video_id"]
    size = os.path.getsize(video)
    with open(video, "rb") as f:
        check(R.post(f"https://rupload.facebook.com/video-upload/{API}/{vid}", data=f,
                     headers={"Authorization": f"OAuth {tok}", "offset": "0", "file_size": str(size)}), "Facebook: subir video")
    fin = {"upload_phase": "finish", "video_id": vid, "title": title, "description": text, "access_token": tok,
           "video_state": "PUBLISHED"}
    if when:
        fin.update(video_state="SCHEDULED", scheduled_publish_time=str(int(when.timestamp())))
    check(R.post(f"{G}/{pid}/video_reels", data=fin), "Facebook: publicar")
    for _ in range(60):  # wait for processing so errors show up here, not later
        st = check(R.get(f"{G}/{vid}", params={"fields": "status", "access_token": tok}), "Facebook: estado")["status"]
        if st.get("video_status") in ("ready", "upload_complete") or st.get("processing_phase", {}).get("status") == "complete":
            break
        if st.get("video_status") == "error":
            sys.exit(f"Facebook rechazó el video al procesarlo: {st}")
        time.sleep(5)
    url = f"https://www.facebook.com/reel/{vid}"
    print(f"*** Facebook: {'programado para ' + when.strftime('%Y-%m-%d %H:%M') if when else 'publicado'} → {url}")
    return url


def instagram(video, text):
    R, c = rq(), conf()
    ig, tok = c.get("ig_user_id"), c["page_token"]
    if not ig:
        sys.exit("Tu Página no tiene una cuenta de Instagram profesional vinculada (references/PUBLICAR.md, paso 1).")
    j = check(R.post(f"{G}/{ig}/media", data={"media_type": "REELS", "upload_type": "resumable", "caption": text,
                                             "share_to_feed": "true", "access_token": tok}), "Instagram: crear contenedor")
    cid = j["id"]
    size = os.path.getsize(video)
    with open(video, "rb") as f:
        check(R.post(f"https://rupload.facebook.com/ig-api-upload/{API}/{cid}", data=f,
                     headers={"Authorization": f"OAuth {tok}", "offset": "0", "file_size": str(size)}), "Instagram: subir video")
    for _ in range(90):
        st = check(R.get(f"{G}/{cid}", params={"fields": "status_code,status", "access_token": tok}), "Instagram: estado")
        if st.get("status_code") == "FINISHED":
            break
        if st.get("status_code") in ("ERROR", "EXPIRED"):
            sys.exit(f"Instagram no pudo procesar el video: {st.get('status')}")
        time.sleep(5)
    pub = check(R.post(f"{G}/{ig}/media_publish", data={"creation_id": cid, "access_token": tok}), "Instagram: publicar")
    link = check(R.get(f"{G}/{pub['id']}", params={"fields": "permalink", "access_token": tok}), "Instagram: enlace").get("permalink", "")
    print(f"*** Instagram: publicado → {link}")
    return link


def main():
    if flag("--configurar"):
        return configurar()
    video = pick_video(name, opt("--video"))
    T = textos(name)
    only = opt("--solo")
    targets = [only] if only else ["facebook", "instagram"]
    when = None
    if opt("--programar"):
        when = dt.datetime.strptime(opt("--programar"), "%Y-%m-%d %H:%M").replace(tzinfo=TZ)
        if not (dt.timedelta(minutes=20) < when - dt.datetime.now(TZ) < dt.timedelta(days=29)):
            sys.exit("Facebook solo programa entre 20 minutos y 29 días en el futuro.")
        if "instagram" in targets:
            print("Nota: la API de Instagram no permite programar. Instagram se salta; publícalo con --solo instagram ese día.")
            targets.remove("instagram")
    print(f"\nVideo: {video}  ({os.path.getsize(video) / 1e6:.1f} MB)")
    if "facebook" in targets:
        print(f"\n[Facebook] título: {T['title_short']}\n{T['meta_text']}")
    if "instagram" in targets:
        print(f"\n[Instagram]\n{T['meta_text']}")
    if flag("--prueba"):
        print("\n(prueba: no se publicó nada)")
        return
    conf()
    if not flag("--si"):
        ok = input(f"\n¿Publicar en {' y '.join(targets)}{' (programado)' if when else ' AHORA, públicamente'}? (s/n): ").strip().lower()
        if ok not in ("s", "si", "sí", "y"):
            sys.exit("Cancelado: no se publicó nada.")
    out = {}
    if "facebook" in targets:
        out["facebook"] = facebook(video, T["title_short"], T["meta_text"], when)
    if "instagram" in targets:
        out["instagram"] = instagram(video, T["meta_text"])
    log = Path(f"out/{name}/publicaciones.json")
    hist = json.loads(log.read_text(encoding="utf-8")) if log.exists() else []
    hist.append({"at": dt.datetime.now(TZ).isoformat(), "video": video, **out})
    log.parent.mkdir(parents=True, exist_ok=True)
    log.write_text(json.dumps(hist, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
