# Synthesized sound effects for "El frasco del viento", all placed from the video's timing (timeline.py):
# room tone of still air, birds (day), footsteps on grass/earth (walking shots), glass jar handling, cork pop,
# the sigh of air into the jar, the wind (gusts that follow the picture's wind curve), grass rustle, sparkle
# chimes, windmill creaks and crickets (night). Every event goes in cues.md via mix.py.
import os
import numpy as np
from dsp import SR, TAU, ns, tt, rng, pan, place, lp, hp, bp, reson, fades, smooth_noise, dbg, write_wav, integrated, widen
import anime_instruments as A
import timeline as T

N = ns(T.DUR + 1)
CUES = []


def cue(t, name, note=""):
    CUES.append((t, name, note))


# ---------------------------------------------------------------- generators
def bird(r, f0=None):
    f0 = f0 or r.uniform(3200, 4800)
    out = []
    for k in range(r.integers(2, 5)):
        d = r.uniform(0.05, 0.11)
        t = tt(d)
        sweep = f0 * (1 + r.uniform(-0.25, 0.3) * t / d)
        ph = TAU * np.cumsum(sweep) / SR
        env = np.sin(np.pi * t / d) ** 2
        out.append(np.sin(ph + 0.4 * np.sin(TAU * 60 * t)) * env)
        out.append(np.zeros(ns(r.uniform(0.03, 0.09))))
    return np.concatenate(out) * 0.3


def step(r, soft=1.0):
    d = 0.16
    t = tt(d)
    nz = r.standard_normal(len(t))
    y = lp(nz, 1400) * np.exp(-t / 0.03) * 0.9 + hp(nz, 3500) * np.exp(-t / 0.05) * 0.35  # earth thud + grass swish
    return fades(y * soft, 0.002, 0.03)


def wind_bed(curve, r):
    """curve(t)->0..1 per sample; howling-free airy wind: band noise whose band and level follow the strength"""
    n = N
    t = np.arange(n) / SR
    w = np.array([curve(x) for x in t[:: SR // 100]])
    w = np.interp(t, t[:: SR // 100], w)
    nz = r.standard_normal(n)
    gust = 0.75 + 0.25 * smooth_noise(n, r, 0.7)
    low = lp(nz, 500) * 0.9
    mid = bp(nz, 600, 2500) * 0.6
    hi = hp(nz, 3000) * 0.18
    y = (low * (0.4 + 0.6 * w) + mid * w + hi * w ** 1.5) * w * gust
    return widen(y, r, 13, 0.8)


def still_air(r):
    n = N
    nz = r.standard_normal(n)
    return widen(lp(nz, 300) * 0.05 + bp(nz, 1000, 4000) * 0.006, r, 9, 0.6)


def glass(r, f=2100):
    a = A.celesta(f, 0.4, r, 0.8)
    b = A.celesta(f * 1.51, 0.25, r, 0.8)
    return a * 0.6 + b * 0.4


def cork(r):
    d = 0.12
    t = tt(d)
    y = np.sin(TAU * (900 - 4000 * t) * t) * np.exp(-t / 0.012) + lp(r.standard_normal(len(t)), 2500) * np.exp(-t / 0.005) * 0.6
    return fades(y * 0.9, 0.0005, 0.02)


def sigh(r, dur=1.6):
    """air rushing into the jar: rising band of noise with a hollow resonance"""
    t = tt(dur)
    nz = r.standard_normal(len(t))
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5
    y = reson(nz, 700, 6) * 0.25 + bp(nz, 800, 3000) * 0.4
    y = y * env
    return fades(y, 0.05, 0.2)


def rustle(r, dur=2.5):
    t = tt(dur)
    nz = r.standard_normal(len(t))
    env = np.exp(-t / 0.9) * (1 - np.exp(-t / 0.05))
    grains = (r.random(len(t)) < 0.004).astype(float)
    y = hp(nz, 2500) * env * 0.4 + lp(np.convolve(grains, np.exp(-np.arange(200) / 30), "same"), 6000) * env * 0.6
    return widen(y, r, 11, 0.9)


def creak(r, dur=0.8):
    t = tt(dur)
    f = 180 + 60 * np.sin(TAU * 0.8 * t)
    pulses = (np.sin(TAU * np.cumsum(f) / SR) > 0.95).astype(float)
    y = lp(np.convolve(pulses, np.exp(-np.arange(400) / 60), "same"), 2000)
    return fades(y * np.sin(np.pi * t / dur) * 0.25, 0.02, 0.1)


def crickets(r, dur):
    n = ns(dur)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for k in range(4):
        f = r.uniform(4200, 5200)
        rate = r.uniform(2.5, 4.0)
        chirp = (np.sin(TAU * rate * t + r.uniform(0, TAU)) > 0.55).astype(float)
        trill = 0.5 + 0.5 * np.sin(TAU * 45 * t)
        out += np.sin(TAU * f * t) * lp(chirp, 80) * trill * r.uniform(0.3, 0.6)
    return widen(out * 0.08, r, 15, 1.0)


# ---------------------------------------------------------------- the event table
def build():
    r = rng(17)
    tracks = {k: np.zeros((2, N)) for k in ("amb", "wind", "fx", "steps")}
    s = T.shot
    # still air through the day shots and the hilltop
    sa = still_air(r)
    m = np.zeros(N)
    m[: ns(s(7)[0] + 2)] = 1
    m[ns(s(9)[0]):] = 0
    tracks["amb"] += sa * lp(m, 2)[None, :]
    # birds: day/afternoon shots only, sparse
    for i in (0, 1, 2, 3, 4):
        a, b = s(i)
        t = a + r.uniform(0.3, 1.2)
        while t < b - 0.5:
            place(tracks["amb"], pan(bird(r), r.uniform(-0.8, 0.8)), t, 0.35 if i != 4 else 0.25)
            cue(t, "bird", f"shot {i}")
            t += r.uniform(1.3, 3.2)
    # footsteps: walk cycle in the picture = 1 cycle / 16 frames -> one step every 8 frames
    walk0 = T.W("salio")
    for (a, b, gain) in ((walk0 - 0.05, s(4)[0], 0.5), (s(4)[0], s(5)[0] - 0.3, 0.28)):
        t = a
        while t < b:
            place(tracks["steps"], pan(step(r), 0.1), t, gain)
            t += 8 / T.FPS
        cue(a, "footsteps", f"until {b:.2f}")
    # jar: picked up, cork pop, sip
    place(tracks["fx"], pan(glass(r), 0.1), T.W("frasco") - 0.05, 0.35); cue(T.W("frasco"), "glass clink")
    place(tracks["fx"], pan(cork(r), 0.0), T.W("destapo") + 0.12, 0.6); cue(T.W("destapo") + 0.12, "cork pop")
    place(tracks["fx"], pan(glass(r, 1800), 0.0), T.W("beber") - 0.1, 0.25)
    # the sigh into the jar, then the wind wakes on "movió"
    ga, gm = T.W("aire"), T.W("movio")
    place(tracks["fx"], pan(sigh(r, T.W("suspiro") - ga + 0.8), 0.0), ga, 0.7); cue(ga, "sigh of air into the jar")
    place(tracks["fx"], rustle(r), gm - 0.05, 0.8); cue(gm, "grass rustle burst + wind")
    for j in range(7):
        place(tracks["fx"], pan(A.celesta(A.m2f(96 + [0, 3, 7, 10, 12, 15, 19][j]), 0.35, r), -0.6 + j * 0.2), gm + j * 0.07, 0.25)
    cue(gm, "sparkle chimes")

    def wcurve(t):
        a7 = s(7)[0]
        if t < ga: return 0.0
        if t < gm: return 0.2 * (t - ga) / max(0.1, gm - ga)
        if t < s(9)[0]: return min(1.0, 0.2 + (t - gm) / 0.6 * 0.8) * (0.85 if t > s(8)[0] else 1.0)
        if t < s(10)[0]: return 0.45 + 0.15 * min(1, (t - s(9)[0]) / 3)
        return 0.12
    tracks["wind"] += wind_bed(wcurve, r)
    # night: crickets, windmill creaks, the jar's soft chime at the window
    a9, b9 = s(9)
    place(tracks["amb"], crickets(r, T.DUR - a9 + 0.5), a9, 1.0); cue(a9, "crickets")
    t = a9 + 1.0
    while t < b9:
        place(tracks["fx"], pan(creak(r), r.uniform(-0.6, 0.6)), t, 0.4)
        t += r.uniform(1.6, 2.4)
    cue(a9 + 1.0, "windmill creaks")
    a10 = s(10)[0]
    for j in range(3):
        place(tracks["fx"], pan(A.celesta(A.m2f(91 + 5 * j), 0.25, r), 0.4), a10 + 1.2 + j * 1.9, 0.18)
    return tracks


if __name__ == "__main__":
    tr = build()
    os.makedirs(os.path.join(T.HERE, "out"), exist_ok=True)
    x = sum(tr.values())
    write_wav(os.path.join(T.HERE, "out", "sfx.wav"), x)
    print("sfx.wav", round(integrated(x), 1), "LUFS,", len(CUES), "cues")
