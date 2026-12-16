# Música + efectos para CUALQUIER cuento genérico (stories/<nombre>/escenas.json), sin escribir código:
# se arman a partir del plan de cada plano (hora, lugar, gestos, acciones, efectos).
#  - Vals lento en 3/4 (72 bpm). Planos tristes (llora, triste, perdido, noche) en re menor; los demás en re mayor.
#  - Instrumento de la melodía según el plano: caja de música al inicio, piano, flauta si alguien toca la flauta,
#    celesta de noche; cuerdas de fondo siempre; acorde final que se queda sonando.
#  - Efectos: pájaros de día, grillos de noche, pasos cuando alguien camina, viento suave (más con niebla).
import numpy as np
from dsp import rng, pan, place
import anime_instruments as A
import timeline as T
import music as M
import sfx as X

BPM = 72
BEAT = 60 / BPM
BAR = 3 * BEAT
F = A.m2f

# melodía propia (compás, tiempo, duración en tiempos, nota midi) en re mayor; la versión menor baja la 3a y la 6a
TEMA = [(1, 0, 2, 69), (1, 2, 1, 74), (2, 0, 2, 78), (2, 2, 1, 76), (3, 0, 1, 74), (3, 1, 1, 73), (3, 2, 1, 71), (4, 0, 3, 69),
        (5, 0, 2, 71), (5, 2, 1, 74), (6, 0, 2, 79), (6, 2, 1, 78), (7, 0, 1, 76), (7, 1, 1, 74), (7, 2, 1, 73), (8, 0, 3, 74)]
MAYOR = {1: (38, [57, 62, 66]), 2: (43, [59, 62, 67]), 3: (45, [57, 61, 64]), 4: (38, [57, 62, 66]),
         5: (47, [59, 62, 66]), 6: (43, [59, 62, 67]), 7: (45, [57, 61, 64]), 8: (38, [57, 62, 66])}
MENOR = {1: (38, [57, 62, 65]), 2: (46, [58, 62, 65]), 3: (45, [57, 61, 64]), 4: (38, [57, 62, 65]),
         5: (43, [58, 62, 67]), 6: (46, [58, 62, 65]), 7: (45, [57, 61, 64]), 8: (38, [57, 62, 65])}
A_MENOR = {66: 65, 78: 77, 71: 70, 59: 58, 47: 46}   # fa# -> fa, si -> sib


def triste(pl):
    g = [c.get("gesto", "") for c in pl.get("personajes", [])]
    return pl.get("hora") == "noche" or any(x in ("llora", "triste", "perdido") for x in g)


def tema(t0, t1, menor, tr=0):
    ev, k = [], 0
    while True:
        for (b, beat, d, m) in TEMA:
            t = t0 + k * 8 * BAR + (b - 1) * BAR + beat * BEAT
            if t >= t1 - 0.2:
                return ev
            ev.append((t, d * BEAT, (A_MENOR.get(m, m) if menor else m) + tr))
        k += 1


def compases(t0, t1):
    out, i = [], 0
    while t0 + i * BAR < t1:
        out.append(((i % 8) + 1, t0 + i * BAR)); i += 1
    return out


def build_music():
    S = M.Score()
    r = rng(31)
    planos = T.PLAN["planos"]
    end = T.DUR
    for i, pl in enumerate(planos):
        t0, t1 = T.shot(i)
        if i == 0: t0 = 0.3
        if i == len(planos) - 1: t1 = end - 5.0
        menor = triste(pl)
        CH = MENOR if menor else MAYOR
        noche = pl.get("hora") == "noche"
        flauta = any(c.get("accion") == "toca_flauta" for c in pl.get("personajes", []))
        for (b, tb) in compases(t0, t1):
            bass, tones = CH[b]
            S.add("strings", A.strings([F(m) for m in tones], BAR * 0.98, 0.2 if i else 0.14, r, att=0.7, rel=1.0, bright=1100 if menor else 1700), tb)
            S.add("bass", A.I.pluck(F(bass), 0.4, r, dur=1.2, bright=0.25), tb, p=-0.1)
            if not noche and not menor:
                for k in (1, 2):
                    S.add("harp", A.harp(F(tones[k % len(tones)] + 12), 0.14, r, dur=1.2), tb + k * BEAT, p=-0.3)
        for (t, d, m) in tema(t0 + 0.3, t1, menor, 12 if (i == 0 or noche) else 0):
            if flauta: S.add("flute", A.flute(F(m + 12), d * 0.95, 0.6, r), t, p=0.2)
            elif noche: S.add("box", A.celesta(F(m), 0.35, r), t, p=0.2)
            elif i == 0: S.add("box", A.I.musicbox(F(m), 0.42, r, dur=2.2), t, p=0.15)
            else: S.add("piano", A.piano(F(m), d * 0.95, 0.36, r), t, p=0.1)
    # acorde final (re mayor) que se queda sonando
    tf = end - 5.0
    for m in (38, 50, 57, 62, 66, 69):
        S.add("piano", A.piano(F(m), 4.5, 0.3, r, tail=3.5), tf + (m - 38) * 0.015, p=-0.2 + (m - 38) * 0.01)
    S.add("strings", A.strings([F(50), F(57), F(62), F(66)], 5.0, 0.26, r, att=0.6, rel=2.5, bright=2000), tf)
    for j, m in enumerate((74, 78, 81, 86)):
        S.add("box", A.celesta(F(m), 0.25, r), tf + 0.6 + j * 0.35, p=0.3)
    return S


def build_sfx():
    r = rng(37)
    tracks = {k: np.zeros((2, X.N)) for k in ("amb", "fx", "steps")}
    tracks["amb"] += X.still_air(r) * 1.4
    for i, pl in enumerate(T.PLAN["planos"]):
        a, b = T.shot(i)
        hora = pl.get("hora")
        if hora in ("dia", "manana", "alba", "tarde"):
            t = a + r.uniform(0.3, 1.0)
            while t < b - 0.5:
                place(tracks["amb"], pan(X.bird(r), r.uniform(-0.8, 0.8)), t, 0.28 if hora != "tarde" else 0.15)
                X.cue(t, "bird", f"plano {i + 1}"); t += r.uniform(1.6, 3.6)
        if hora == "noche":
            place(tracks["amb"], X.crickets(r, b - a + 1.0), a, 0.4); X.cue(a, "crickets", f"plano {i + 1}")
        if pl.get("niebla"):
            place(tracks["fx"], X.rustle(r, min(4.0, b - a)), a + 0.2, 0.18 * pl["niebla"]); X.cue(a, "viento en la niebla")
        for c in pl.get("personajes", []):
            if c.get("pose") == "camina":
                t = a + 0.15
                while t < b - 0.1:
                    place(tracks["steps"], pan(X.step(r, 0.8), 0.1), t, 0.22); t += 10 / T.FPS
                X.cue(a, "pasos", f"plano {i + 1}")
    return tracks
