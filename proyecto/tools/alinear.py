# Gives every spoken word its script line ("line" = shot), for tools/voice_tts.py and tools/words_whisper.py.
#
# The voice never matches the script token by token: edge-tts splits words glued by a dialogue dash
# ("—Madre—dijo" -> "Madre", "dijo"), Whisper mishears or merges words, numbers may be read out, etc.
# The old greedy matcher jumped to the end of the script on the first word it could not find, so every later
# word landed on the last line and tools/timing.py crashed on the empty shots. This one aligns the two word
# sequences globally (difflib), and places the words it cannot match between their matched neighbours,
# so one odd word never shifts the rest of the story.
#
#   from alinear import asignar_lineas
#   asignar_lineas(words, lines)   # words: [{"w": ...}, ...] in spoken order; adds w["line"]
#   python tools/alinear.py stories/<name>   # re-checks an existing words.json and prints words per line
import difflib, re


def nucleo(t):
    return re.sub(r"[^\w]", "", t.lower().replace("_", ""))


def tokens(lines):
    """Script tokens as (line, core). Dashes split words, like the voice engines do."""
    out = []
    for li, l in enumerate(lines):
        for t in re.split(r"[\s—–-]+", l):
            c = nucleo(t)
            if c:
                out.append((li, c))
    return out


def asignar_lineas(words, lines):
    toks = tokens(lines)
    if not toks or not words:
        for w in words:
            w["line"] = 0
        return words
    cores = [nucleo(w["w"]) for w in words]
    sm = difflib.SequenceMatcher(None, cores, [c for _, c in toks], autojunk=False)
    anchors = [(i + k, j + k) for i, j, n in sm.get_matching_blocks() for k in range(n)]
    # fixed ends so every word sits between two anchors
    anchors = [(-1, -1)] + anchors + [(len(words), len(toks))]
    for (i0, t0), (i1, t1) in zip(anchors, anchors[1:]):
        if 0 <= i0 < len(words):
            words[i0]["line"] = toks[t0][0]
        for i in range(i0 + 1, i1):  # unmatched words: spread them over the unmatched script tokens
            t = t0 + (i - i0) * (t1 - t0) / (i1 - i0)
            words[i]["line"] = toks[min(max(round(t), 0), len(toks) - 1)][0]
    # never go backwards in the script
    last = 0
    for w in words:
        w["line"] = last = max(last, w["line"])
    return words


if __name__ == "__main__":
    import json, os, sys
    from collections import Counter
    story = sys.argv[1]
    lines = [l.strip() for l in open(os.path.join(story, "SCRIPT.md"), encoding="utf-8")
             if l.strip() and not l.strip().startswith(("#", "<!--", "Formato", "Historia", "Ritmo"))]
    words = json.load(open(os.path.join(story, "words.json"), encoding="utf-8"))
    before = [w.get("line") for w in words]
    asignar_lineas(words, lines)
    n = Counter(w["line"] for w in words)
    for li, l in enumerate(lines):
        print(f"  {li:>2}  {n.get(li, 0):>3} palabras  {l[:60]}")
    print("igual que words.json" if before == [w["line"] for w in words] else "DISTINTO de words.json")
