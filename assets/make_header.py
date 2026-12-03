"""สร้างภาพ Header สำหรับ Google Form (1600x400) ธีมเดียวกับโปสเตอร์
รัน: python3 make_header.py  → form_header.png
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os

W, H = 1600, 400
NAVY = (11, 46, 107)
PRIMARY = (19, 86, 184)
SKY = (74, 144, 226)
GOLD = (245, 184, 0)
ACCENT = (232, 70, 30)
WHITE = (255, 255, 255)

FONT_DIR = '/usr/share/fonts/opentype/tlwg/'
bold = lambda s: ImageFont.truetype(os.path.join(FONT_DIR, 'Loma-Bold.otf'), s, layout_engine=ImageFont.Layout.RAQM)
reg = lambda s: ImageFont.truetype(os.path.join(FONT_DIR, 'Loma.otf'), s, layout_engine=ImageFont.Layout.RAQM)

# gradient background
img = Image.new('RGB', (W, H), NAVY)
px = img.load()
for x in range(W):
    t = x / (W - 1)
    for y in range(H):
        u = y / (H - 1)
        k = min(1, t * 0.85 + u * 0.15)
        px[x, y] = tuple(int(NAVY[i] + (PRIMARY[i] - NAVY[i]) * k) for i in range(3))

# soft glow circles
glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
g = ImageDraw.Draw(glow)
g.ellipse((1080, -260, 1760, 420), fill=SKY + (90,))
g.ellipse((-200, 230, 260, 690), fill=SKY + (50,))
glow = glow.filter(ImageFilter.GaussianBlur(60))
img = Image.alpha_composite(img.convert('RGBA'), glow)

img = img.convert('RGB')
d = ImageDraw.Draw(img, 'RGBA')

# grid lines (financial-chart feel)
for i in range(8):
    y = 70 + i * 40
    d.line((1060, y, 1560, y), fill=(255, 255, 255, 22), width=1)

# bar chart
bars = [110, 150, 135, 190, 175, 235, 260]
bx = 1090
for i, h in enumerate(bars):
    x0 = bx + i * 64
    col = (255, 255, 255, 70) if i < len(bars) - 1 else GOLD + (230,)
    d.rounded_rectangle((x0, 350 - h, x0 + 40, 350), radius=8, fill=col)
# trend arrow
pts = [(bx + 20 + i * 64, 330 - h) for i, h in enumerate(bars)]
d.line(pts, fill=WHITE + (235,), width=6, joint='curve')
for p in pts:
    d.ellipse((p[0] - 7, p[1] - 7, p[0] + 7, p[1] + 7), fill=WHITE)
ax, ay = pts[-1]
d.polygon([(ax + 34, ay - 30), (ax + 4, ay - 24), (ax + 24, ay + 2)], fill=WHITE)

# simple scale-of-justice icon (top-left of chart)
cx, cy = 980, 150
d.line((cx, cy - 60, cx, cy + 60), fill=GOLD, width=6)
d.line((cx - 60, cy - 40, cx + 60, cy - 40), fill=GOLD, width=6)
d.ellipse((cx - 9, cy - 69, cx + 9, cy - 51), fill=GOLD)
for sx in (cx - 60, cx + 60):
    d.line((sx, cy - 40, sx - 22, cy + 10), fill=GOLD, width=3)
    d.line((sx, cy - 40, sx + 22, cy + 10), fill=GOLD, width=3)
    d.chord((sx - 30, cy - 10, sx + 30, cy + 30), 0, 180, fill=GOLD)
d.rounded_rectangle((cx - 40, cy + 58, cx + 40, cy + 70), radius=5, fill=GOLD)

# text block (left) — keep inside safe area
x = 90
pill_font = bold(30)
pill_txt = 'อบรมพิเศษ'
tw = d.textlength(pill_txt, font=pill_font)
d.rounded_rectangle((x, 62, x + tw + 48, 116), radius=27, fill=WHITE)
d.text((x + 24, 89), pill_txt, font=pill_font, fill=NAVY, anchor='lm')

d.text((x, 168), 'การเงิน + การฟื้นฟู', font=bold(72), fill=WHITE, anchor='lm')
d.text((x, 250), 'ตามกฎหมายล้มละลายใหม่', font=bold(60), fill=WHITE, anchor='lm')

sub = 'สำหรับทนายความ และนักบัญชี/การเงิน'
sf = reg(30)
sw = d.textlength(sub, font=sf)
d.rounded_rectangle((x, 300, x + sw + 40, 348), radius=10, fill=(255, 255, 255, 38))
d.text((x + 20, 324), sub, font=sf, fill=(220, 234, 252), anchor='lm')

# gold strip at bottom
d.rectangle((0, H - 8, W, H), fill=GOLD)

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'form_header.png')
img.convert('RGB').save(out, optimize=True)
print(out)
