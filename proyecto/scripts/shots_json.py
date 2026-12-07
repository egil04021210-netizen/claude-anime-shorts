# Writes out/<name>/shots.json (shot ranges, crossfade windows, flashes, kicks) for scripts/short_qa.py,
# from timing.json + the xfade / flash / kicks numbers in story.ts.
# Usage: python scripts/shots_json.py <name>
import json, os, re, sys
name = sys.argv[1] if len(sys.argv) > 1 else "cuento"
T = json.load(open(f"src/videos/{name}/timing.json", encoding="utf-8"))
src = open(f"src/videos/{name}/story.ts", encoding="utf-8").read()
shots = [{"id": i, "a": s["a"], "b": s["b"]} for i, s in enumerate(T["shots"])]
# each shot block in SHOTS starts with "// <n> "
blocks = re.split(r"\n  // (\d+) ", src.split("export const SHOTS")[1])
xfade, planned = [], []
for k in range(1, len(blocks), 2):
    i, body = int(blocks[k]), blocks[k + 1]
    m = re.search(r"xfade: (\d+)", body)
    if m: xfade.append([shots[i]["a"], shots[i]["a"] + int(m.group(1))])
    if "flash:" in body or "kicks:" in body:  # word-timed: mark the whole shot's second half as planned motion
        planned.append([shots[i]["a"], shots[i]["b"]])
    m = re.search(r"fadeOut: (\d+)", body)
    if m: planned.append([shots[i]["b"] - int(m.group(1)), shots[i]["b"]])
os.makedirs(f"out/{name}", exist_ok=True)
json.dump({"shots": shots, "xfade": xfade, "planned": planned}, open(f"out/{name}/shots.json", "w"), indent=1)
print(len(shots), "shots; xfade", xfade, "; planned", planned)
