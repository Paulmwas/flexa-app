"""
Draws Flexa's app icon, Android adaptive icon layers, splash image and favicon.
Run from app/:  python scripts/make-icons.py

The mark ("First Light"): an orange sun rising over a cream horizon, with an amber
arc around it that is not quite closed, like the player's timer ring filling up.
Colours are First Light tokens only (no blue, no purple). Geometry is shared with
src/ui/LogoMark.tsx: keep the two in step.
"""
import math

from PIL import Image, ImageDraw

BG = (18, 17, 16, 255)          # #121110
SUN = (255, 138, 61, 255)       # #FF8A3D primary
RING = (255, 200, 87, 255)      # #FFC857 warning/amber
HORIZON = (245, 241, 234, 255)  # #F5F1EA text
WHITE = (255, 255, 255, 255)

SS = 4  # supersampling factor for smooth edges

# Geometry in a 100 x 100 box (same numbers as LogoMark.tsx).
CX, HY = 50, 61          # sun centre x, horizon y (content spans y 32-67, centred)
SUN_R = 19
RING_R = 29
RING_W = 6
RING_START, RING_END = 180, 330   # degrees, PIL: 0 = 3 o'clock, clockwise
HZ_X0, HZ_X1, HZ_H = 14, 86, 6


def draw_mark(size, box, colors=None, bg=None):
    """Return a size x size RGBA image with the mark drawn into `box` = (x0, y0, side) in px."""
    sun, ring, horizon = colors or (SUN, RING, HORIZON)
    big = size * SS
    img = Image.new('RGBA', (big, big), bg or (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    x0, y0, side = (v * SS for v in box)
    u = side / 100.0

    def p(x, y):
        return (x0 + x * u, y0 + y * u)

    # Ring: an open arc around the sun.
    r = RING_R * u
    cx, cy = p(CX, HY)
    d.arc([cx - r, cy - r, cx + r, cy + r], RING_START, RING_END, fill=ring, width=round(RING_W * u))
    # Round caps on the arc ends.
    for a in (RING_START, RING_END):
        # PIL draws the stroke inside the bounding circle; centre each cap on the stroke.
        rr = r - RING_W * u / 2
        ex = cx + rr * math.cos(math.radians(a))
        ey = cy + rr * math.sin(math.radians(a))
        c = RING_W * u / 2
        d.ellipse([ex - c, ey - c, ex + c, ey + c], fill=ring)

    # Sun: upper half of a disc, sitting on the horizon.
    s = SUN_R * u
    d.pieslice([cx - s, cy - s, cx + s, cy + s], 180, 360, fill=sun)

    # Horizon: rounded bar.
    hx0, hy0 = p(HZ_X0, HY)
    hx1, hy1 = p(HZ_X1, HY + HZ_H)
    d.rounded_rectangle([hx0, hy0, hx1, hy1], radius=(HZ_H * u) / 2, fill=horizon)

    return img.resize((size, size), Image.LANCZOS)


def save(img, path):
    img.save(path, optimize=True)
    print('wrote', path, img.size)


def main():
    out = 'assets/images/'

    # iOS / store icon: full-bleed dark square, mark at ~78% (the OS rounds the corners).
    icon = draw_mark(1024, (110, 110, 804), bg=BG)
    save(icon, out + 'icon.png')

    # Android adaptive icon (108 dp canvas, 66 dp safe circle): mark inside the middle ~58%.
    save(draw_mark(1024, (215, 215, 594)), out + 'android-icon-foreground.png')
    save(Image.new('RGBA', (1024, 1024), BG), out + 'android-icon-background.png')
    mono = (WHITE, WHITE, WHITE)
    save(draw_mark(1024, (215, 215, 594), colors=mono), out + 'android-icon-monochrome.png')

    # Splash: transparent mark; app.json sets its on-screen width (imageWidth).
    save(draw_mark(1024, (0, 0, 1024)), out + 'splash-icon.png')

    # Favicon (web).
    save(draw_mark(48, (0, 0, 48), bg=BG), out + 'favicon.png')

    # Preview sheet for review: icon at several sizes, adaptive mask, splash.
    sheet = Image.new('RGBA', (1100, 720), (40, 37, 34, 255))
    x = 30
    for s in (384, 192, 96, 48):
        im = icon.resize((s, s), Image.LANCZOS)
        mask = Image.new('L', (s, s), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, s - 1, s - 1], radius=s * 0.22, fill=255)
        sheet.paste(im, (x, 40), mask)
        x += s + 30
    # Android circle mask of the adaptive icon.
    fg = Image.alpha_composite(Image.new('RGBA', (1024, 1024), BG), draw_mark(1024, (215, 215, 594)))
    a = fg.crop((154, 154, 870, 870)).resize((192, 192), Image.LANCZOS)
    m = Image.new('L', (192, 192), 0)
    ImageDraw.Draw(m).ellipse([0, 0, 191, 191], fill=255)
    sheet.paste(a, (30, 480), m)
    mono_prev = Image.alpha_composite(Image.new('RGBA', (1024, 1024), (60, 56, 52, 255)), draw_mark(1024, (215, 215, 594), colors=mono))
    sheet.paste(mono_prev.crop((154, 154, 870, 870)).resize((192, 192), Image.LANCZOS), (252, 480), m)
    save(sheet, 'scripts/icon-preview.png')


if __name__ == '__main__':
    main()
