# Narration with a free neural voice (Microsoft Edge TTS, needs internet) + exact word timings in one step.
#   pip install edge-tts
#   python tools/voice_tts.py stories/<name> [--voice es-EC-AndreaNeural] [--rate -8%] [--pitch +0Hz]
# Writes stories/<name>/voice.wav (48 kHz mono) and stories/<name>/words.json, then run:
#   python tools/timing.py stories/<name> src/videos/<name>
# Good Spanish voices: es-EC-AndreaNeural, es-EC-LuisNeural, es-MX-DaliaNeural, es-MX-JorgeNeural, es-CO-SalomeNeural,
# es-ES-ElviraNeural, es-AR-ElenaNeural. List them all with:  edge-tts --list-voices | findstr es-
# One steady, warm tone for the whole tale (no acting per line). Slightly slow (-5 % .. -12 %) suits stories.
import asyncio, json, os, subprocess, sys
from alinear import asignar_lineas

story = sys.argv[1]
arg = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
VOICE, RATE, PITCH = arg("--voice", "es-EC-AndreaNeural"), arg("--rate", "-8%"), arg("--pitch", "+0Hz")

lines = []
for l in open(os.path.join(story, "SCRIPT.md"), encoding="utf-8"):
    l = l.strip()
    if l and not l.startswith(("#", "<!--", "Formato", "Historia", "Ritmo")):
        lines.append(l)
text = "\n".join(lines)


async def main():
    import edge_tts
    try:
        com = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH, boundary="WordBoundary")
    except TypeError:  # older edge-tts: word boundaries are the default
        com = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH)
    audio, words = bytearray(), []
    async for ch in com.stream():
        if ch["type"] == "audio":
            audio += ch["data"]
        elif ch["type"] == "WordBoundary":
            s = ch["offset"] / 1e7
            words.append({"w": ch["text"], "s": round(s, 3), "e": round(s + ch["duration"] / 1e7, 3)})
    mp3 = os.path.join(story, "voice.mp3")
    open(mp3, "wb").write(audio)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", mp3, "-ar", "48000", "-ac", "1", os.path.join(story, "voice.wav")], check=True)
    # give every word its script line (edge-tts drops punctuation and splits dashed words): tools/alinear.py
    asignar_lineas(words, lines)
    json.dump(words, open(os.path.join(story, "words.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print(f"voice.wav + words.json: {len(words)} words, {words[-1]['e']:.2f} s ({VOICE}, rate {RATE})")

try:
    asyncio.run(main())
except ModuleNotFoundError:
    sys.exit("   Falta el paquete de voz: ejecuta  pip install edge-tts  y vuelve a intentar.")
except Exception as e:  # sin internet, servicio caído o cambiado: un mensaje corto en vez de un error largo
    msg = str(e).splitlines()[0][:160] if str(e) else type(e).__name__
    sys.exit(f"   No pude generar la voz ({type(e).__name__}: {msg}).\n   ¿Hay internet? Si el servicio de voz falla, usa tu propia grabación con --mi-voz.")
