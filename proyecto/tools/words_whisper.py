# Word timings for a voice YOU recorded (or generated elsewhere, e.g. ElevenLabs): faster-whisper, runs on your PC.
#   pip install faster-whisper
#   put your recording at stories/<name>/voice.wav (or .mp3/.m4a: it is converted), then:
#   python tools/words_whisper.py stories/<name> [--model small] [--lang es]
# Writes stories/<name>/words.json. Then: python tools/timing.py stories/<name> src/videos/<name>
# Check words.json by ear for the beats that matter (W("word") cues in story.ts) and hand-fix a time if needed.
import json, os, re, subprocess, sys

story = sys.argv[1]
arg = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
MODEL, LANG = arg("--model", "small"), arg("--lang", "es")

src = next((os.path.join(story, f) for f in ("voice.wav", "voice.mp3", "voice.m4a") if os.path.exists(os.path.join(story, f))), None)
if not src:
    sys.exit("no voice.wav / voice.mp3 / voice.m4a in " + story)
if not src.endswith(".wav"):
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", src, "-ar", "48000", "-ac", "1", os.path.join(story, "voice.wav")], check=True)

from faster_whisper import WhisperModel
lines = [l.strip() for l in open(os.path.join(story, "SCRIPT.md"), encoding="utf-8")
         if l.strip() and not l.strip().startswith(("#", "<!--", "Formato", "Historia", "Ritmo"))]
model = WhisperModel(MODEL, device="auto", compute_type="int8")
segs, _ = model.transcribe(os.path.join(story, "voice.wav"), language=LANG, word_timestamps=True,
                           initial_prompt=" ".join(lines))  # the script as a prompt = correct spelling of names
words = [{"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)} for s in segs for w in s.words]
toks = [(li, re.sub(r"[^\wáéíóúñü]", "", t.lower())) for li, l in enumerate(lines) for t in l.split()]
toks = [t for t in toks if t[1]]
j = 0
for w in words:
    core = re.sub(r"[^\wáéíóúñü]", "", w["w"].lower())
    k = j
    while k < len(toks) and toks[k][1] != core:
        k += 1
    if k < len(toks):
        j = k
    w["line"] = toks[min(j, len(toks) - 1)][0]
    j += 1
json.dump(words, open(os.path.join(story, "words.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print(f"words.json: {len(words)} words (script has {len(toks)}), {words[-1]['e']:.2f} s")
