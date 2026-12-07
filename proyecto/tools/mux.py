# Put the sound mix on the rendered picture (Remotion writes a silent track: take video from 0, audio from 1).
# Usage: python tools/mux.py out/<name>/video_noaudio.mp4 audio/out/mix.wav out/<name>/<name>_final.mp4
import subprocess, sys

v, a, o = sys.argv[1:4]
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", v, "-i", a, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
                "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-shortest", "-movflags", "+faststart", o], check=True)
print("->", o)
