import os
import glob
from PIL import Image, ImageDraw, ImageFont

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets", "candidates", "openstax")
OUT = os.path.join(SRC, "_sheets")
os.makedirs(OUT, exist_ok=True)

files = sorted(p for p in glob.glob(os.path.join(SRC, "*")) if os.path.isfile(p))
files = [p for p in files if os.path.splitext(p)[1].lower() in (".jpg", ".jpeg", ".png", ".gif")]

THUMB = 300
PAD = 14
LABEL_H = 34
COLS = 4
PER = 16

font_path = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
f = ImageFont.truetype(font_path, 17) if os.path.exists(font_path) else ImageFont.load_default()

for part in range((len(files) + PER - 1) // PER):
    chunk = files[part * PER:(part + 1) * PER]
    rows = (len(chunk) + COLS - 1) // COLS
    W = COLS * (THUMB + PAD) + PAD
    H = rows * (THUMB + LABEL_H + PAD) + PAD
    sheet = Image.new("RGB", (W, H), "#f4f1ea")
    d = ImageDraw.Draw(sheet)
    for i, path in enumerate(chunk):
        r, c = divmod(i, COLS)
        x = PAD + c * (THUMB + PAD)
        y = PAD + r * (THUMB + LABEL_H + PAD)
        try:
            im = Image.open(path).convert("RGB")
        except Exception as e:
            print("skip", path, e)
            continue
        im.thumbnail((THUMB, THUMB))
        tile = Image.new("RGB", (THUMB, THUMB), "white")
        tile.paste(im, ((THUMB - im.width) // 2, (THUMB - im.height) // 2))
        sheet.paste(tile, (x, y))
        d.rectangle([x, y, x + THUMB - 1, y + THUMB - 1], outline="#c9c2b4")
        name = os.path.splitext(os.path.basename(path))[0]
        d.text((x + 4, y + THUMB + 5), name[:30], fill="#1d3557", font=f)
    out = os.path.join(OUT, f"part{part+1:02d}.jpg")
    sheet.save(out, quality=85)
    print(out, sheet.size)
