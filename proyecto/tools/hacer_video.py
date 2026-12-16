# ONE COMMAND: script -> narration -> timing -> sound -> picture -> final mp4.
#
#   python tools/hacer_video.py                          (the example story, its own style)
#   python tools/hacer_video.py cuento --estilo vangogh  (same story, Van Gogh look)
#   python tools/hacer_video.py cuento --estilo vangogh --2k --subtitulos
#
# Options:
#   <nombre>              story folder stories/<nombre> (default: cuento). Two kinds of story:
#                           - GENERIC (recommended): stories/<nombre>/SCRIPT.md + escenas.json, no code at all
#                             (composition "Generico": places, characters, actions and camera come from escenas.json)
#                           - with its own code: src/videos/<nombre>/ (cuento, huerfanito)
#   --estilo X            anime | vangogh (default: the STYLE in story.ts)
#   --voz V               Edge TTS voice (default es-EC-AndreaNeural), e.g. es-EC-LuisNeural, es-MX-DaliaNeural
#   --velocidad -8%       speaking rate
#   --mi-voz              use stories/<nombre>/voice.wav that YOU recorded (timings with faster-whisper)
#   --reusar-voz          keep the existing voice.wav + words.json (no new narration)
#   --sin-voz             no narration: estimated timings, music + effects only
#   --2k                  1440x2560 final (default 1080x1920)
#   --subtitulos          burn in subtitles
#   --prueba              only 8 preview stills (fast check of the look), no video
#   --hilos N             render tabs (default 3, or fewer on a PC with fewer cores; lower it if a render times out)
#   --publicar [youtube,facebook,instagram,tiktok]   publish everywhere afterwards (tools/publicar.py; asks
#                         once; needs --para-ninos / --no-para-ninos for YouTube; --programar schedules)
#   --subir [privado|oculto|publico]   only YouTube, afterwards (tools/subir_youtube.py, needs
#                         --para-ninos or --no-para-ninos; --programar "AAAA-MM-DD HH:MM" schedules it)
# The result: out/<nombre>/<nombre>_<estilo>.mp4 (and it opens when done, on Windows).
import json, os, shutil, subprocess, sys, time, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
args = sys.argv[1:]
flag = lambda f: f in args
def opt(f, d=None):
    i = args.index(f) + 1 if f in args else -1
    return args[i] if 0 < i < len(args) and not args[i].startswith("--") else d

VALUED = ("--estilo", "--voz", "--velocidad", "--hilos", "--subir", "--programar", "--publicar")
pos = [a for i, a in enumerate(args) if not a.startswith("--") and (i == 0 or args[i - 1] not in VALUED)]
name = pos[0] if pos else "cuento"
story, video = f"stories/{name}", f"src/videos/{name}"
GENERIC = os.path.exists(f"{story}/escenas.json") and not os.path.isdir(video)
if GENERIC:
    video = story          # the generic story keeps its timing.json next to its script
comp = ("Generico" if GENERIC else name[:1].upper() + name[1:]) + ("2K" if flag("--2k") else "")
WIN = os.name == "nt"
PY = sys.executable
NPX = shutil.which("npx.cmd" if WIN else "npx") or "npx"
T0 = time.time()


def step(n, msg):
    print(f"\n=== {n}. {msg}  [{time.time() - T0:5.0f} s]", flush=True)


def run(cmd, env=None, check=True):
    print("   $", " ".join(cmd), flush=True)
    r = subprocess.run(cmd, env={**os.environ, **(env or {})})
    if r.returncode and check:
        sys.exit(f"\nFALLÓ el paso anterior (código {r.returncode}). Copia el error de arriba y pásaselo a Claude.")
    return r.returncode == 0


for need in ("ffmpeg", "node"):
    if not shutil.which(need):
        sys.exit(f"No encuentro '{need}'. Instálalo (README) y abre una terminal nueva.")
if not os.path.isdir("node_modules"):
    step(0, "instalando dependencias de Node (solo la primera vez)")
    run([shutil.which("npm.cmd" if WIN else "npm") or "npm", "install"])
if not os.path.exists(f"{story}/SCRIPT.md") or not (GENERIC or os.path.isdir(video)):
    sys.exit(f"Falta {story}/SCRIPT.md y {story}/escenas.json (o el código {video}/). Pide a Claude que prepare el cuento '{name}'.")


def script_lines():
    out = []
    for l in open(f"{story}/SCRIPT.md", encoding="utf-8"):
        l = l.strip()
        if l and not l.startswith(("#", "<!--", "Formato", "Historia", "Ritmo")):
            out.append(l)
    return out


# style: --estilo, or escenas.json "estilo" (generic), or the STYLE constant of story.ts
if GENERIC:
    try:
        PLAN = json.load(open(f"{story}/escenas.json", encoding="utf-8"))
    except json.JSONDecodeError as e:
        sys.exit(f"escenas.json tiene un error de formato (línea {e.lineno}, columna {e.colno}): {e.msg}")
    n_lines, n_shots = len(script_lines()), len(PLAN.get("planos", []))
    if n_lines != n_shots:
        sys.exit(f"El guion tiene {n_lines} líneas pero escenas.json tiene {n_shots} planos: debe haber un plano por línea.")
    missing = sorted({c["quien"] for p in PLAN["planos"] for c in p.get("personajes", []) if c["quien"] not in PLAN.get("reparto", {})})
    if missing:
        sys.exit(f"escenas.json usa personajes que no están en el reparto: {', '.join(missing)}")
    default_style = PLAN.get("estilo", "anime")
else:
    src = open(f"{video}/story.ts", encoding="utf-8").read()
    default_style = (src.split('export const STYLE: StyleName = "')[1].split('"')[0]) if 'export const STYLE: StyleName = "' in src else "anime"
style = opt("--estilo", default_style)
if style not in ("anime", "vangogh"):
    sys.exit("--estilo debe ser anime o vangogh")
props = {"style": style, "subs": flag("--subtitulos")}

# 1. narration ------------------------------------------------------------------------------------------
if flag("--sin-voz"):
    step(1, "sin voz: tiempos estimados")
    run([PY, "tools/timing.py", story, video, "--estimate"])
    if os.path.exists(f"{story}/voice.wav"):
        os.replace(f"{story}/voice.wav", f"{story}/voice_desactivada.wav")
else:
    if flag("--mi-voz"):
        step(1, "tu voz grabada -> tiempos por palabra (faster-whisper)")
        run([PY, "tools/words_whisper.py", story])
    elif flag("--reusar-voz") and os.path.exists(f"{story}/voice.wav") and os.path.exists(f"{story}/words.json"):
        step(1, "reutilizando la voz existente")
    else:
        step(1, "narración con voz neural gratis (necesita internet)")
        ok = run([PY, "tools/voice_tts.py", story, "--voice", opt("--voz", "es-EC-AndreaNeural"), "--rate", opt("--velocidad", "-8%")], check=False)
        if not ok:
            # plan B: the free voice service failed (no internet, service changed). Keep going instead of aborting.
            script_t = os.path.getmtime(f"{story}/SCRIPT.md")
            have = all(os.path.exists(f"{story}/{f}") and os.path.getmtime(f"{story}/{f}") >= script_t for f in ("voice.wav", "words.json"))
            if have:
                print("\n   ! La voz no se pudo generar: uso la narración anterior (el guion no cambió desde entonces).")
            else:
                print("\n   ! La voz no se pudo generar y no hay una narración válida guardada.")
                print("     Sigo SIN VOZ (tiempos estimados). Para narrar después: graba stories/<nombre>/voice.wav y usa --mi-voz.")
                args.append("--sin-voz")
                run([PY, "tools/timing.py", story, video, "--estimate"])
                if os.path.exists(f"{story}/voice.wav"):
                    os.replace(f"{story}/voice.wav", f"{story}/voice_desactivada.wav")
    if not flag("--sin-voz"):
        step(2, "sincronizando planos con las palabras")
        run([PY, "tools/timing.py", story, video])

# 3. Remotion's Chrome (works round the unzip hang with new Node versions) -------------------------------
base = os.path.join("node_modules", ".remotion", "chrome-headless-shell")
exe = os.path.join(base, "win64", "chrome-headless-shell-win64", "chrome-headless-shell.exe") if WIN else None
if WIN and not os.environ.get("CHROME") and not os.path.exists(exe):
    step(3, "preparando el Chrome de Remotion (solo la primera vez)")
    zp = os.path.join(base, "chrome-headless-shell-win64.zip")
    p = subprocess.Popen([NPX, "remotion", "browser", "ensure"])
    last, stable = -1, 0
    while p.poll() is None and not os.path.exists(exe):
        time.sleep(3)
        sz = os.path.getsize(zp) if os.path.exists(zp) else -1
        stable = stable + 1 if sz == last and sz > 50_000_000 else 0
        last = sz
        if stable >= 5:  # download finished but the unzip hangs: do it ourselves
            p.kill()
            break
    if not os.path.exists(exe) and os.path.exists(zp):
        print("   descomprimiendo Chrome…")
        zipfile.ZipFile(zp).extractall(os.path.join(base, "win64"))
    if not os.path.exists(exe):
        sys.exit("No pude preparar Chrome. Ejecuta: npx.cmd remotion browser ensure  y avisa a Claude.")

out = f"out/{name}"
os.makedirs(out, exist_ok=True)
if GENERIC:   # the generic composition gets the whole story as props
    props.update({"plan": PLAN, "timing": json.load(open(f"{story}/timing.json", encoding="utf-8"))})
props_file = f"{out}/props.json"
json.dump(props, open(props_file, "w", encoding="utf-8"), ensure_ascii=False)
if flag("--prueba"):
    step(4, f"8 fotogramas de prueba en estilo {style}")
    total = json.load(open(f"{video}/timing.json", encoding="utf-8"))["total"]
    frames = ",".join(str(int(total * f)) for f in (0.04, 0.2, 0.33, 0.45, 0.55, 0.68, 0.82, 0.95))
    run(["node", "scripts/stills.mjs", f"{out}/{style}_", frames, "0.5", comp], env={"STYLE": style, "PROPS": props_file})
    if os.path.exists(f"{story}/voice_desactivada.wav"):
        os.replace(f"{story}/voice_desactivada.wav", f"{story}/voice.wav")
    print(f"\nListo: fotogramas en {out}/{style}_*.jpg")
    if WIN: os.startfile(os.path.abspath(out))
    sys.exit(0)

# 4. sound ------------------------------------------------------------------------------------------------
step(4, "música + efectos + voz (mezcla a -14 LUFS)")
run([PY, "audio/mix.py"], env={"STORY": name})
if flag("--sin-voz") and os.path.exists(f"{story}/voice_desactivada.wav"):
    os.replace(f"{story}/voice_desactivada.wav", f"{story}/voice.wav")

# 5. picture ----------------------------------------------------------------------------------------------
step(5, f"renderizando la imagen ({comp}, estilo {style}) - lo más largo")
silent = f"{out}/video_noaudio.mp4"
# props go in a file (written above): JSON quotes do not survive Windows' npx.cmd / cmd.exe
run([NPX, "remotion", "render", "src/index.ts", comp, silent, "--codec", "h264", "--crf", "16" if flag("--2k") else "18",
     "--concurrency", opt("--hilos", str(min(3, os.cpu_count() or 2))), "--timeout", "180000", f"--props={props_file}"]
    + ([f"--browser-executable={os.environ['CHROME']}"] if os.environ.get("CHROME") else [])
    + ([f"--gl={os.environ['GL']}"] if os.environ.get("GL") else []))

# 6. final mp4 --------------------------------------------------------------------------------------------
step(6, "uniendo imagen y sonido")
final = f"{out}/{name}_{style}{'_2K' if flag('--2k') else ''}.mp4"
run([PY, "tools/mux.py", silent, "audio/out/mix.wav", final])
print(f"\n*** LISTO en {(time.time() - T0) / 60:.1f} min: {final}")
if flag("--publicar"):
    step(7, "publicando en las redes")
    pub = [PY, "tools/publicar.py", name, "--video", final, "--en", opt("--publicar", "youtube,facebook,instagram,tiktok")]
    pub += [f for f in ("--para-ninos", "--no-para-ninos") if flag(f)]
    if opt("--programar"):
        pub += ["--programar", opt("--programar")]
    run(pub, check=False)
elif flag("--subir"):
    step(7, "subiendo a YouTube")
    up = [PY, "tools/subir_youtube.py", name, "--video", final, "--privacidad", opt("--subir", "privado")]
    up += [f for f in ("--para-ninos", "--no-para-ninos") if flag(f)]
    if opt("--programar"):
        up += ["--programar", opt("--programar")]
    run(up, check=False)
if WIN:
    os.startfile(os.path.abspath(final))
