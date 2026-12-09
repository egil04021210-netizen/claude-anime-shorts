# Texts for every platform, built once from the story's script and its optional stories/<name>/publicar.json:
#   {
#     "titulo": "El frasco del viento",            (default: the "# ..." heading of SCRIPT.md)
#     "autor": "Pablo Palacio",                     (for adaptations: ALWAYS credit the writer)
#     "obra": "El huerfanito", "fuente": "Obras completas, 1964",
#     "permiso": "dominio público" | "autorizado por <persona>, <fecha>",
#     "hashtags": ["#Loja", "#LiteraturaEcuatoriana"],
#     "descripcion": "texto propio (opcional)"
#   }
# (the older stories/<name>/youtube.json with title/description/tags still works for YouTube)
import glob, json, os, re, sys
from pathlib import Path

BASE_TAGS = ["#cuentos", "#cuentoscortos", "#animacion", "#Ecuador"]


def _script(name):
    lines = [l.strip() for l in open(f"stories/{name}/SCRIPT.md", encoding="utf-8")]
    head = next((l for l in lines if l.startswith("# ")), f"# {name}")
    title = re.sub(r"\s+[—-]\s+guion.*$", "", head[2:]).strip()
    story = [l for l in lines if l and not l.startswith(("#", "<!--", "Formato", "Historia", "Ritmo"))]
    return title, story


def textos(name):
    title, story = _script(name)
    p = Path(f"stories/{name}/publicar.json")
    m = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
    title = m.get("titulo", title)
    if m.get("autor"):
        credit = f"Basado en «{m['obra']}» de {m['autor']}" if m.get("obra") else f"Basado en un texto de {m['autor']}"
        credit += (f" ({m['fuente']})" if m.get("fuente") else "") + "."
        if m.get("permiso"):
            credit += f" {m['permiso'][:1].upper()}{m['permiso'][1:]}."
    else:
        credit = "Cuento original."
    tags = list(dict.fromkeys(m.get("hashtags", []) + BASE_TAGS))
    hook = story[0] if story else title
    body = " ".join(story)
    about = "Animado con código: fondos pintados, música y efectos hechos para este video. Narración con voz sintética."
    yt_desc = m.get("descripcion") or f"{hook}\n\n{body}\n\n{credit}\n{about}\n\n{' '.join(tags + ['#shorts'])}"
    meta = f"{title}\n\n{hook}\n\n{credit}\n{about}\n\n{' '.join(tags + ['#reels'])}"
    tiktok = f"{title} — {hook} {credit} {' '.join(tags + ['#fyp', '#cuentosparadormir'])}"
    return {
        "title": f"{title} | Cuento animado #Shorts"[:100], "title_short": title[:100],
        "yt_description": yt_desc[:4900], "yt_tags": [t.lstrip("#") for t in tags] + ["cuento animado", "shorts", title],
        "meta_text": meta[:2150], "tiktok_text": tiktok[:2150], "credit": credit,
    }


def pick_video(name, explicit=None):
    if explicit:
        return explicit
    cands = [c for c in glob.glob(f"out/{name}/{name}_*.mp4") if "noaudio" not in c]
    if not cands:
        sys.exit(f"No encuentro un video terminado en out/{name}/. Hazlo primero con tools/hacer_video.py")
    return max(cands, key=os.path.getmtime)
