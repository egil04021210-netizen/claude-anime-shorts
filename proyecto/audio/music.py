# Original score for "El frasco del viento": a gentle pastoral waltz in F major (3/4, 84 bpm), in the spirit of
# hand-made 80s-90s anime film scores (piano, flute, strings, harp, music box) but with its OWN melody: never copy
# or imitate a recognisable theme from any film or composer.
# The score follows the picture (timeline.py reads the video's timing.json):
#   hook + still village: music box alone over a soft pad (nothing moves, the air is still)
#   Lía: the piano takes the theme | setting off: strings + pizzicato walking | the climb: full waltz with flute
#   hilltop silence: one held note | she sits: two piano notes | the wind: harp glissando, string swell, theme tutti
#   night: celesta/music-box lullaby | window: solo piano, last chord with an added ninth, long ring.
import os
import numpy as np
from dsp import SR, ns, rng, pan, place, dbg, make_ir, convolve_st, integrated, lp, hp, write_wav, fades
import anime_instruments as A
import timeline as T

N = ns(T.DUR + 4)  # a few seconds of tail; mix.py cuts to the picture length
BPM = 84
BEAT = 60 / BPM
BAR = 3 * BEAT
F = A.m2f

# theme: (bar, beat, beats, midi). 8 bars, F major.
THEME = [
    (1, 0, 2, 69), (1, 2, 1, 72),
    (2, 0, 3, 77),
    (3, 0, 1, 76), (3, 1, 1, 74), (3, 2, 1, 72),
    (4, 0, 2, 69), (4, 2, 1, 65),
    (5, 0, 2, 70), (5, 2, 1, 74),
    (6, 0, 2, 79), (6, 2, 1, 77),
    (7, 0, 1, 76), (7, 1, 1, 79), (7, 2, 1, 76),
    (8, 0, 3, 77),
]
# chord per bar: (bass midi, chord tones)
CH = {1: (41, [57, 60, 65]), 2: (38, [57, 62, 65]), 3: (46, [58, 62, 65]), 4: (41, [57, 60, 65]),
      5: (43, [58, 62, 67]), 6: (36, [55, 60, 64]), 7: (36, [55, 58, 64]), 8: (41, [57, 60, 65, 67])}


class Score:
    def __init__(self):
        self.tr = {}

    def buf(self, name):
        if name not in self.tr:
            self.tr[name] = np.zeros((2, N))
        return self.tr[name]

    def add(self, name, x, t, p=0.0, g=1.0):
        if t >= T.DUR + 3:
            return
        x = pan(x, p) if np.ndim(x) == 1 else x
        place(self.buf(name), x, t, g)


def theme_notes(t0, t_end, transpose=0, bars=range(1, 9), loop=True):
    """theme events (t, dur, midi) from t0, looping, cut at t_end"""
    ev, k = [], 0
    while True:
        base = t0 + k * 8 * BAR
        for (b, beat, d, m) in THEME:
            if b not in bars:
                continue
            t = base + (b - 1) * BAR + beat * BEAT
            if t >= t_end:
                return ev
            ev.append((t, d * BEAT, m + transpose))
        k += 1
        if not loop:
            return ev


def bars(t0, t_end):
    """(bar index 1..8, bar start time) from t0 until t_end"""
    out, i = [], 0
    while t0 + i * BAR < t_end:
        out.append(((i % 8) + 1, t0 + i * BAR))
        i += 1
    return out


def build():
    S = Score()
    r = rng(5)
    s = T.shot
    end = T.DUR

    # ---- 0-1: still village. Music box theme, very soft pad. Nothing pushes forward.
    t0, t1 = 0.4, s(2)[0]
    S.add("pad", A.strings([F(53), F(57), F(60)], t1 - t0, 0.25, r, att=2.0, rel=2.0, bright=900), t0, g=0.5)
    for (t, d, m) in theme_notes(t0 + 0.6, t1 - 0.3, 12, loop=False):
        S.add("box", A.I.musicbox(F(m), 0.5, r, dur=2.2), t, p=0.15)

    # ---- 2: Lía. Piano theme bars 1-4 + left-hand waltz, her decision lands on bar 5.
    t0, t1 = s(2)[0], s(3)[0]
    for (t, d, m) in theme_notes(t0, t1, 0, loop=False):
        S.add("piano", A.piano(F(m), d * 0.95, 0.5, r), t, p=0.1)
    for (b, tb) in bars(t0, t1):
        bass, tones = CH[b]
        S.add("piano", A.piano(F(bass), BEAT * 0.9, 0.35, r), tb, p=-0.2)
        for k in (1, 2):
            for m in tones:
                S.add("piano", A.piano(F(m), BEAT * 0.5, 0.18, r), tb + k * BEAT, p=-0.1)

    # ---- 3-4: setting off and the climb. Strings, pizzicato steps, harp, flute theme.
    t0, t1 = s(3)[0], s(5)[0]
    walk0 = T.W("salio")
    for (b, tb) in bars(t0, t1):
        bass, tones = CH[b]
        lvl = 0.5 if tb < walk0 else 0.75
        S.add("strings", A.strings([F(m) for m in tones], BAR * 0.98, 0.32 * lvl, r, att=0.5, rel=0.8), tb)
        S.add("bass", A.I.pluck(F(bass), 0.6 * lvl, r, dur=1.0, bright=0.3), tb, p=-0.1)
        if tb >= walk0:
            for k in (1, 2):
                S.add("pizz", A.I.pluck(F(tones[k % len(tones)] + 12), 0.35, r, dur=0.5, bright=0.6), tb + k * BEAT, p=0.3)
            for j, m in enumerate(tones + [tones[0] + 12]):
                S.add("harp", A.harp(F(m + 12), 0.25, r, dur=1.6), tb + j * BEAT * 0.5, p=-0.35)
    for (t, d, m) in theme_notes(max(t0, walk0 - 0.2), t1 - 0.4, 12):
        S.add("flute", A.flute(F(m), d * 0.96, 0.55, r), t, p=0.2)

    # ---- 5: hilltop silence. One high held note, nearly nothing.
    t0, t1 = s(5)[0], s(6)[0]
    S.add("pad", A.strings([F(77)], (t1 - t0) + 0.5, 0.18, r, att=1.0, rel=1.5, bright=1600), t0, g=0.8)

    # ---- 6: she sits, opens the jar. Two piano notes, a question.
    t0, t1 = s(6)[0], s(7)[0]
    S.add("piano", A.piano(F(69), 2.0, 0.32, r), t0 + 0.3, p=0.1)
    S.add("piano", A.piano(F(72), 2.5, 0.28, r), t0 + 0.3 + 2 * BEAT, p=0.1)
    S.add("piano", A.piano(F(62), 3.0, 0.2, r), T.W("destapo") + 0.15, p=-0.1)

    # ---- 7-8: the wind wakes. Harp glissando on "aire", swell, tutti theme from "movió".
    ga = T.W("aire")
    for j in range(18):
        m = [53, 55, 57, 60, 62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86, 89, 91, 93][j]
        S.add("harp", A.harp(F(m), 0.3 + 0.02 * j, r, dur=2.0), ga + j * 0.06, p=-0.4 + j * 0.045)
    gm = T.W("movio")
    S.add("strings", A.strings([F(53), F(60), F(65), F(69)], gm - ga, 0.3, r, att=gm - ga, rel=0.2), ga)
    t0, t1 = gm - 0.05, s(9)[0] + 1.5
    for (b, tb) in bars(t0, t1):
        bass, tones = CH[b]
        S.add("strings", A.strings([F(m) for m in tones] + [F(tones[-1] + 12)], BAR * 0.99, 0.42, r, att=0.12, rel=0.9, bright=3200), tb)
        S.add("bass", A.I.pluck(F(bass), 0.8, r, dur=1.2, bright=0.3), tb, p=-0.1)
        S.add("bass", A.strings([F(bass)], BAR * 0.95, 0.35, r, att=0.1, rel=0.4, bright=600), tb)
        for j, m in enumerate(tones + [tones[0] + 12, tones[1] + 12, tones[0] + 12]):
            S.add("harp", A.harp(F(m + 12), 0.3, r, dur=1.8), tb + j * BEAT * 0.5, p=-0.35)
    for (t, d, m) in theme_notes(t0, s(9)[0] - 0.3, 12):
        S.add("flute", A.flute(F(m), d * 0.97, 0.7, r), t, p=0.2)
        S.add("glock", A.I.glock(F(m + 12), 0.25, r), t, p=0.35)
        S.add("strings", A.strings([F(m)], d * 0.98, 0.3, r, att=0.08, rel=0.5, bright=3500), t)

    # ---- 9: night lullaby. Celesta theme, soft pad, windmills turning.
    t0, t1 = s(9)[0] + 0.6, s(10)[0]
    S.add("pad", A.strings([F(53), F(60), F(65)], t1 - t0 + 1.5, 0.25, r, att=1.5, rel=2.0, bright=1100), t0 - 0.6)
    for (t, d, m) in theme_notes(t0, t1, 12, bars=range(1, 9)):
        S.add("box", A.celesta(F(m), 0.45, r), t, p=0.2)
    for (b, tb) in bars(t0, t1):
        bass, tones = CH[b]
        S.add("harp", A.harp(F(bass + 12), 0.3, r, dur=2.0), tb, p=-0.3)

    # ---- 10: window. Solo piano theme bars 5-8 then the last chord with an added ninth.
    t0 = s(10)[0] + 0.2
    last = None
    for (t, d, m) in theme_notes(t0 - 4 * BAR, end - 2.5, 0, bars=range(5, 9), loop=False):
        if t < t0:
            continue
        S.add("piano", A.piano(F(m), d * 0.98, 0.42, r), t, p=0.1)
        last = t + d
    for (b, tb) in bars(t0 - 4 * BAR, (last or end - 2.5)):
        if tb < t0 - 0.01:
            continue
        bass, tones = CH[b + 4 if b <= 4 else b]
        S.add("piano", A.piano(F(bass), BAR * 0.95, 0.28, r), tb, p=-0.2)
    tf = max(last or 0, end - 4.2)
    for m in (41, 53, 60, 64, 67, 69):
        S.add("piano", A.piano(F(m), 4.0, 0.3, r, tail=3.0), tf + (m - 41) * 0.012, p=-0.2 + (m - 41) * 0.012)
    return S


GAIN = {"pad": 0.7, "box": 0.9, "piano": 1.0, "strings": 0.85, "bass": 0.8, "pizz": 0.6, "harp": 0.7, "flute": 0.8, "glock": 0.35}


def render(S, ref=-20.0):
    dry = np.zeros((2, N))
    send = np.zeros((2, N))
    for name, b in S.tr.items():
        g = GAIN.get(name, 1.0)
        dry += b * g
        send += b * g * (0.35 if name in ("piano", "flute", "strings", "box", "pad") else 0.25)
    ir = make_ir(2.6, 11, hf=1.3)  # warm hall
    wet = convolve_st(send, ir)
    x = hp(dry + wet * 0.55, 35)
    lu = integrated(x)
    return x * dbg(ref - lu)


if __name__ == "__main__":
    x = render(build())
    os.makedirs(os.path.join(T.HERE, "out"), exist_ok=True)
    write_wav(os.path.join(T.HERE, "out", "music.wav"), x)
    print("music.wav", x.shape[1] / SR, "s, LUFS", round(integrated(x), 1))
