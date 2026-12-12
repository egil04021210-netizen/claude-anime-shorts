# Animación por capas de una imagen pintada (modo ilustrado). Todo se calcula aquí, sin IA:
#   1. separa el CIELO (GrabCut guiado por una línea de horizonte) y lo hace avanzar detrás de montañas, árboles e
#      iglesias, como las nubes de verdad;
#   2. recorta a los PERSONAJES (GrabCut en su rectángulo), rellena el fondo detrás de ellos (inpaint) y los pone en
#      su propia capa, que respira, se balancea, parpadea, llora, tiembla o camina, y que con la cámara se mueve un
#      poco más que el fondo (paralaje);
#   3. mueve con el VIENTO la vegetación (hierba, árboles, cipreses: detectada por color) con un campo de
#      desplazamiento suave.
# La anotación de cada imagen va en plan.json -> "anim" -> "NN.jpg" (coordenadas 0..1 de la imagen):
#   sky: [[x, y], ...]        línea de horizonte: arriba es cielo (GrabCut afina el borde)
#   skyObjects: [[x0,y0,x1,y1]]  cosas que entran en el cielo (torres, cipreses, cabezas): las decide GrabCut
#   skySpeed: px/s            velocidad de las nubes (en píxeles de la imagen)
#   chars: [{rect, breathe, sway, sob, still, eyes: [[x,y,w,h]], tears: [[x0,y0,x1,y1]], hair: [x0,y0,x1,y1],
#            jitter: [x0,y0,x1,y1], path: [dx, dy, scale]}]
#   wind: 0..2                fuerza del viento en la vegetación
import os
import numpy as np
import cv2

TAU = np.pi * 2


def _poly_y(pts, xs):
    p = sorted(pts)
    return np.interp(xs, [a for a, _ in p], [b for _, b in p])


class Animada:
    """one painted image, separated into layers once (cached on disk), then drawn at any time t"""

    def __init__(self, path, spec, cache_dir):
        self.spec = spec or {}
        self.im = cv2.imread(path)
        self.h, self.w = self.im.shape[:2]
        os.makedirs(cache_dir, exist_ok=True)
        key = os.path.join(cache_dir, os.path.basename(path) + f".{abs(hash(repr(sorted(self.spec.items())))) % 10**8}.npz")
        if os.path.exists(key):
            d = np.load(key)
            self.sky, self.skyfill, self.chm, self.plate, self.veg = d["sky"], d["skyfill"], d["chm"], d["plate"], d["veg"]
        else:
            self._prepare()
            np.savez_compressed(key, sky=self.sky, skyfill=self.skyfill, chm=self.chm, plate=self.plate, veg=self.veg)
        self.skyf = self.sky.astype(np.float32)[..., None] / 255
        self.vegq = self.veg[::4, ::4].astype(np.float32) / 255
        self.ys, self.xs = np.mgrid[0:self.h, 0:self.w].astype(np.float32)
        self.chars = []
        for k, c in enumerate(self.spec.get("chars", [])):
            x0, y0, x1, y1 = self._rect(self._union(c), pad=0.02)
            m = self.chm[k] if self.chm.ndim == 3 else self.chm
            self.chars.append((c, (x0, y0, x1, y1), m[y0:y1, x0:x1].astype(np.float32)[..., None] / 255, self.im[y0:y1, x0:x1].copy()))

    @staticmethod
    def _union(c):
        rs = [c["rect"]] + c.get("extra", [])
        return [min(r[0] for r in rs), min(r[1] for r in rs), max(r[2] for r in rs), max(r[3] for r in rs)]

    def _rect(self, r, pad=0.0):
        x0, y0, x1, y1 = r
        return (max(0, int((x0 - pad) * self.w)), max(0, int((y0 - pad) * self.h)),
                min(self.w, int((x1 + pad) * self.w)), min(self.h, int((y1 + pad) * self.h)))

    # ------------------------------------------------------------------------------------------- separation
    def _prepare(self):
        im, w, h, S = self.im, self.w, self.h, self.spec
        s = 0.5
        sm = cv2.resize(im, (int(w * s), int(h * s)), interpolation=cv2.INTER_AREA)
        sh, sw = sm.shape[:2]
        # sky
        sky = np.zeros((h, w), np.uint8)
        if S.get("sky"):
            hy = (_poly_y(S["sky"], np.arange(sw) / sw) * sh).astype(int)
            mask = np.full((sh, sw), cv2.GC_FGD, np.uint8)
            for x in range(sw):
                mask[: max(0, hy[x] - int(0.02 * sh)), x] = cv2.GC_PR_BGD
                mask[: int(0.06 * sh), x] = cv2.GC_BGD
                mask[max(0, hy[x] - int(0.02 * sh)): hy[x] + int(0.015 * sh), x] = cv2.GC_PR_FGD
            for r in S.get("skyBlock", []):  # never sky (e.g. sparse tree foliage that would slide)
                mask[int(r[1] * sh):int(r[3] * sh), int(r[0] * sw):int(r[2] * sw)] = cv2.GC_FGD
            for r in S.get("skyObjects", []):
                x0, y0, x1, y1 = int(r[0] * sw), int(r[1] * sh), int(r[2] * sw), int(r[3] * sh)
                sub = mask[y0:y1, x0:x1]
                sub[sub != cv2.GC_FGD] = cv2.GC_PR_FGD
            bgd, fgd = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
            cv2.grabCut(sm, mask, None, bgd, fgd, 5, cv2.GC_INIT_WITH_MASK)
            m = np.where((mask == cv2.GC_BGD) | (mask == cv2.GC_PR_BGD), 255, 0).astype(np.uint8)
            # keep only sky connected to the top edge
            n, lab = cv2.connectedComponents(m)
            top = set(np.unique(lab[0][m[0] > 0]))
            m = np.where(np.isin(lab, list(top)), 255, 0).astype(np.uint8) if top else m
            m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
            sky = cv2.resize(m, (w, h), interpolation=cv2.INTER_LINEAR)
            sky = cv2.GaussianBlur(sky, (0, 0), 1.5)
        self.sky = sky
        # sky texture with the land filled in (so it can slide behind the land)
        ymax = int(np.max(np.where(sky.max(axis=1) > 0)[0]) + 1) if sky.max() > 0 else 1
        strip = sm[: max(1, int(ymax * s))].copy()
        skys = cv2.erode(cv2.resize(sky, (sw, sh)), np.ones((7, 7), np.uint8))[: strip.shape[0]] > 200  # pure sky only
        # fill the land in the sky strip row by row by mirroring the sky next to each gap (no smears, no ghosts)
        filled = strip.copy()
        prev = None
        W2 = strip.shape[1]
        for y in range(strip.shape[0]):
            row = skys[y]
            if row.sum() < 12:
                if prev is not None:
                    filled[y, ~row] = prev[~row]
                continue
            x = 0
            while x < W2:
                if row[x]:
                    x += 1; continue
                e = x
                while e < W2 and not row[e]:
                    e += 1
                n = e - x
                for i in range(n):  # mirror from the left side, else from the right side
                    j = x - 1 - (i % max(1, x)) if x > 0 else e + (i % max(1, W2 - e))
                    j = min(max(j, 0), W2 - 1)
                    filled[y, x + i] = filled[y, j]
                x = e
            prev = filled[y].copy()
        filled = np.where(skys[..., None], strip, cv2.GaussianBlur(filled, (0, 0), 2.0))
        self.skyfill = cv2.resize(filled, (w, ymax), interpolation=cv2.INTER_CUBIC)
        # characters
        chs = S.get("chars", [])
        chm = np.zeros((max(1, len(chs)), h, w), np.uint8)
        allm = np.zeros((h, w), np.uint8)
        for k, c in enumerate(chs):
            mask = np.full((sh, sw), cv2.GC_BGD, np.uint8)
            for r in [c["rect"]] + c.get("extra", []):
                x0, y0, x1, y1 = [int(v * s) for v in self._rect(r)]
                mask[y0:y1, x0:x1] = cv2.GC_PR_FGD
                if not c.get("core"):
                    ix, iy = int((x1 - x0) * 0.25), int((y1 - y0) * 0.12)
                    mask[y0 + iy: y1 - iy, x0 + ix: x1 - ix] = cv2.GC_FGD
            for core in c.get("core", []):  # parts that are certainly the character
                cx0, cy0, cx1, cy1 = int(core[0] * sw), int(core[1] * sh), int(core[2] * sw), int(core[3] * sh)
                mask[cy0:cy1, cx0:cx1] = cv2.GC_FGD
            bgd, fgd = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
            cv2.grabCut(sm, mask, None, bgd, fgd, 6, cv2.GC_INIT_WITH_MASK)
            m = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
            n, lab, st, _ = cv2.connectedComponentsWithStats(m)
            if n > 1:
                big = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]); m = np.where(lab == big, 255, 0).astype(np.uint8)
            m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
            m = cv2.resize(m, (w, h), interpolation=cv2.INTER_LINEAR)
            m = cv2.GaussianBlur(m, (0, 0), 1.2)
            m = (m.astype(np.float32) * (1 - sky.astype(np.float32) / 255)).astype(np.uint8)  # sky is never the character
            chm[k] = m
            allm = np.maximum(allm, m)
        self.chm = chm
        # clean plate behind the characters
        if allm.max() > 0:
            hole = cv2.dilate((allm > 40).astype(np.uint8) * 255, np.ones((15, 15), np.uint8))
            small = cv2.inpaint(sm, cv2.resize(hole, (sw, sh)), 11, cv2.INPAINT_TELEA)
            big = cv2.resize(small, (w, h), interpolation=cv2.INTER_CUBIC)
            a = cv2.GaussianBlur(hole, (0, 0), 3).astype(np.float32)[..., None] / 255
            self.plate = (im * (1 - a) + big * a).astype(np.uint8)
        else:
            self.plate = im.copy()
        # vegetation that bends in the wind: green-yellow, saturated, not sky, not character
        hsv = cv2.cvtColor(sm, cv2.COLOR_BGR2HSV)
        hh, ss, vv = hsv[..., 0].astype(np.int16), hsv[..., 1], hsv[..., 2]
        veg = (((hh > 22) & (hh < 95) & (ss > 45) & (vv > 35)) * 255).astype(np.uint8)
        tex = cv2.Laplacian(cv2.cvtColor(sm, cv2.COLOR_BGR2GRAY), cv2.CV_32F)
        tex = cv2.GaussianBlur(np.abs(tex), (0, 0), 3)
        veg = np.where(tex > 6, veg, veg // 3).astype(np.uint8)
        veg = cv2.resize(veg, (w, h))
        veg = np.where(sky > 128, 0, veg)
        veg = np.where(allm > 40, 0, veg)
        self.veg = cv2.GaussianBlur(veg, (0, 0), 6)

    # ------------------------------------------------------------------------------------------- drawing
    def background(self, t):
        S = self.spec
        bg = self.plate
        wind = S.get("wind", 1.0)
        if wind > 0 and self.veg.max() > 0:
            # the displacement field is smooth: compute it on a coarse grid and enlarge it (fast)
            q = 4
            gx, gy, v = self.xs[::q, ::q], self.ys[::q, ::q], self.vegq
            gust = 0.6 + 0.4 * np.sin(t * 0.9 - gx * 0.004)
            dx = wind * v * gust * (3.2 * np.sin(t * 2.2 + gx * 0.012 + gy * 0.02) + 1.2 * np.sin(t * 5.3 + gy * 0.05))
            dy = wind * v * 0.8 * np.sin(t * 2.0 + gx * 0.015)
            dx = cv2.resize(dx.astype(np.float32), (self.w, self.h)); dy = cv2.resize(dy.astype(np.float32), (self.w, self.h))
            bg = cv2.remap(bg, self.xs + dx, self.ys + dy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        if self.sky.max() > 0:
            sp = S.get("skySpeed", 10.0)
            ext = np.concatenate([self.skyfill, self.skyfill[:, ::-1]], axis=1)  # mirrored: wraps without a seam
            off = (t * sp) % ext.shape[1]
            M = np.float32([[1, 0, -off], [0, 1, 0]])
            moved = cv2.warpAffine(np.concatenate([ext, ext], axis=1), M, (self.w, ext.shape[0]), flags=cv2.INTER_LINEAR)
            # a slow billow so the clouds also change shape a little
            if S.get("billow", 1):
                k0 = ext.shape[0]
                gx, gy = self.xs[:k0:4, ::4], self.ys[:k0:4, ::4]
                bx = cv2.resize((2.5 * np.sin(t * 0.35 + gy * 0.008)).astype(np.float32), (self.w, k0))
                by = cv2.resize((2.0 * np.sin(t * 0.3 + gx * 0.006)).astype(np.float32), (self.w, k0))
                moved = cv2.remap(moved, self.xs[:k0] + bx, self.ys[:k0] + by, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
            k = ext.shape[0]
            a = self.skyf[:k]
            top = bg[:k].astype(np.float32) * (1 - a) + moved.astype(np.float32) * a
            bg = bg.copy(); bg[:k] = top.astype(np.uint8)
        return bg

    def _char_fields(self, k):
        """per-character coarse grids and region masks (computed once)"""
        if not hasattr(self, "_cf"):
            self._cf = {}
        if k in self._cf:
            return self._cf[k]
        c, (x0, y0, x1, y1), a, px = self.chars[k]
        hh, ww = px.shape[:2]
        q = 4
        yy, xx = np.mgrid[0:hh:q, 0:ww:q].astype(np.float32)
        up = np.clip((hh - 1 - yy) / max(1, hh - 1), 0, 1)

        def region(r, blur):
            if not r:
                return None
            rx0, ry0, rx1, ry1 = [int(v * (self.w if i % 2 == 0 else self.h)) - (x0 if i % 2 == 0 else y0) for i, v in enumerate(r)]
            m = np.zeros((hh, ww), np.float32)
            m[max(0, ry0):max(0, ry1), max(0, rx0):max(0, rx1)] = 1
            m = cv2.GaussianBlur(m, (0, 0), max(4, blur(rx1 - rx0)))
            return m[::q, ::q]
        F = dict(yy=yy, xx=xx, up=up, hair=region(c.get("hair"), lambda w_: w_ * 0.12), jit=region(c.get("jitter"), lambda w_: 20),
                 YY=np.mgrid[0:hh, 0:ww][0].astype(np.float32), XX=np.mgrid[0:hh, 0:ww][1].astype(np.float32))
        self._cf[k] = F
        return F

    def character(self, k, t, f_local):
        """the k-th character, animated: returns (bgr crop, alpha crop, (x0, y0)) in image pixels"""
        c, (x0, y0, x1, y1), a, px = self.chars[k]
        hh, ww = px.shape[:2]
        F = self._char_fields(k)
        yy, xx, up = F["yy"], F["xx"], F["up"]
        dx = np.zeros_like(xx); dy = np.zeros_like(yy)
        if not c.get("still"):
            br = c.get("breathe", 1.0)
            if c.get("sob"):                                       # shoulders shaking with sobs
                dy += -up * hh * 0.004 * br * (np.sin(t * 7.5) * (0.5 + 0.5 * np.sin(t * 1.3)))
            dy += -up * hh * 0.005 * br * np.sin(t * TAU / 3.6)    # breathing: the body stretches a little
            sw = c.get("sway", 1.0)
            dx += sw * (up ** 2) * ww * 0.004 * np.sin(t * TAU / 5.0 + 0.7)  # gentle lean
        if F["hair"] is not None:
            hm = F["hair"]
            dx += hm * (2.2 * np.sin(t * 3.1 + yy * 0.05) + 1.0 * np.sin(t * 7.0 + xx * 0.08)) * c.get("hairAmp", 1.0)
            dy += hm * 0.8 * np.sin(t * 2.7 + xx * 0.04)
        if F["jit"] is not None:
            jm = F["jit"]
            dx += jm * (2.5 * np.sin(t * 9.0) + 1.5 * np.sin(t * 13.0 + 1))
            dy += jm * (3.0 * np.sin(t * 6.0 + yy * 0.01))
        dx = cv2.resize(dx.astype(np.float32), (ww, hh)); dy = cv2.resize(dy.astype(np.float32), (ww, hh))
        yy, xx = F["YY"], F["XX"]
        px2 = cv2.remap(px, xx - dx, yy - dy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        a2 = cv2.remap(a[..., 0], xx - dx, yy - dy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)[..., None]
        # blinking: the eyelid comes down (painted with the skin colour just above the eye)
        for j, (ex, ey, ew, eh) in enumerate(c.get("eyes", [])):
            period = 3.2 + 0.7 * ((k * 3 + 1) % 3)
            ph = (t + 0.9 * k) % period
            close = 1.0 if 0.08 <= ph < 0.16 else 0.55 if (0.04 <= ph < 0.08 or 0.16 <= ph < 0.2) else 0.0
            if close <= 0:
                continue
            cx, cy = ex * self.w - x0 + dx[min(hh - 1, int(ey * self.h - y0)), min(ww - 1, int(ex * self.w - x0))], ey * self.h - y0
            rw, rh = ew * self.w / 2, eh * self.h / 2
            sy, sx = int(cy - rh * 2.1), int(cx)
            skin = px2[min(max(0, sy), hh - 1), min(max(0, sx), ww - 1)].astype(float)
            lid = np.zeros((hh, ww), np.float32)
            top = cy - rh * 1.15
            bot = top + (rh * 2.3) * close
            cv2.ellipse(lid, (int(cx), int((top + bot) / 2)), (int(rw * 1.15), max(1, int((bot - top) / 2))), 0, 0, 360, 1, -1, cv2.LINE_AA)
            lid = cv2.GaussianBlur(lid, (0, 0), 1.2)[..., None]
            px2 = (px2 * (1 - lid) + skin * lid).astype(np.uint8)
            if close >= 1:  # lashes of the closed eye
                cv2.ellipse(px2, (int(cx), int(bot - rh * 0.2)), (int(rw * 1.05), max(1, int(rh * 0.35))), 0, 10, 170, (40, 30, 35), max(1, int(rh * 0.18)), cv2.LINE_AA)
        # tears rolling down
        for j, (tx0, ty0, tx1, ty1) in enumerate(c.get("tears", [])):
            per = 3.0
            u = ((t + j * 1.3) % per) / 1.4
            if u > 1:
                continue
            u = u * u
            X = (tx0 + (tx1 - tx0) * u) * self.w - x0; Y = (ty0 + (ty1 - ty0) * u) * self.h - y0
            r = max(2, int(self.w * 0.004))
            ov = px2.copy()
            cv2.line(ov, (int(tx0 * self.w - x0), int(ty0 * self.h - y0)), (int(X), int(Y)), (235, 225, 215), max(1, r // 2), cv2.LINE_AA)
            px2 = cv2.addWeighted(px2, 0.65, ov, 0.35, 0)
            cv2.ellipse(px2, (int(X), int(Y)), (r, int(r * 1.3)), 0, 0, 360, (250, 245, 240), -1, cv2.LINE_AA)
            cv2.circle(px2, (int(X - r * 0.3), int(Y - r * 0.4)), max(1, r // 3), (255, 255, 255), -1, cv2.LINE_AA)
        return px2, a2, (x0, y0)

    def frame(self, t, f_local, shot_len):
        """the whole picture at time t (image pixels), characters moved along their 'path'"""
        out = self.background(t).astype(np.float32)
        for k, (c, (x0, y0, x1, y1), _, _) in enumerate(self.chars):
            px, a, (ox, oy) = self.character(k, t, f_local)
            path = c.get("path")
            if path:  # walking away / along: translate + scale over the shot, with a step bob
                u = min(1.0, f_local / max(1, shot_len))
                s = 1 + (path[2] - 1) * u
                hh, ww = px.shape[:2]
                fx, fy = ox + ww / 2, oy + hh                      # feet anchor
                nfx, nfy = fx + path[0] * self.w * u, fy + path[1] * self.h * u - abs(np.sin(t * 4.2)) * hh * 0.012
                M = np.float32([[s, 0, nfx - fx * s], [0, s, nfy - fy * s]])
                big = np.zeros((self.h, self.w, 4), np.float32)
                big[oy:oy + hh, ox:ox + ww, :3] = px; big[oy:oy + hh, ox:ox + ww, 3:] = a
                big = cv2.warpAffine(big, M, (self.w, self.h), flags=cv2.INTER_LINEAR)
                al = big[..., 3:]
                out = out * (1 - al) + big[..., :3] * al
            else:
                hh, ww = px.shape[:2]
                reg = out[oy:oy + hh, ox:ox + ww]
                out[oy:oy + hh, ox:ox + ww] = reg * (1 - a) + px.astype(np.float32) * a
        return np.clip(out, 0, 255).astype(np.uint8)
