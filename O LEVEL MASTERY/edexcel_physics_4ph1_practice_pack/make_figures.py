#!/usr/bin/env python3
"""Generate the vector figures used by the 4PH1 practice pack.

All figures are plain SVG so WeasyPrint keeps them sharp at print size.
Run from the pack directory:  python make_figures.py
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "figures"
OUT.mkdir(exist_ok=True)

INK = "#1f2937"
GRID = "#d1d5db"
ACCENT = "#0f766e"
GOLD = "#b45309"
PAPER = "#ffffff"
FONT = "DejaVu Sans, sans-serif"


def svg(w, h, body, extra=""):
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
        f'viewBox="0 0 {w} {h}">'
        f'<rect width="{w}" height="{h}" fill="{PAPER}"/>'
        f'{extra}{body}</svg>'
    )


def text(x, y, s, size=20, anchor="middle", fill=INK, weight="normal", style="normal"):
    return (
        f'<text x="{x}" y="{y}" font-family="{FONT}" font-size="{size}" '
        f'text-anchor="{anchor}" fill="{fill}" font-weight="{weight}" '
        f'font-style="{style}">{s}</text>'
    )


def line(x1, y1, x2, y2, stroke=INK, width=3, dash=None, marker=None):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    m = f' marker-end="url(#{marker})"' if marker else ""
    return (
        f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{stroke}" '
        f'stroke-width="{width}" stroke-linecap="round"{d}{m}/>'
    )


def rect(x, y, w, h, fill="none", stroke=INK, width=3, rx=0):
    return (
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}" '
        f'stroke="{stroke}" stroke-width="{width}" rx="{rx}"/>'
    )


def circle(cx, cy, r, fill="none", stroke=INK, width=3):
    return (
        f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" stroke="{stroke}" '
        f'stroke-width="{width}"/>'
    )


def path(d, stroke=INK, fill="none", width=3, marker=None):
    m = f' marker-end="url(#{marker})"' if marker else ""
    return f'<path d="{d}" stroke="{stroke}" fill="{fill}" stroke-width="{width}"{m}/>'


ARROW = (
    '<defs><marker id="arrow" markerWidth="16" markerHeight="16" refX="14" refY="8" '
    'orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L16,8 L0,16 z" fill="#1f2937"/>'
    '</marker><marker id="arrowteal" markerWidth="16" markerHeight="16" refX="14" refY="8" '
    'orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L16,8 L0,16 z" fill="#0f766e"/>'
    '</marker></defs>'
)

# ---------------------------------------------------------------- velocity-time
def vt_graph():
    W, H = 820, 460
    x0, y0, x1, y1 = 100, 390, 770, 50
    sx = lambda t: x0 + (t / 25) * (x1 - x0)
    sy = lambda v: y0 - (v / 30) * (y0 - y1)
    b = []
    for t in range(0, 26, 5):
        b.append(line(sx(t), y0, sx(t), y1, GRID, 1.5))
        b.append(text(sx(t), y0 + 30, str(t), 18))
    for v in range(0, 31, 5):
        b.append(line(x0, sy(v), x1, sy(v), GRID, 1.5))
        b.append(text(x0 - 24, sy(v) + 6, str(v), 18, anchor="end"))
    b.append(line(x0, y0, x1, y0, INK, 3.5, marker="arrow"))
    b.append(line(x0, y0, x0, y1 - 8, INK, 3.5, marker="arrow"))
    b.append(path(f"M{sx(0)},{sy(0)} L{sx(10)},{sy(24)} L{sx(20)},{sy(24)} L{sx(25)},{sy(0)}", ACCENT, width=5))
    b.append(text((x0 + x1) / 2, y0 + 64, "Time / s", 22))
    b.append(f'<text transform="translate(34,{(y0 + y1) / 2}) rotate(-90)" '
             f'font-family="{FONT}" font-size="22" text-anchor="middle" fill="{INK}">Velocity / m/s</text>')
    b.append(text(sx(10) + 8, sy(24) - 22, "24 m/s", 17, anchor="start", fill=ACCENT))
    return svg(W, H, "".join(b), ARROW)


# ---------------------------------------------------------------- distance-time
def dt_graph():
    W, H = 820, 460
    x0, y0, x1, y1 = 100, 390, 770, 50
    sx = lambda t: x0 + (t / 10) * (x1 - x0)
    sy = lambda d: y0 - (d / 70) * (y0 - y1)
    b = []
    for t in range(0, 11, 1):
        b.append(line(sx(t), y0, sx(t), y1, GRID, 1))
    for d in range(0, 71, 10):
        b.append(line(x0, sy(d), x1, sy(d), GRID, 1.5))
        b.append(text(x0 - 24, sy(d) + 6, str(d), 18, anchor="end"))
    for t in range(0, 11, 2):
        b.append(text(sx(t), y0 + 30, str(t), 18))
    b.append(line(x0, y0, x1, y0, INK, 3.5, marker="arrow"))
    b.append(line(x0, y0, x0, y1 - 8, INK, 3.5, marker="arrow"))
    b.append(path(f"M{sx(0)},{sy(0)} L{sx(4)},{sy(20)} L{sx(6)},{sy(20)} L{sx(10)},{sy(60)}", ACCENT, width=5))
    b.append(text((x0 + x1) / 2, y0 + 64, "Time / s", 22))
    b.append(f'<text transform="translate(34,{(y0 + y1) / 2}) rotate(-90)" '
             f'font-family="{FONT}" font-size="22" text-anchor="middle" fill="{INK}">Distance / m</text>')
    return svg(W, H, "".join(b), ARROW)


# ---------------------------------------------------------------- series-parallel circuit
def circuit():
    W, H = 860, 470
    b = []
    # battery
    b.append(line(180, 250, 180, 205, INK, 4))
    b.append(line(160, 205, 200, 205, INK, 4))
    b.append(line(166, 230, 194, 230, INK, 4))
    b.append(line(180, 230, 180, 205, INK, 4))
    b.append(text(135, 222, "12 V", 20, anchor="end", weight="bold"))
    b.append(line(180, 250, 180, 390, INK, 4))
    b.append(line(180, 390, 420, 390, INK, 4))
    b.append(line(180, 205, 180, 80, INK, 4))
    b.append(line(180, 80, 700, 80, INK, 4))
    # series resistor 6 ohm
    b.append(rect(300, 62, 120, 36, PAPER, INK, 4))
    b.append(text(360, 88, "6 Ω", 22, weight="bold"))
    # parallel section
    b.append(line(700, 80, 700, 150, INK, 4))
    b.append(line(700, 150, 700, 320, INK, 4))
    # top branch
    b.append(line(700, 150, 620, 150, INK, 4))
    b.append(rect(500, 132, 120, 36, PAPER, INK, 4))
    b.append(text(560, 158, "12 Ω", 22, weight="bold"))
    b.append(line(500, 150, 420, 150, INK, 4))
    # bottom branch
    b.append(line(700, 320, 620, 320, INK, 4))
    b.append(rect(500, 302, 120, 36, PAPER, INK, 4))
    b.append(text(560, 328, "4 Ω", 22, weight="bold"))
    b.append(line(500, 320, 420, 320, INK, 4))
    # join left
    b.append(line(420, 150, 420, 320, INK, 4))
    b.append(line(420, 320, 420, 390, INK, 4))
    # dots
    for x, y in [(700, 80), (700, 150), (700, 320), (420, 150), (420, 320)]:
        b.append(circle(x, y, 6, INK, INK, 0))
    b.append(text(680, 120, "parallel", 17, anchor="end", fill="#4b5563", style="italic"))
    b.append(text(680, 365, "combination", 17, anchor="end", fill="#4b5563", style="italic"))
    return svg(W, H, "".join(b))


# ---------------------------------------------------------------- refraction
def refraction():
    W, H = 860, 470
    b = []
    # block
    b.append(rect(250, 180, 360, 170, "#f0fdfa", INK, 4))
    b.append(text(550, 255, "glass", 22, fill=ACCENT, style="italic"))
    # normal
    b.append(line(430, 70, 430, 430, "#6b7280", 2.5, dash="10 8"))
    b.append(text(430, 58, "normal", 17, fill="#6b7280"))
    # incident ray
    b.append(line(300, 80, 430, 180, GOLD, 4, marker="arrow"))
    b.append(text(315, 105, "incident ray", 16, anchor="end", fill=GOLD))
    # refracted inside
    b.append(line(430, 180, 528, 350, ACCENT, 4, marker="arrowteal"))
    # emergent
    b.append(line(528, 350, 668, 430, GOLD, 4, marker="arrow"))
    b.append(text(678, 440, "emergent ray", 16, fill=GOLD))
    # angle arcs
    b.append(path("M430,130 A50,50 0 0 0 391,148", "#6b7280", width=2))
    b.append(text(385, 120, "i = 50°", 17, fill="#6b7280", anchor="end"))
    b.append(path("M430,240 A60,60 0 0 1 460,234", "#6b7280", width=2))
    b.append(text(470, 230, "r = 30°", 17, fill="#6b7280", anchor="start"))
    return svg(W, H, "".join(b), ARROW)


# ---------------------------------------------------------------- magnet
def magnet():
    W, H = 860, 430
    b = []
    # bar magnet
    b.append(rect(290, 175, 280, 80, "#fef3c7", INK, 4))
    b.append(line(430, 175, 430, 255, INK, 3))
    b.append(text(355, 226, "N", 34, weight="bold", fill="#9a3412"))
    b.append(text(505, 226, "S", 34, weight="bold", fill="#0f766e"))
    # field lines: simple loops
    b.append(path("M290,195 C190,120 190,80 300,65", "#6b7280", width=3, marker="arrow"))
    b.append(path("M290,235 C160,250 140,340 300,365", "#6b7280", width=3, marker="arrow"))
    b.append(path("M570,195 C670,120 670,80 560,65", "#6b7280", width=3, marker="arrow"))
    b.append(path("M570,235 C700,250 720,340 560,365", "#6b7280", width=3, marker="arrow"))
    b.append(path("M310,175 C250,110 610,110 550,175", "#6b7280", width=3, marker="arrow"))
    b.append(path("M310,255 C250,320 610,320 550,255", "#6b7280", width=3, marker="arrow"))
    # compass at X
    b.append(circle(700, 215, 26, PAPER, INK, 3))
    b.append(line(700, 195, 700, 235, "#9a3412", 4, marker="arrow"))
    b.append(text(700, 270, "X", 22, weight="bold"))
    return svg(W, H, "".join(b), ARROW)


# ---------------------------------------------------------------- transformer
def transformer():
    W, H = 860, 430
    b = []
    # core
    b.append(rect(300, 95, 260, 240, "none", "#6b7280", 10))
    b.append(rect(300, 95, 260, 240, "none", "#9ca3af", 4))
    # primary coil left
    for y in range(120, 320, 34):
        b.append(path(f"M300,{y} C250,{y + 4} 250,{y + 22} 300,{y + 26}", "#0f766e", width=6))
    # secondary right
    for y in range(120, 320, 44):
        b.append(path(f"M560,{y} C610,{y + 4} 610,{y + 26} 560,{y + 30}", "#b45309", width=6))
    # leads
    b.append(line(275, 120, 160, 120, INK, 3))
    b.append(line(160, 120, 160, 90, INK, 3))
    b.append(line(275, 320, 160, 320, INK, 3))
    b.append(line(160, 320, 160, 350, INK, 3))
    b.append(text(120, 105, "Vp", 22, anchor="end", weight="bold", fill=ACCENT))
    b.append(text(120, 350, "Np", 22, anchor="end", weight="bold", fill=ACCENT))
    b.append(line(585, 120, 700, 120, INK, 3))
    b.append(line(700, 120, 700, 90, INK, 3))
    b.append(line(585, 320, 700, 320, INK, 3))
    b.append(line(700, 320, 700, 350, INK, 3))
    b.append(text(720, 105, "Vs", 22, weight="bold", fill=GOLD))
    b.append(text(720, 350, "Ns", 22, weight="bold", fill=GOLD))
    b.append(text(430, 390, "iron core", 18, fill="#4b5563", style="italic"))
    return svg(W, H, "".join(b))


# ---------------------------------------------------------------- EM spectrum
def em_spectrum():
    W, H = 900, 250
    b = []
    labels = ["", "", "", "", "", "", ""]
    x = 40
    w = 112
    for i in range(7):
        b.append(rect(x, 70, w, 80, "#f9fafb", INK, 3))
        b.append(text(x + w / 2, 118, str(i + 1), 26, fill="#9ca3af", weight="bold"))
        x += w + 8
    b.append(text(450, 40, "The electromagnetic spectrum", 24, weight="bold"))
    b.append(text(450, 200, "Increasing wavelength →", 18, fill="#4b5563"))
    b.append(line(40, 215, 860, 215, "#9ca3af", 2, marker="arrow"))
    return svg(W, H, "".join(b), ARROW)


# ---------------------------------------------------------------- three-pin plug
def plug():
    W, H = 860, 470
    b = []
    b.append(rect(280, 60, 300, 330, "#f9fafb", INK, 4, 18))
    # pins
    b.append(rect(330, 390, 40, 50, "#d1d5db", INK, 3))
    b.append(rect(410, 390, 40, 50, "#d1d5db", INK, 3))
    b.append(rect(490, 390, 40, 50, "#d1d5db", INK, 3))
    b.append(text(350, 465, "A", 20, weight="bold"))
    b.append(text(430, 465, "B", 20, weight="bold"))
    b.append(text(510, 465, "C", 20, weight="bold"))
    # cable
    b.append(line(430, 60, 430, 20, INK, 14))
    b.append(text(470, 28, "cable", 17, fill="#4b5563", anchor="start"))
    # fuse holder
    b.append(rect(360, 120, 140, 40, "#fef3c7", INK, 3))
    b.append(text(430, 148, "fuse", 18, fill="#92400e"))
    return svg(W, H, "".join(b))


# ---------------------------------------------------------------- graph grid
def grid():
    W, H = 820, 560
    x0, y0, x1, y1 = 110, 490, 760, 60
    b = []
    for i in range(11):
        x = x0 + i * (x1 - x0) / 10
        b.append(line(x, y0, x, y1, GRID, 1.2))
    for i in range(11):
        y = y0 - i * (y0 - y1) / 10
        b.append(line(x0, y, x1, y, GRID, 1.2))
    b.append(line(x0, y0, x1, y0, INK, 3.5, marker="arrow"))
    b.append(line(x0, y0, x0, y1 - 8, INK, 3.5, marker="arrow"))
    for i in range(0, 11, 2):
        x = x0 + i * (x1 - x0) / 10
        b.append(text(x, y0 + 28, str(i), 17))
    for i in range(0, 11, 2):
        y = y0 - i * (y0 - y1) / 10
        b.append(text(x0 - 22, y + 5, str(i * 10), 17, anchor="end"))
    b.append(text((x0 + x1) / 2, y0 + 62, "Force / N", 21))
    b.append(f'<text transform="translate(36,{(y0 + y1) / 2}) rotate(-90)" '
             f'font-family="{FONT}" font-size="21" text-anchor="middle" fill="{INK}">Extension / mm</text>')
    return svg(W, H, "".join(b), ARROW)


# ---------------------------------------------------------------- transverse wave
def wave():
    W, H = 880, 360
    b = []
    b.append(line(50, 200, 830, 200, "#9ca3af", 2, dash="8 6"))
    pts = []
    import math
    for i in range(0, 801):
        x = 50 + i
        y = 200 - 80 * math.sin(2 * math.pi * i / 400)
        pts.append(f"{x:.1f},{y:.1f}")
    b.append(f'<polyline points="{" ".join(pts)}" fill="none" stroke="{ACCENT}" stroke-width="5"/>')
    # amplitude arrow
    b.append(line(150, 200, 150, 120, GOLD, 3, marker="arrow"))
    b.append(text(135, 160, "amplitude", 17, anchor="end", fill=GOLD))
    # wavelength arrow
    b.append(line(50, 300, 450, 300, INK, 3, marker="arrow"))
    b.append(line(450, 300, 50, 300, INK, 3))
    b.append(text(250, 330, "wavelength", 18))
    return svg(W, H, "".join(b), ARROW)


# ---------------------------------------------------------------- moments beam
def moments():
    W, H = 880, 360
    b = []
    b.append(rect(120, 170, 640, 24, "#e7e5e4", INK, 3))
    b.append(circle(440, 194, 12, INK, INK, 0))
    b.append(text(440, 235, "pivot", 17, fill="#4b5563"))
    # left force
    b.append(line(220, 90, 220, 165, GOLD, 4, marker="arrow"))
    b.append(text(220, 75, "20 N", 18, fill=GOLD, weight="bold"))
    # right force
    b.append(line(660, 90, 660, 165, ACCENT, 4, marker="arrowteal"))
    b.append(text(660, 75, "F", 20, fill=ACCENT, weight="bold"))
    # distances
    b.append(line(220, 280, 440, 280, INK, 2, marker="arrow"))
    b.append(line(440, 280, 220, 280, INK, 2))
    b.append(text(330, 310, "0.40 m", 18))
    b.append(line(440, 280, 660, 280, INK, 2, marker="arrow"))
    b.append(line(660, 280, 440, 280, INK, 2))
    b.append(text(550, 310, "0.60 m", 18))
    return svg(W, H, "".join(b), ARROW)


FIGURES = {
    "fig_vt_graph.svg": vt_graph,
    "fig_dt_graph.svg": dt_graph,
    "fig_circuit.svg": circuit,
    "fig_refraction.svg": refraction,
    "fig_magnet.svg": magnet,
    "fig_transformer.svg": transformer,
    "fig_em_spectrum.svg": em_spectrum,
    "fig_plug.svg": plug,
    "fig_grid.svg": grid,
    "fig_wave.svg": wave,
    "fig_moments.svg": moments,
}

for name, fn in FIGURES.items():
    (OUT / name).write_text(fn(), encoding="utf-8")
    print("wrote", OUT / name)
