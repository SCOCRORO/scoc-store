import sys
from PIL import Image, ImageDraw

# SCOC Store's 140x140 tile icon, glyph centred with ~22 px transparent padding, supersampled 4x then
# downscaled. Glyph: a shield with a check cut out of it = checked and signed apps (mgu-store's Store has a tray
# with an arrow: the two tiles never look alike).
out = sys.argv[1]
S = 4
N = 140 * S
img = Image.new("RGBA", (N, N), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
col = (235, 238, 242, 255)        # near-white glyph, as the HMI's own tiles
cx = N // 2
top, bottom, half = 20 * S, 120 * S, 44 * S
# shield: flat top with a small dip, straight sides, curving to a point
pts = [(cx - half, top + 10 * S), (cx - 12 * S, top + 4 * S), (cx, top), (cx + 12 * S, top + 4 * S), (cx + half, top + 10 * S)]
steps = 24
for i in range(steps + 1):                      # right side down to the point
    t = i / steps
    pts.append((cx + half * (1 - t ** 2.6), top + 10 * S + (bottom - top - 10 * S) * t))
for i in range(steps, -1, -1):                  # left side back up
    t = i / steps
    pts.append((cx - half * (1 - t ** 2.6), top + 10 * S + (bottom - top - 10 * S) * t))
d.polygon(pts, fill=col)
# the check, cut out
w = 11 * S
clear = (0, 0, 0, 0)
d.line([(cx - 22 * S, 70 * S), (cx - 6 * S, 86 * S), (cx + 24 * S, 52 * S)], fill=clear, width=w, joint="curve")
for (x, y) in [(cx - 22 * S, 70 * S), (cx + 24 * S, 52 * S)]:
    d.ellipse([x - w // 2, y - w // 2, x + w // 2, y + w // 2], fill=clear)

img = img.resize((140, 140), Image.LANCZOS)
img.save(out)
