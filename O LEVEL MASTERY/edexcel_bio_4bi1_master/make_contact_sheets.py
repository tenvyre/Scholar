"""Build labelled contact sheets from downloaded Wikimedia Commons candidates.

Usage:
    python make_contact_sheets.py [topic ...]

Writes assets/candidates/_sheets/<topic>.jpg with a numbered grid.
The number is the candidate index used in meta.json.
"""

import os
import sys
import glob
from PIL import Image, ImageDraw, ImageFont

BASE = os.path.dirname(os.path.abspath(__file__))
CAND = os.path.join(BASE, "assets", "candidates")
OUT = os.path.join(CAND, "_sheets")
os.makedirs(OUT, exist_ok=True)

THUMB = 300
PAD = 14
LABEL_H = 30
COLS = 4


def font(size=20):
    for path in (
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ):
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def sheet_for(topic):
    folder = os.path.join(CAND, topic)
    files = sorted(
        [p for p in glob.glob(os.path.join(folder, "*")) if not p.endswith(".json")],
        key=lambda p: int(os.path.splitext(os.path.basename(p))[0])
        if os.path.splitext(os.path.basename(p))[0].isdigit()
        else 999,
    )
    if not files:
        return None
    rows = (len(files) + COLS - 1) // COLS
    W = COLS * (THUMB + PAD) + PAD
    H = rows * (THUMB + LABEL_H + PAD) + PAD
    sheet = Image.new("RGB", (W, H), "#f4f1ea")
    d = ImageDraw.Draw(sheet)
    f = font(20)
    for i, path in enumerate(files):
        r, c = divmod(i, COLS)
        x = PAD + c * (THUMB + PAD)
        y = PAD + r * (THUMB + LABEL_H + PAD)
        try:
            im = Image.open(path).convert("RGB")
        except Exception as e:
            print("skip", path, e)
            continue
        im.thumbnail((THUMB, THUMB))
        # centre on white tile
        tile = Image.new("RGB", (THUMB, THUMB), "white")
        tile.paste(im, ((THUMB - im.width) // 2, (THUMB - im.height) // 2))
        sheet.paste(tile, (x, y))
        d.rectangle([x, y, x + THUMB - 1, y + THUMB - 1], outline="#c9c2b4")
        idx = os.path.splitext(os.path.basename(path))[0]
        d.text((x + 4, y + THUMB + 4), f"#{idx}", fill="#1d3557", font=f)
    out = os.path.join(OUT, topic + ".jpg")
    sheet.save(out, quality=82)
    return out


def main():
    topics = sys.argv[1:] or sorted(
        d for d in os.listdir(CAND) if os.path.isdir(os.path.join(CAND, d)) and not d.startswith("_")
    )
    for t in topics:
        out = sheet_for(t)
        if out:
            print(out, os.path.getsize(out))


if __name__ == "__main__":
    main()
