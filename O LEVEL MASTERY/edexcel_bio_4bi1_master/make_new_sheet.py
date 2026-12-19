import os
from PIL import Image, ImageDraw, ImageFont

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets", "candidates", "openstax")
OUT = os.path.join(SRC, "_sheets")
os.makedirs(OUT, exist_ok=True)

NAMES = [
    "plant_cell", "urinary_system", "cloning_dolly", "seed_structure",
    "germination_photo", "germination_diagram", "virus_structures", "virus_shapes",
    "algal_bloom", "ivf", "skin_layers", "platelets",
    "phototropism", "eutrophication", "reflex_a", "potometer",
]

THUMB = 300
PAD = 14
LABEL_H = 34
COLS = 4

font_path = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
f = ImageFont.truetype(font_path, 17) if os.path.exists(font_path) else ImageFont.load_default()

rows = (len(NAMES) + COLS - 1) // COLS
W = COLS * (THUMB + PAD) + PAD
H = rows * (THUMB + LABEL_H + PAD) + PAD
sheet = Image.new("RGB", (W, H), "#f4f1ea")
d = ImageDraw.Draw(sheet)
for i, name in enumerate(NAMES):
    path = None
    for ext in (".png", ".jpg", ".jpeg"):
        p = os.path.join(SRC, name + ext)
        if os.path.exists(p):
            path = p
            break
    if not path:
        continue
    r, c = divmod(i, COLS)
    x = PAD + c * (THUMB + PAD)
    y = PAD + r * (THUMB + LABEL_H + PAD)
    im = Image.open(path).convert("RGBA")
    bg = Image.new("RGB", im.size, "white")
    bg.paste(im, mask=im.split()[-1])
    im = bg
    im.thumbnail((THUMB, THUMB))
    tile = Image.new("RGB", (THUMB, THUMB), "white")
    tile.paste(im, ((THUMB - im.width) // 2, (THUMB - im.height) // 2))
    sheet.paste(tile, (x, y))
    d.rectangle([x, y, x + THUMB - 1, y + THUMB - 1], outline="#c9c2b4")
    d.text((x + 4, y + THUMB + 5), name, fill="#1d3557", font=f)

out = os.path.join(OUT, "new_candidates.jpg")
sheet.save(out, quality=88)
print(out, sheet.size)
