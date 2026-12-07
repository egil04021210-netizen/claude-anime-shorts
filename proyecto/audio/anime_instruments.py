# Extra synthesized instruments for the retro-anime score (own additive / modal synthesis, numpy + scipy only):
# piano, string ensemble, soft flute, harp, celesta. Reuses the DSP kit in dsp.py.
import numpy as np
from dsp import SR, TAU, ns, tt, rng, lp, hp, bp, fades, phase, smooth_noise, modal, ramp
import instruments as I

m2f = I.m2f


def piano(f, dur=1.5, vel=0.6, r=None, tail=1.2):
    """felt-ish upright piano: inharmonic partials, faster decay for upper partials, hammer thump, damper at dur"""
    r = r or rng(0)
    total = dur + tail
    t = tt(total)
    B = 0.00012 * (f / 261.6) ** 0.5
    K = max(2, int(min(16, 9000 / f)))
    tau0 = 2.6 * (261.6 / f) ** 0.55
    y = np.zeros_like(t)
    for k in range(1, K + 1):
        fk = k * f * np.sqrt(1 + B * k * k)
        ak = (1 / k ** 1.15) * (0.55 + 0.45 * vel) ** (k * 0.35) * (1 + 0.6 * vel * (k > 3))
        tau = tau0 / (1 + 0.38 * (k - 1))
        # two slightly detuned strings per partial = gentle beating
        for d in (-0.6, 0.6):
            y += 0.5 * ak * np.exp(-t / tau) * np.sin(TAU * fk * (1 + d * 1e-4 * k) * t + r.uniform(0, TAU))
    y += lp(r.standard_normal(len(t)), 900) * np.exp(-t / 0.006) * 0.25 * vel
    d = ns(dur)
    if d < len(t):
        y[d:] *= np.exp(-np.arange(len(t) - d) / SR / 0.18)
    y = lp(y, 1800 + 4500 * vel)
    return fades(y * vel, 0.001, 0.05)


def strings(freqs, dur, vel=0.5, r=None, att=0.45, rel=1.2, bright=2400.0):
    """string ensemble: detuned saw voices, delayed vibrato, slow bow attack; returns stereo"""
    r = r or rng(0)
    n = ns(dur + rel)
    t = np.arange(n) / SR
    env = np.ones(n)
    a = ns(att)
    env[:a] = ramp(a) ** 1.5
    d = min(ns(dur), n)
    env[d:] *= ramp(n - d)[::-1] ** 1.3
    out = np.zeros((2, n))
    for f in freqs:
        for (dc, pn) in [(-9, -0.7), (-3, -0.25), (4, 0.25), (10, 0.7)]:
            vib = 9 * np.clip((t - 0.35) / 0.4, 0, 1) * np.sin(TAU * r.uniform(5.0, 6.0) * t + r.uniform(0, TAU))
            ph = phase(f * 2 ** ((dc + vib + 2 * smooth_noise(n, r, 1.0)) / 1200))
            K = max(1, int(min(40, 8000 / f)))
            y = np.zeros(n)
            for k in range(1, K + 1):
                y += (1 / k) / (1 + (k * f / bright) ** 2) * np.sin(k * ph)
            th = (pn + 1) * np.pi / 4
            out[0] += y * np.cos(th)
            out[1] += y * np.sin(th)
    nz = bp(r.standard_normal(n), 2000, 7000) * 0.01  # bow hair
    out += nz[None, :]
    return out * env[None, :] * vel / np.sqrt(len(freqs) * 4)


def flute(f, dur, vel=0.6, r=None):
    """soft concert flute: the fife model with more breath, lower brightness, slower vibrato"""
    r = r or rng(0)
    y = I.fife(f, dur, vel, r, rel=0.12)
    n = len(y)
    br = lp(r.standard_normal(n), 3000) * 0.025 * vel
    return lp(y + br, 4200)


def harp(f, vel=0.6, r=None, dur=2.4):
    return I.pluck(f, vel, r, dur=dur, bright=0.75, pos=0.28)


def celesta(f, vel=0.5, r=None, dur=1.8):
    r = r or rng(0)
    y = modal(dur, [(f, 1.0, 0.9), (f * 4.0, 0.18 * vel, 0.25), (f * 10.1, 0.05 * vel, 0.05)], r)
    t = tt(dur)
    y += hp(r.standard_normal(len(t)), 3000) * np.exp(-t / 0.0008) * 0.06 * vel
    return fades(y * vel, 0.0005, 0.08)
