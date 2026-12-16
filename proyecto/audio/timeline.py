# Picture timeline for the sound, read from the SAME timing.json the video uses (src/videos/<name>/timing.json),
# so music cues and SFX land on the same words as the picture. Re-run the sound after any re-timing.
import json, os, re, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
NAME = os.environ.get("STORY", "cuento")
# cuentos con código propio: src/videos/<nombre>/timing.json; cuentos genéricos (escenas.json): stories/<nombre>/timing.json
_T1 = os.path.join(ROOT, "src", "videos", NAME, "timing.json")
_T2 = os.path.join(ROOT, "stories", NAME, "timing.json")
TIMING = json.load(open(_T1 if os.path.exists(_T1) else _T2, encoding="utf-8"))
_P = os.path.join(ROOT, "stories", NAME, "escenas.json")
PLAN = json.load(open(_P, encoding="utf-8")) if os.path.exists(_P) and not os.path.exists(_T1) else None   # plan genérico
FPS = TIMING["fps"]
TOTAL = TIMING["total"]
DUR = TOTAL / FPS
SHOTS = [(s["a"] / FPS, s["b"] / FPS) for s in TIMING["shots"]]
WORDS = [(w["w"], w["f"] / FPS, w["fe"] / FPS) for w in TIMING["words"]]


def _norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    return re.sub(r"[^a-z0-9]", "", "".join(c for c in s if unicodedata.category(c) != "Mn"))


def W(word, n=0):
    """start time (s) of the n-th occurrence of a word"""
    hits = [w for w in WORDS if _norm(w[0]) == _norm(word)]
    if not hits:
        raise KeyError(word)
    return hits[min(n, len(hits) - 1)][1]


def shot(i):
    return SHOTS[i]


def speech_spans(merge=0.3):
    spans = []
    for _, s, e in WORDS:
        if spans and s - spans[-1][1] < merge:
            spans[-1][1] = e
        else:
            spans.append([s, e])
    return spans
