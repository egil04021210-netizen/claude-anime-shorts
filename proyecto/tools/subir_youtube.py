# Upload a finished story to YouTube (Shorts) and check the channel, with the official YouTube Data API v3.
#
#   python tools/subir_youtube.py cuento --para-ninos                       (private upload: you review, then publish)
#   python tools/subir_youtube.py cuento --no-para-ninos --privacidad publico
#   python tools/subir_youtube.py cuento --para-ninos --programar "2026-12-20 19:00"   (Ecuador time; goes public then)
#   python tools/subir_youtube.py cuento --para-ninos --prueba               (shows title/description/tags, uploads nothing)
#   python tools/subir_youtube.py --canal                                    (subscribers, views, last videos)
#
# Options:
#   <nombre>                story (stories/<nombre>), default: cuento
#   --video RUTA            mp4 to upload (default: the newest out/<nombre>/<nombre>_*.mp4)
#   --privacidad X          privado (default) | oculto | publico
#   --programar "AAAA-MM-DD HH:MM"   publish at that local time (America/Guayaquil); uploads as private until then
#   --para-ninos / --no-para-ninos   REQUIRED by YouTube (COPPA): is the video made for children?
#   --miniatura [segundo]   also set a custom thumbnail from that second of the video (needs a verified channel)
#   --titulo "..."          override the title (default: from SCRIPT.md, "<title> | Cuento animado #Shorts")
#   --prueba                dry run: print the metadata, upload nothing
#
# One-time setup (references/YOUTUBE.md): a Google Cloud project with "YouTube Data API v3" enabled and an OAuth
# client of type "Desktop app"; save its JSON as  ~/.claude-anime-shorts/youtube/client_secret.json
# (Windows: C:\Users\<you>\.claude-anime-shorts\youtube\client_secret.json). The first run opens the browser to
# authorise your channel; the token is stored next to it. Neither file ever goes into the repository.
#   pip install google-api-python-client google-auth-oauthlib
import datetime as dt
import glob, json, os, re, subprocess, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
os.chdir(ROOT)
args = sys.argv[1:]
flag = lambda f: f in args
def opt(f, d=None):
    return args[args.index(f) + 1] if f in args and args.index(f) + 1 < len(args) and not args[args.index(f) + 1].startswith("--") else d

VALUED = ("--video", "--privacidad", "--programar", "--titulo", "--miniatura")
pos = [a for i, a in enumerate(args) if not a.startswith("--") and (i == 0 or args[i - 1] not in VALUED)]
name = pos[0] if pos else "cuento"
SECRETS = Path.home() / ".claude-anime-shorts" / "youtube"
CLIENT = SECRETS / "client_secret.json"
TOKEN = SECRETS / "token.json"
SCOPES = ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"]
TZ = dt.timezone(dt.timedelta(hours=-5))  # America/Guayaquil (no daylight saving)


def service():
    try:
        from google.oauth2.credentials import Credentials
        from google_auth_oauthlib.flow import InstalledAppFlow
        from google.auth.transport.requests import Request
        from googleapiclient.discovery import build
    except ImportError:
        sys.exit("Falta instalar:  python -m pip install google-api-python-client google-auth-oauthlib")
    if not CLIENT.exists():
        sys.exit(f"Falta {CLIENT}\nSigue references/YOUTUBE.md (paso 1) para crearlo; es un trámite de una sola vez.")
    creds = Credentials.from_authorized_user_file(str(TOKEN), SCOPES) if TOKEN.exists() else None
    if creds and creds.expired and creds.refresh_token:
        try:
            creds.refresh(Request())
        except Exception:
            creds = None  # refresh token expired (apps in "Testing" mode: every 7 days) -> log in again
    if not creds or not creds.valid:
        print("Se abrirá el navegador para autorizar tu canal de YouTube…")
        creds = InstalledAppFlow.from_client_secrets_file(str(CLIENT), SCOPES).run_local_server(port=0, open_browser=True)
        SECRETS.mkdir(parents=True, exist_ok=True)
        TOKEN.write_text(creds.to_json(), encoding="utf-8")
    return build("youtube", "v3", credentials=creds, cache_discovery=False)


def channel_report():
    yt = service()
    ch = yt.channels().list(part="snippet,statistics,contentDetails", mine=True).execute()["items"][0]
    st = ch["statistics"]
    print(f"\nCanal: {ch['snippet']['title']}")
    print(f"  suscriptores {st.get('subscriberCount', 'oculto')} · vistas {st.get('viewCount')} · videos {st.get('videoCount')}")
    uploads = ch["contentDetails"]["relatedPlaylists"]["uploads"]
    items = yt.playlistItems().list(part="contentDetails", playlistId=uploads, maxResults=10).execute().get("items", [])
    ids = [i["contentDetails"]["videoId"] for i in items]
    if ids:
        vids = yt.videos().list(part="snippet,statistics,status", id=",".join(ids)).execute()["items"]
        print("\nÚltimos videos:")
        for v in vids:
            s = v["statistics"]
            print(f"  {v['snippet']['publishedAt'][:10]}  {v['status']['privacyStatus']:<8} vistas {s.get('viewCount', '0'):>6}  "
                  f"likes {s.get('likeCount', '0'):>4}  comentarios {s.get('commentCount', '0'):>3}  {v['snippet']['title'][:50]}")


def metadata():
    lines = [l.strip() for l in open(f"stories/{name}/SCRIPT.md", encoding="utf-8")]
    head = next((l for l in lines if l.startswith("# ")), f"# {name}")
    title_base = re.sub(r"\s+[—-]\s+guion.*$", "", head[2:]).strip()
    story = [l for l in lines if l and not l.startswith(("#", "<!--", "Formato", "Historia", "Ritmo"))]
    meta_path = Path(f"stories/{name}/youtube.json")  # optional overrides: title, description, tags
    meta = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
    title = opt("--titulo") or meta.get("title") or f"{title_base} | Cuento animado #Shorts"
    hook = story[0] if story else ""
    description = meta.get("description") or (
        f"{hook}\n\n"
        + " ".join(story[1:]) + "\n\n"
        "Un cuento corto original, animado con código: fondos pintados, música y efectos hechos para este video.\n"
        "Narración con voz sintética.\n\n#cuentos #cuentoscortos #animacion #shorts")
    tags = meta.get("tags") or ["cuentos", "cuentos cortos", "cuento animado", "animación", "cuentos para dormir",
                                "historias", "cuento en español", "shorts", title_base]
    return title[:100], description[:4900], tags


def pick_video():
    v = opt("--video")
    if v:
        return v
    cands = [c for c in glob.glob(f"out/{name}/{name}_*.mp4") if "noaudio" not in c]
    if not cands:
        sys.exit(f"No encuentro un video terminado en out/{name}/. Hazlo primero con tools/hacer_video.py")
    return max(cands, key=os.path.getmtime)


def upload():
    if not (flag("--para-ninos") or flag("--no-para-ninos")):
        sys.exit("YouTube exige declararlo: agrega --para-ninos (contenido dirigido a niños) o --no-para-ninos.")
    video = pick_video()
    title, desc, tags = metadata()
    priv = {"privado": "private", "oculto": "unlisted", "publico": "public"}[opt("--privacidad", "privado")]
    status = {"privacyStatus": priv, "selfDeclaredMadeForKids": flag("--para-ninos")}
    when = opt("--programar")
    if when:
        t = dt.datetime.strptime(when, "%Y-%m-%d %H:%M").replace(tzinfo=TZ)
        if t < dt.datetime.now(TZ) + dt.timedelta(minutes=15):
            sys.exit("--programar debe ser al menos 15 minutos en el futuro.")
        status = {**status, "privacyStatus": "private", "publishAt": t.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")}
    body = {"snippet": {"title": title, "description": desc, "tags": tags, "categoryId": "1", "defaultLanguage": "es",
                        "defaultAudioLanguage": "es"}, "status": status}
    print(f"\nVideo:      {video}  ({os.path.getsize(video) / 1e6:.1f} MB)")
    print(f"Título:     {title}")
    print(f"Privacidad: {status['privacyStatus']}" + (f"  → se publica {when} (hora de Ecuador)" if when else ""))
    print(f"Para niños: {'sí' if status['selfDeclaredMadeForKids'] else 'no'}")
    print(f"Etiquetas:  {', '.join(tags)}\n\nDescripción:\n{desc}\n")
    if flag("--prueba"):
        print("(prueba: no se subió nada)")
        return
    from googleapiclient.http import MediaFileUpload
    from googleapiclient.errors import HttpError
    yt = service()
    media = MediaFileUpload(video, mimetype="video/mp4", chunksize=8 * 1024 * 1024, resumable=True)
    req = yt.videos().insert(part="snippet,status", body=body, media_body=media, notifySubscribers=True)
    resp, tries = None, 0
    while resp is None:
        try:
            st, resp = req.next_chunk()
            if st:
                print(f"  subiendo… {st.progress() * 100:5.1f} %", flush=True)
        except HttpError as e:
            if e.resp.status in (500, 502, 503, 504) and tries < 6:
                tries += 1; time.sleep(2 ** tries); continue
            if e.resp.status == 403 and b"quota" in e.content.lower():
                sys.exit("YouTube rechazó la subida por cuota diaria agotada; prueba mañana.")
            raise
    vid = resp["id"]
    url = f"https://youtube.com/shorts/{vid}"
    print(f"\n*** Subido: {url}  (estado: {resp['status']['privacyStatus']})")
    sec = opt("--miniatura")
    if flag("--miniatura"):
        thumb = f"out/{name}/miniatura.jpg"
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", str(sec or 30), "-i", video, "-frames:v", "1", "-q:v", "2", thumb], check=True)
        try:
            yt.thumbnails().set(videoId=vid, media_body=MediaFileUpload(thumb, mimetype="image/jpeg")).execute()
            print("    miniatura puesta")
        except HttpError as e:
            print(f"    no se pudo poner la miniatura ({e.resp.status}): el canal debe estar verificado por teléfono.")
    if resp["status"]["privacyStatus"] == "private" and priv != "private" and not when:
        print("    Ojo: YouTube dejó el video en PRIVADO. Si el proyecto de Google Cloud no está auditado, YouTube puede\n"
              "    bloquear las subidas por API en privado (ver references/YOUTUBE.md).")
    log = Path(f"out/{name}/youtube.json")
    hist = json.loads(log.read_text(encoding="utf-8")) if log.exists() else []
    hist.append({"id": vid, "url": url, "video": video, "title": title, "status": resp["status"], "at": dt.datetime.now(TZ).isoformat()})
    log.write_text(json.dumps(hist, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    channel_report() if flag("--canal") else upload()
