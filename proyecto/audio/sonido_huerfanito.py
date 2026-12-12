# Original score + sound effects for "El huerfanito" (adapted from Pablo Palacio).
# A slow lullaby-waltz in D minor (3/4, 72 bpm) with its OWN melody: music box for the little boy, piano, strings,
# harp, celesta at night, the parish bell at sunset, and a last D-major chord at dawn.
# mix.py uses build_music() / build_sfx() from here when STORY=huerfanito (sonido_<story>.py).
import numpy as np
from dsp import SR, ns, rng, pan, place, lp, hp, fades, widen
import anime_instruments as A
import timeline as T
import music as M
import sfx as X

BPM = 72
BEAT = 60 / BPM
BAR = 3 * BEAT
F = A.m2f

THEME = [  # (bar, beat, beats, midi), D minor
    (1, 0, 2, 69), (1, 2, 1, 74),
    (2, 0, 2, 77), (2, 2, 1, 76),
    (3, 0, 1, 74), (3, 1, 1, 72), (3, 2, 1, 69),
    (4, 0, 3, 74),
    (5, 0, 2, 70), (5, 2, 1, 74),
    (6, 0, 2, 79), (6, 2, 1, 77),
    (7, 0, 1, 76), (7, 1, 1, 74), (7, 2, 1, 73),
    (8, 0, 3, 74),
]
CH = {1: (38, [57, 62, 65]), 2: (46, [58, 62, 65]), 3: (41, [57, 60, 65]), 4: (38, [57, 62, 65]),
      5: (43, [58, 62, 67]), 6: (46, [58, 62, 65]), 7: (45, [57, 61, 64]), 8: (38, [57, 62, 65])}


def theme(t0, t_end, tr=0, bars=range(1, 9), loop=True):
    ev, k = [], 0
    while True:
        base = t0 + k * 8 * BAR
        for (b, beat, d, m) in THEME:
            if b not in bars:
                continue
            t = base + (b - 1) * BAR + beat * BEAT
            if t >= t_end:
                return ev
            ev.append((t, d * BEAT, m + tr))
        k += 1
        if not loop:
            return ev


def bars(t0, t_end):
    out, i = [], 0
    while t0 + i * BAR < t_end:
        out.append(((i % 8) + 1, t0 + i * BAR))
        i += 1
    return out


def bell(r, f=196.0, dur=6.0):
    """church bell: inharmonic partials (hum, prime, tierce, quint, nominal), long decay"""
    n = ns(dur)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for ratio, amp, tau in ((0.5, 0.5, 4.5), (1.0, 0.8, 3.2), (1.19, 0.55, 2.4), (1.5, 0.35, 2.0), (2.0, 0.6, 1.6), (2.52, 0.25, 1.0), (3.0, 0.18, 0.8)):
        out += amp * np.sin(2 * np.pi * f * ratio * t + r.uniform(0, 6.28)) * np.exp(-t / tau)
    strike = lp(r.standard_normal(ns(0.03)), 3000) * np.linspace(1, 0, ns(0.03))
    out[: len(strike)] += strike * 0.6
    return fades(out * 0.3, 0.001, 0.3)


def howl(r, dur=2.6):
    """a dog howling far away: a gliding voice-like tone with vibrato, filtered by distance"""
    n = ns(dur)
    t = np.arange(n) / SR
    f0 = r.uniform(520, 620)
    f = f0 * (1 + 0.25 * np.sin(np.pi * t / dur) - 0.12 * t / dur) * (1 + 0.012 * np.sin(2 * np.pi * 5.5 * t))
    ph = 2 * np.cumsum(np.pi * f / SR)
    x = np.sin(ph) + 0.35 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5
    return fades(lp(x * env, 1800) * 0.12, 0.05, 0.3)


def build_music():
    S = M.Score()
    r = rng(23)
    s = T.shot
    end = T.DUR

    # 0-1: the house. Music box theme over a soft pad.
    t0, t1 = 0.3, s(2)[0]
    S.add("pad", A.strings([F(50), F(57), F(62)], t1 - t0 + 1, 0.22, r, att=2.0, rel=2.0, bright=900), t0, g=0.5)
    for (t, d, m) in theme(t0 + 0.5, t1 - 0.2, 12, loop=False):
        S.add("box", A.I.musicbox(F(m), 0.45, r, dur=2.4), t, p=0.15)

    # 2: the goodbye. Piano theme, strings swell on "sollozos".
    t0, t1 = s(2)[0], s(3)[0]
    for (t, d, m) in theme(t0 + 0.2, t1, 0, loop=False):
        S.add("piano", A.piano(F(m), d * 0.95, 0.42, r), t, p=0.1)
    for (b, tb) in bars(t0 + 0.2, t1):
        bass, tones = CH[b]
        S.add("piano", A.piano(F(bass), BEAT * 0.9, 0.3, r), tb, p=-0.2)
        for k in (1, 2):
            for m in tones:
                S.add("piano", A.piano(F(m), BEAT * 0.5, 0.14, r), tb + k * BEAT, p=-0.1)
    ws = T.W("respondio")
    S.add("strings", A.strings([F(57), F(62), F(65), F(69)], t1 - ws + 1.0, 0.3, r, att=1.2, rel=1.5, bright=1800), ws)

    # 3: "nunca llegó". One music-box note left alone, a low held D.
    t0, t1 = s(3)[0], s(4)[0]
    S.add("box", A.I.musicbox(F(86), 0.4, r, dur=3.0), t0 + 0.3, p=0.2)
    S.add("pad", A.strings([F(38), F(50)], t1 - t0 + 0.8, 0.25, r, att=0.8, rel=1.2, bright=600), t0)

    # 4-5: growing up, looking at the sky. Piano + strings; the flute takes the theme on "Vuelve".
    t0, t1 = s(4)[0], s(6)[0]
    for (b, tb) in bars(t0, t1):
        bass, tones = CH[b]
        S.add("strings", A.strings([F(m) for m in tones], BAR * 0.98, 0.26, r, att=0.6, rel=0.9), tb)
        S.add("bass", A.I.pluck(F(bass), 0.5, r, dur=1.2, bright=0.25), tb, p=-0.1)
    for (t, d, m) in theme(t0 + 0.3, T.W("vuelve") - 0.3, 0, loop=False):
        S.add("piano", A.piano(F(m), d * 0.95, 0.4, r), t, p=0.1)
    for (t, d, m) in theme(T.W("vuelve") - 0.1, t1 - 0.2, 12, bars=range(5, 9), loop=False):
        S.add("flute", A.flute(F(m), d * 0.96, 0.6, r), t, p=0.2)

    # 6: the walk to the churchyard with the crown. Pizzicato steps, harp, strings theme.
    t0, t1 = s(6)[0], s(7)[0]
    for (b, tb) in bars(t0, t1):
        bass, tones = CH[b]
        S.add("strings", A.strings([F(m) for m in tones], BAR * 0.98, 0.24, r, att=0.4, rel=0.8), tb)
        S.add("bass", A.I.pluck(F(bass), 0.55, r, dur=1.0, bright=0.3), tb, p=-0.1)
        for k in (1, 2):
            S.add("pizz", A.I.pluck(F(tones[k % len(tones)] + 12), 0.3, r, dur=0.5, bright=0.5), tb + k * BEAT, p=0.3)
        for j, m in enumerate(tones):
            S.add("harp", A.harp(F(m + 12), 0.2, r, dur=1.6), tb + j * BEAT * 0.5, p=-0.35)
    for (t, d, m) in theme(t0 + 0.2, t1 - 0.3, 0):
        S.add("strings", A.strings([F(m)], d * 0.98, 0.3, r, att=0.15, rel=0.5, bright=2800), t, p=0.15)

    # 7: searching. Thin, questioning piano notes, then nothing on "no existía".
    t0, t1 = s(7)[0], T.W("existia")
    for j, m in enumerate((74, 77, 76, 74, 72, 69)):
        t = t0 + 0.4 + j * BEAT * 1.4
        if t < t1 - 0.3:
            S.add("piano", A.piano(F(m), BEAT * 1.2, 0.3, r), t, p=0.1)
    S.add("pad", A.strings([F(62), F(63)], 2.5, 0.16, r, att=0.4, rel=1.8, bright=1500), t1, g=0.8)  # a dissonant sigh

    # 8: "Todo se acaba". Low strings chord when he falls; the bell (sound file: build_sfx).
    t0 = T.W("cayo")
    S.add("strings", A.strings([F(38), F(45), F(50), F(53)], s(9)[0] - t0 + 1.5, 0.4, r, att=0.25, rel=2.0, bright=1100), t0)

    # 9: night. Celesta theme, slow pad: the stars.
    t0, t1 = s(9)[0] + 0.8, s(10)[0]
    S.add("pad", A.strings([F(50), F(57), F(62)], t1 - t0 + 2.5, 0.22, r, att=2.0, rel=2.0, bright=1000), t0 - 0.8)
    for (t, d, m) in theme(t0, t1, 12, loop=False):
        S.add("box", A.celesta(F(m), 0.4, r), t, p=0.2)
    for (b, tb) in bars(t0, t1):
        S.add("harp", A.harp(F(CH[b][0] + 12), 0.25, r, dur=2.2), tb, p=-0.3)

    # 10-11: dawn. Strings + piano, the theme slowly, ending on a D MAJOR chord that rings out.
    t0 = s(10)[0] + 0.4
    for (b, tb) in bars(t0, end - 5.0):
        bass, tones = CH[b]
        S.add("strings", A.strings([F(m) for m in tones], BAR * 0.99, 0.28, r, att=0.8, rel=1.0, bright=1600), tb)
        S.add("piano", A.piano(F(bass), BAR * 0.9, 0.25, r), tb, p=-0.2)
    for (t, d, m) in theme(t0 + 0.2, end - 5.2, 0, loop=False):
        S.add("piano", A.piano(F(m), d * 0.97, 0.4, r), t, p=0.1)
    tf = end - 5.0
    for m in (38, 50, 57, 62, 66, 69):  # D major, F#: the light comes
        S.add("piano", A.piano(F(m), 4.5, 0.3, r, tail=3.5), tf + (m - 38) * 0.015, p=-0.2 + (m - 38) * 0.01)
    S.add("strings", A.strings([F(50), F(57), F(62), F(66)], 5.0, 0.28, r, att=0.6, rel=2.5, bright=2000), tf)
    for j, m in enumerate((74, 78, 81, 86)):
        S.add("box", A.celesta(F(m), 0.25, r), tf + 0.6 + j * 0.35, p=0.3)
    return S


def build_music_render():
    return M.render(build_music())


def build_sfx():
    r = rng(29)
    N = X.N
    tracks = {k: np.zeros((2, N)) for k in ("amb", "fx", "steps")}
    s = T.shot
    # birds in the day shots, softer at sunset
    for i, g in ((0, 0.35), (1, 0.3), (2, 0.15), (4, 0.3), (5, 0.3), (6, 0.18)):
        a, b = s(i)
        t = a + r.uniform(0.3, 1.2)
        while t < b - 0.5:
            place(tracks["amb"], pan(X.bird(r), r.uniform(-0.8, 0.8)), t, g)
            X.cue(t, "bird", f"shot {i}")
            t += r.uniform(1.5, 3.5)
    # a light breeze bed over everything
    tracks["amb"] += X.still_air(r) * 1.4
    # footsteps: the mother leaving (shot 1), the boy walking (4) and going to the churchyard (6); 1 step / ~9-11 frames
    for (a, b, gain, every) in ((s(1)[0] + 0.2, s(2)[0], 0.18, 11 / T.FPS), (s(4)[0] + 0.1, T.W("cabeza"), 0.3, 9 / T.FPS), (s(6)[0] + 0.2, s(7)[0] - 0.2, 0.22, 9 / T.FPS)):
        t = a
        while t < b:
            place(tracks["steps"], pan(X.step(r, 0.8), 0.1), t, gain)
            t += every
        X.cue(a, "footsteps", f"until {b:.2f}")
    # he falls to his knees
    place(tracks["fx"], pan(X.step(r, 1.4), 0.0), T.W("rodillas") - 0.05, 0.6); X.cue(T.W("rodillas"), "knees on the grass")
    place(tracks["fx"], X.rustle(r, 1.2), T.W("rodillas") - 0.1, 0.25)
    # the parish bell: three slow strokes from "iglesia"
    for j in range(3):
        place(tracks["fx"], pan(bell(r), -0.25), T.W("iglesia") + j * 2.4, 0.35)
    X.cue(T.W("iglesia"), "church bell x3")
    # night: crickets, dogs howling far away ("los perros aullaban tristemente")
    a9 = s(9)[0]
    place(tracks["amb"], X.crickets(r, s(10)[0] - a9 + 2.0), a9, 0.45); X.cue(a9, "crickets")
    for j, dt in enumerate((1.2, 4.6)):
        place(tracks["amb"], pan(howl(r), -0.6 + j * 1.1), a9 + dt, 0.3)
    X.cue(a9 + 1.2, "dogs howling far away")
    # wind and dry leaves before dawn ("las hojas secas, empujadas por la brisa")
    place(tracks["fx"], X.rustle(r, 3.0), s(9)[1] - 2.5, 0.3)
    # dawn: one or two early birds
    for dt in (2.0, 5.5, 9.0):
        place(tracks["amb"], pan(X.bird(r), r.uniform(-0.6, 0.6)), s(10)[0] + dt, 0.15)
    return tracks
