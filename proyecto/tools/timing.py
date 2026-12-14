# Builds src/videos/<name>/timing.json (one entry per script line = per shot) from words.json.
# If words.json does not exist yet, it ESTIMATES word times from SCRIPT.md (2.7 words/s, pauses at punctuation) and
# writes words.json too, so the picture can be built and previewed before the real voice exists.
# When the real voice arrives (tools/voice_tts.py or tools/words_whisper.py), run this again: every shot re-times itself.
# Usage: python tools/timing.py stories/<name> src/videos/<name> [--estimate] [--wps 2.7]
import json, os, re, sys

story, video = sys.argv[1], sys.argv[2]
WPS = float(sys.argv[sys.argv.index("--wps") + 1]) if "--wps" in sys.argv else 2.7
LEAD = 0.6       # silence before the first word (s)
TAIL = 1.6       # picture after the last word (s)
FPS = 30

lines = []
for l in open(os.path.join(story, "SCRIPT.md"), encoding="utf-8"):
    l = l.strip()
    if not l or l.startswith(("#", "<!--", "Formato", "Historia", "Ritmo")):
        continue
    lines.append(l)

wpath = os.path.join(story, "words.json")
if "--estimate" in sys.argv or not os.path.exists(wpath):
    words, t = [], LEAD
    for li, l in enumerate(lines):
        toks = l.split()
        for w in toks:
            core = re.sub(r"[^\wáéíóúñü]", "", w.lower())
            d = max(0.22, (0.16 + 0.055 * len(core)) * 2.7 / WPS)
            words.append({"w": w, "s": round(t, 3), "e": round(t + d * 0.92, 3), "line": li})
            t += d
            if w.endswith((",", ";")): t += 0.22
            if w.endswith(("…", "...")): t += 0.65
            elif w.endswith((".", "?", "!")) and w is not toks[-1]: t += 0.35
        t += 0.55  # pause between sentences
    json.dump(words, open(wpath, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("ESTIMATED words.json (replace with the real voice timings later)")
words = json.load(open(wpath, encoding="utf-8"))

# assign words to lines in order (real voices: match by count of tokens per line)
counts = [len(l.split()) for l in lines]
if any("line" not in w for w in words):
    i = 0
    for li, c in enumerate(counts):
        for w in words[i:i + c]: w["line"] = li
        i += c
end = words[-1]["e"] + TAIL
shots = []
for li in range(len(lines)):
    ws = [w for w in words if w["line"] == li]
    if not ws:  # the voice skipped this line (or words.json is from another script): keep going, but say so
        t = shots[-1]["e"] if shots else LEAD
        ws = [{"s": t, "e": t}]
        print(f"OJO: la línea {li} no tiene palabras en words.json (¿la voz se la saltó?): «{lines[li][:50]}»")
    shots.append({"line": li, "s": ws[0]["s"], "e": ws[-1]["e"], "text": lines[li]})
# shot boundaries: a shot starts 0.25 s before its first word (picture leads the voice) and ends where the next starts
for i, s in enumerate(shots):
    s["a"] = 0 if i == 0 else round((s["s"] - 0.25) * FPS)
for i, s in enumerate(shots):
    s["b"] = shots[i + 1]["a"] if i + 1 < len(shots) else round(end * FPS)
out = {"fps": FPS, "total": round(end * FPS), "shots": shots,
       "words": [{"w": w["w"], "f": round(w["s"] * FPS), "fe": round(w["e"] * FPS)} for w in words]}
os.makedirs(video, exist_ok=True)
json.dump(out, open(os.path.join(video, "timing.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"{len(shots)} shots, {out['total']} frames ({end:.2f} s)")
for s in shots:
    print(f"  {s['line']:>2}  f{s['a']:>4}-{s['b']:<4} {s['text'][:60]}")
