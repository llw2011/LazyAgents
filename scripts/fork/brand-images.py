#!/usr/bin/env python3
"""LazyAgents' raster brand pictures that the icon pipeline doesn't draw (it draws the app icons:
packages/ui/scripts/app-icons.mjs). Run from the repo root: `python3 scripts/fork/brand-images.py` (Pillow).

Writes the email logos, the share card, the phone's splash and notification icons, the web push badge, the agent
computer's desktop mark (+ .b64) and repaints the logo corner of its wallpaper. The mark's geometry is the same as
packages/ui/src/brand/lazyagents.js (a 1024 square)."""
import base64

import os
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
FONT = os.environ.get(
    "LAZYAGENTS_FONT", "/usr/share/fonts/truetype/sand-box/google/Funnel Display/FunnelDisplay-VariableFont_wght.ttf"
)
SS = 4  # supersampling

C = {"tileTop": "#312e81", "tileBottom": "#1e1b4b", "head": "#fcd34d", "headLow": "#f59e0b", "eye": "#1e1b4b", "z": "#fef3c7"}
INK = (30, 27, 75)
BONE = (245, 243, 255)


def rgb(h):
    return tuple(int(h[i : i + 2], 16) for i in (1, 3, 5))


def lerp(a, b, t):
    return tuple(round(x + (y - x) * max(0, min(1, t))) for x, y in zip(a, b))


def font(size, weight=500):
    f = ImageFont.truetype(FONT, size)
    try:
        f.set_variation_by_axes([weight])
    except Exception:
        pass
    return f


def thick(d, pts, w, fill):
    d.line(pts, fill=fill, width=int(w), joint="curve")
    r = w / 2
    for x, y in (pts[0], pts[-1]):
        d.ellipse([x - r, y - r, x + r, y + r], fill=fill)


def mark(size, tile=True, mono=None):
    """The mark, `size` px. `mono`: one color (r, g, b) for a silhouette, its lines cut out."""
    N = size * SS
    k = N / 1024
    img = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if tile:
        grad = Image.new("RGBA", (N, N))
        gd = ImageDraw.Draw(grad)
        for y in range(N):
            gd.line([(0, y), (N, y)], fill=lerp(rgb(C["tileTop"]), rgb(C["tileBottom"]), y / N) + (255,))
        m = Image.new("L", (N, N), 0)
        ImageDraw.Draw(m).rounded_rectangle([0, 0, N - 1, N - 1], radius=225 * k, fill=255)
        img.paste(grad, (0, 0), m)
    face = (mono + (255,)) if mono else None
    # antenna
    thick(d, [(440 * k, 320 * k), (405 * k, 222 * k)], 26 * k, face or rgb(C["headLow"]))
    d.ellipse([(400 - 38) * k, (205 - 38) * k, (400 + 38) * k, (205 + 38) * k], fill=face or rgb(C["headLow"]))
    # head with a vertical gradient
    hx, hy, hr = 450 * k, 600 * k, 290 * k
    hm = Image.new("L", (N, N), 0)
    ImageDraw.Draw(hm).ellipse([hx - hr, hy - hr, hx + hr, hy + hr], fill=255)
    hg = Image.new("RGBA", (N, N))
    hd = ImageDraw.Draw(hg)
    for y in range(int(hy - hr), int(hy + hr) + 1):
        hd.line([(0, y), (N, y)], fill=face or (lerp(rgb(C["head"]), rgb(C["headLow"]), (y - (hy - hr)) / (2 * hr)) + (255,)))
    img.paste(hg, (0, 0), hm)
    d = ImageDraw.Draw(img)
    cut = (0, 0, 0, 0)
    for cx in (352, 548):
        pts = [((cx + t * 62) * k, (585 + 30 * (1 - t * t)) * k) for t in [i / 8 - 1 for i in range(17)]]
        thick(d, pts, 40 * k, cut if mono else rgb(C["eye"]))
    zc = face if mono else (rgb(C["z"]) if tile else rgb(C["headLow"]))
    for x, y, w, sw in ((720, 160, 140, 46), (600, 250, 70, 30)):
        thick(d, [(x * k, y * k), ((x + w) * k, y * k), (x * k, (y + w) * k), ((x + w) * k, (y + w) * k)], sw * k, zc)
    return img.resize((size, size), Image.LANCZOS)


def wordmark_img(height, color, mark_tile=True, pad=0, bg=None, radius=0):
    """Mark + "LazyAgents", `height` px tall."""
    S = SS
    H = height * S
    f_light = font(int(H * 0.5), 400)
    f_bold = font(int(H * 0.5), 650)
    m = mark(height - 2 * pad, tile=mark_tile)
    tmp = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
    w1 = tmp.textlength("Lazy", font=f_light)
    w2 = tmp.textlength("Agents", font=f_bold)
    gap = H * 0.22
    W = int(pad * S * 2 + (height - 2 * pad) * S + gap + w1 + w2 + pad * S * 2)
    img = Image.new("RGBA", (W, H), bg + (255,) if bg and len(bg) == 3 else (0, 0, 0, 0))
    if bg and radius:
        img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(img).rounded_rectangle([0, 0, W - 1, H - 1], radius=radius * S, fill=bg + (255,))
    big = m.resize((m.width * S, m.height * S), Image.LANCZOS)
    img.alpha_composite(big, (pad * S, pad * S))
    d = ImageDraw.Draw(img)
    x = pad * S + (height - 2 * pad) * S + gap
    base = H * 0.72
    d.text((x, base), "Lazy", font=f_light, fill=color, anchor="ls")
    d.text((x + w1, base), "Agents", font=f_bold, fill=color, anchor="ls")
    return img.resize((W // S, height), Image.LANCZOS)


def fit(img, w, h):
    """Centred on a transparent w×h canvas, scaled down to fit."""
    k = min(w / img.width, h / img.height, 1)
    im = img.resize((max(1, int(img.width * k)), max(1, int(img.height * k))), Image.LANCZOS)
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    out.alpha_composite(im, ((w - im.width) // 2, (h - im.height) // 2))
    return out


def save(path, img):
    full = os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    img.save(full, optimize=True)
    print(path, img.size)


def og():
    W, H = 1200, 630
    img = Image.new("RGBA", (W, H))
    d = ImageDraw.Draw(img)
    for y in range(H):
        d.line([(0, y), (W, y)], fill=lerp(rgb(C["tileTop"]), rgb(C["tileBottom"]), y / H) + (255,))
    img.alpha_composite(mark(420, tile=False), (720, 120))
    img.alpha_composite(wordmark_img(64, BONE, pad=0), (72, 70))
    f = font(64, 500)
    for i, line in enumerate(["Your team and", "your agents, in the", "same conversation."]):
        d.text((72, 250 + i * 80), line, font=f, fill=BONE + (255,))
    d.text((72, 545), "A modified fork of agentes.chat", font=font(26, 400), fill=(199, 210, 254, 255))
    return img.convert("RGB")


def wallpaper():
    path = os.path.join(ROOT, "apps/server/runner/assets/desktop-wallpaper.png")
    img = Image.open(path).convert("RGBA")
    W, H = img.size
    # Paint the old logo corner over with the band just right of it, then the new logo.
    box = (0, H - 70, 260, H)
    patch = img.crop((300, H - 70, 560, H))
    img.paste(patch, box[:2])
    img.alpha_composite(wordmark_img(30, INK), (36, H - 52))
    img = img.convert("RGB")
    img.save(path, optimize=True)
    with open(path, "rb") as fh:
        b = fh.read()
    with open(path + ".b64", "w") as fh:
        fh.write(base64.b64encode(b).decode())
    print("apps/server/runner/assets/desktop-wallpaper.png", img.size)


def main():
    ink = wordmark_img(72, INK + (255,))
    save("apps/web/public/email/logo-ink.png", fit(ink, 346, 72))
    save(
        "apps/web/public/email/logo-ink-tile.png",
        fit(wordmark_img(72, INK + (255,), pad=8, bg=(250, 250, 249), radius=14), 346, 72),
    )
    save("apps/web/public/email/logo-bone.png", fit(wordmark_img(72, BONE + (255,)), 346, 72))
    save("apps/web/public/email/mark.png", mark(104))
    save("apps/web/public/og.png", og())
    save("apps/mobile/assets/images/splash-icon.png", mark(512))
    white = mark(96, tile=False, mono=(255, 255, 255))
    save("apps/mobile/assets/images/notification-icon.png", white)
    save("apps/web/public/push-badge.png", white)
    dm = mark(32)
    save("apps/server/runner/assets/desktop-mark.png", dm)
    with open(os.path.join(ROOT, "apps/server/runner/assets/desktop-mark.png"), "rb") as fh:
        b64 = base64.b64encode(fh.read()).decode()
    with open(os.path.join(ROOT, "apps/server/runner/assets/desktop-mark.png.b64"), "w") as fh:
        fh.write(b64)
    if "--no-wallpaper" not in sys.argv:
        wallpaper()
    # The preview: the mark, the icons and the wordmark.
    prev = Image.new("RGBA", (1200, 520), (248, 248, 252, 255))
    prev.alpha_composite(mark(360), (60, 80))
    prev.alpha_composite(wordmark_img(110, INK + (255,)), (470, 120))
    for i, s in enumerate((128, 64, 32, 16)):
        prev.alpha_composite(mark(s), (480 + i * 150, 330 + (128 - s) // 2))
    out = sys.argv[sys.argv.index("--preview") + 1] if "--preview" in sys.argv else None
    if out:
        prev.convert("RGB").save(out)
        print(out)


if __name__ == "__main__":
    main()
