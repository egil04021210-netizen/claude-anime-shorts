# Final mix: voice (gain only, never processed) + score (ducked under the words) + SFX.
# Levels relative to the voice: music bed -11 LU, SFX -15 LU (user standard; change MUSIC_LU / SFX_LU).
# Without a voice yet (picture-first workflow), music and SFX are mixed alone so the cut can be watched with sound.
# Master: -14 LUFS integrated (YouTube Shorts / TikTok / Reels), true peak <= -1 dBTP, exact picture length, 48 kHz.
# Writes out/mix.wav, out/stem_*.wav and out/cues.md.
# Usage: python audio/mix.py            (STORY=<name> to pick another story folder)
import os, subprocess, time
import numpy as np
from scipy import ndimage
from dsp import SR, ns, st, dbg, read_wav, write_wav, integrated, true_peak, lra, fades
import timeline as T
import importlib, music, sfx

# a story can bring its own score + effects: audio/sonido_<story>.py with build_music() and build_sfx()
# a generic story (stories/<name>/escenas.json, no code of its own) gets sonido_generico.py, built from its plan
try:
    STORY_SOUND = importlib.import_module(f"sonido_{T.NAME}")
except ModuleNotFoundError:
    STORY_SOUND = importlib.import_module("sonido_generico") if T.PLAN else None

OUT = os.path.join(T.HERE, "out")
VOICE = os.path.join(T.ROOT, "stories", T.NAME, "voice.wav")
N = ns(T.DUR)
TARGET = -14.0
CEIL = -1.2
MUSIC_LU, SFX_LU = -11.0, -15.0
DUCK_DB = -4.0


def log(*a):
    print(f"[{time.strftime('%H:%M:%S')}]", *a, flush=True)


def fit(x):
    x = st(x)
    return x[:, :N] if x.shape[1] >= N else np.pad(x, ((0, 0), (0, N - x.shape[1])))


def load_voice():
    if not os.path.exists(VOICE):
        return None
    tmp = os.path.join(OUT, "_voice48k.wav")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", VOICE, "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s24le", tmp], check=True)
    v, _ = read_wav(tmp)
    return fit(v[0])


def duck_curve():
    g = np.zeros(N)
    for a, b in T.speech_spans():
        g[max(0, ns(a - 0.08)):min(N, ns(b + 0.15))] = 1
    g = ndimage.uniform_filter1d(g, ns(0.25))
    return dbg(DUCK_DB * g)


def limiter(x, ceil_db=CEIL, rel=0.08):
    c = dbg(ceil_db)
    peak = np.abs(x).max(0)
    peak = ndimage.maximum_filter1d(peak, ns(0.004))
    gain = np.minimum(1.0, c / np.maximum(peak, 1e-9))
    # smooth release (gain can only drop instantly, recover slowly)
    a = np.exp(-1 / (rel * SR))
    out = np.empty_like(gain)
    g = 1.0
    for i in range(0, len(gain), 64):  # block-wise for speed
        m = gain[i:i + 64].min()
        g = m if m < g else g * a ** 64 + m * (1 - a ** 64)
        out[i:i + 64] = g
    out = ndimage.uniform_filter1d(out, ns(0.003))
    return x * out[None, :]


def main():
    os.makedirs(OUT, exist_ok=True)
    if STORY_SOUND:
        log(f"score + sfx from {STORY_SOUND.__name__}.py")
        m = fit(music.render(STORY_SOUND.build_music()))
        sf = fit(sum(STORY_SOUND.build_sfx().values()))
    else:
        log("score"); m = fit(music.render(music.build()))
        log("sfx"); sf = fit(sum(sfx.build().values()))
    v = load_voice()
    if v is not None:
        vl = integrated(v)
        m = m * dbg(vl + MUSIC_LU - integrated(m)) * duck_curve()[None, :]
        sf = sf * dbg(vl + SFX_LU - integrated(sf))
        x = v + m + sf
        log(f"voice {vl:.1f} LUFS")
    else:
        log("no voice.wav yet: music + sfx only")
        m = m * dbg(-16 - integrated(m))
        sf = sf * dbg(-16 + SFX_LU - MUSIC_LU - integrated(sf))
        x = m + sf
    g = dbg(TARGET - integrated(x))
    x, m, sf = x * g, m * g, sf * g
    x = limiter(x)
    tp = true_peak(x)
    if tp > -1.0:  # inter-sample peaks the sample-peak limiter cannot see
        x = limiter(x * dbg(-1.0 - tp), CEIL - (tp + 1.0))
        x *= dbg(min(0.0, -1.0 - true_peak(x)))
    x[:, -ns(0.05):] *= np.linspace(1, 0, ns(0.05))[None, :]
    write_wav(os.path.join(OUT, "mix.wav"), x)
    write_wav(os.path.join(OUT, "stem_music.wav"), m)
    write_wav(os.path.join(OUT, "stem_sfx.wav"), sf)
    if v is not None:
        write_wav(os.path.join(OUT, "stem_voice.wav"), v * g)
    rep = f"mix.wav {x.shape[1] / SR:.3f} s | {integrated(x):.1f} LUFS | LRA {lra(x):.1f} LU | TP {true_peak(x):.1f} dBTP"
    log(rep)
    with open(os.path.join(OUT, "cues.md"), "w", encoding="utf-8") as f:
        f.write(f"# Sound cues ({T.NAME})\n\n{rep}\n\n| t (s) | frame | event | note |\n|---|---|---|---|\n")
        for t, name, note in sorted(sfx.CUES):
            f.write(f"| {t:.2f} | {round(t * T.FPS)} | {name} | {note} |\n")


if __name__ == "__main__":
    main()
