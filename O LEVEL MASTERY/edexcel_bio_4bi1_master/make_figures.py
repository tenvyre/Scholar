"""Generate original SVG diagrams for the 4BI1 master guide.

All artwork here is drawn from scratch as schematic teaching diagrams.
No Pearson or textbook artwork is copied.
"""
import os

OUT = os.path.join(os.path.dirname(__file__), "figures")
os.makedirs(OUT, exist_ok=True)

INK = "#1f2d2b"
TEAL = "#0f766e"
DEEP = "#134e4a"
AMBER = "#b45309"
ROSE = "#b91c1c"
VIOLET = "#5b21b6"
GREEN = "#3f6212"
LIGHT = "#e7f0ee"
PAPER = "#fbfaf6"
BLUE = "#1d4ed8"

FONT = "DejaVu Sans, sans-serif"


def svg(w, h, body, bg="none"):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">
<rect x="0" y="0" width="{w}" height="{h}" fill="{bg}"/>
{body}
</svg>'''


def t(x, y, s, size=13, fill=INK, anchor="start", weight="normal", style="normal", family=FONT):
    s = (s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))
    return (f'<text x="{x}" y="{y}" font-family="{family}" font-size="{size}" fill="{fill}" '
            f'text-anchor="{anchor}" font-weight="{weight}" font-style="{style}">{s}</text>')


def line(x1, y1, x2, y2, color=INK, w=1.6, dash=None, cap="round"):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{color}" stroke-width="{w}" stroke-linecap="{cap}"{d}/>'


def rect(x, y, w, h, fill="none", stroke=INK, sw=1.6, rx=0, dash=None):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>'


def circle(cx, cy, r, fill="none", stroke=INK, sw=1.6, dash=None):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>'


def ellipse(cx, cy, rx, ry, fill="none", stroke=INK, sw=1.6, rot=None):
    tr = f' transform="rotate({rot} {cx} {cy})"' if rot is not None else ""
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{tr}/>'


def path(d, fill="none", stroke=INK, sw=1.6, dash=None, cap="round"):
    da = f' stroke-dasharray="{dash}"' if dash else ""
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linecap="{cap}" stroke-linejoin="round"{da}/>'


def arrow(x1, y1, x2, y2, color=INK, w=2.0, head=9):
    import math
    ang = math.atan2(y2 - y1, x2 - x1)
    a1 = ang + math.radians(155)
    a2 = ang - math.radians(155)
    p1 = (x2 + head * math.cos(a1), y2 + head * math.sin(a1))
    p2 = (x2 + head * math.cos(a2), y2 + head * math.sin(a2))
    return (line(x1, y1, x2 - 2 * math.cos(ang), y2 - 2 * math.sin(ang), color, w) +
            f'<polygon points="{x2},{y2} {p1[0]:.1f},{p1[1]:.1f} {p2[0]:.1f},{p2[1]:.1f}" fill="{color}"/>')


def leader(x1, y1, x2, y2, s, anchor="start", size=12, color=INK, dy=0):
    return line(x1, y1, x2, y2, color, 0.9) + circle(x1, y1, 2.2, color, color, 0.5) + t(x2, y2 + dy, s, size, color, anchor)


def label_above(x, y, s, size=12, fill=INK, anchor="middle"):
    return t(x, y, s, size, fill, anchor)


def chip(x, y, s, fill, size=11, pad=7, h=21):
    w = len(s) * size * 0.58 + 2 * pad
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{h/2}" fill="{fill}"/>' +
            t(x + w / 2, y + h / 2 + size * 0.36, s, size, "#ffffff", "middle", "bold"))


def axes(x, y, w, h, xlab, ylab, ymax=100, xmax=10, yticks=5, xticks=5, color=INK):
    g = [line(x, y + h, x + w, y + h, color, 1.4), line(x, y + h, x, y, color, 1.4)]
    for i in range(yticks + 1):
        yy = y + h - h * i / yticks
        g.append(line(x - 5, yy, x, yy, color, 1.0))
        g.append(t(x - 9, yy + 4, str(int(ymax * i / yticks)), 10, color, "end"))
    for i in range(xticks + 1):
        xx = x + w * i / xticks
        g.append(line(xx, y + h, xx, y + h + 5, color, 1.0))
        g.append(t(xx, y + h + 18, str(int(xmax * i / xticks)), 10, color, "middle"))
    g.append(t(x + w / 2, y + h + 38, xlab, 11.5, color, "middle", "bold"))
    g.append(f'<text x="{x-38}" y="{y+h/2}" font-family="{FONT}" font-size="11.5" fill="{color}" text-anchor="middle" font-weight="bold" transform="rotate(-90 {x-38} {y+h/2})">{ylab}</text>')
    return "".join(g)


def panel_title(x, y, s, color=TEAL):
    return (f'<rect x="{x}" y="{y-15}" width="4" height="20" rx="2" fill="{color}"/>' +
            t(x + 11, y, s, 14, color, "start", "bold"))


# ---------------------------------------------------------------- cells
def fig_cells():
    b = []
    b.append(panel_title(30, 28, "ANIMAL CELL", TEAL))
    b.append(panel_title(500, 28, "PLANT CELL", GREEN))
    # animal cell membrane: wobbly closed path
    b.append(path("M170 70 C 250 48, 350 62, 380 120 C 410 178, 372 255, 300 272 C 225 290, 140 262, 118 205 C 96 148, 110 88, 170 70 Z",
                  "#eef7f5", TEAL, 3))
    # nucleus
    b.append(circle(232, 150, 46, "#d9c7ef", "#6d28d9", 2))
    b.append(circle(240, 142, 15, "#b79ce4", "#6d28d9", 1.4))
    b.append(t(232, 210, "nucleus", 11, "#4c1d95", "middle"))
    b.append(line(232, 196, 232, 212, "#6d28d9", 0.9))
    # mitochondria
    for (x, y, rx, ry, rot) in [(330, 105, 27, 12, -25), (300, 235, 25, 11, 15), (145, 232, 24, 11, -10)]:
        b.append(ellipse(x, y, rx, ry, "#fde2c8", AMBER, 1.8, rot))
        b.append(path(f"M{x-rx*0.7} {y} q {rx*0.35} -7 {rx*0.7} 0 q {rx*0.35} 7 {rx*0.7} 0", "none", AMBER, 1.2))
    b.append(t(360, 78, "mitochondrion", 10.5, AMBER, "middle"))
    b.append(line(344, 92, 360, 80, AMBER, 0.9))
    # ribosomes
    for (x, y) in [(180, 110), (195, 122), (285, 190), (300, 178), (350, 190), (162, 178), (275, 220)]:
        b.append(circle(x, y, 3.2, INK, INK, 0.5))
    b.append(t(390, 220, "ribosomes", 10.5, INK, "start"))
    b.append(line(358, 210, 386, 216, INK, 0.9))
    # vesicle
    b.append(circle(330, 165, 13, "#dbeafe", BLUE, 1.4))
    b.append(t(390, 168, "vesicle", 10.5, BLUE, "start"))
    b.append(line(344, 165, 386, 166, BLUE, 0.9))
    # cytoplasm label
    b.append(t(140, 120, "cytoplasm", 10.5, TEAL, "start"))
    b.append(line(158, 123, 187, 128, TEAL, 0.9))
    b.append(t(255, 300, "cell membrane (no cell wall)", 11, TEAL, "middle"))
    b.append(line(255, 278, 255, 294, TEAL, 0.9))

    # plant cell wall + membrane
    b.append(rect(560, 62, 290, 230, "#f2f8e8", GREEN, 5, 8))
    b.append(rect(571, 73, 268, 208, "#fbfdf4", GREEN, 2, 4))
    # vacuole
    b.append(rect(600, 92, 205, 150, "#dceffb", BLUE, 2, 18))
    b.append(t(702, 172, "large permanent", 11, BLUE, "middle"))
    b.append(t(702, 187, "vacuole (cell sap)", 11, BLUE, "middle"))
    # nucleus
    b.append(circle(600, 90, 27, "#d9c7ef", "#6d28d9", 2))
    b.append(t(560, 120, "nucleus", 10.5, "#4c1d95", "end"))
    b.append(line(578, 104, 566, 114, "#6d28d9", 0.9))
    # chloroplasts
    for (x, y, rot) in [(590, 260, -20), (625, 258, 15), (662, 262, -10), (760, 262, 12), (795, 240, -25), (585, 150, 80)]:
        b.append(ellipse(x, y, 17, 8, "#bbf7d0", "#166534", 1.5, rot))
        b.append(circle(x, y, 3, "#166534", "#166534", 0.5))
    b.append(t(700, 300, "chloroplasts", 10.5, "#166534", "middle"))
    b.append(line(690, 272, 700, 292, "#166534", 0.9))
    # mitochondrion
    b.append(ellipse(760, 120, 20, 9, "#fde2c8", AMBER, 1.6, 12))
    b.append(t(800, 112, "mitochondrion", 10.5, AMBER, "middle"))
    b.append(line(778, 116, 792, 113, AMBER, 0.9))
    b.append(t(690, 320, "cell wall + membrane", 11, GREEN, "middle"))
    return svg(900, 340, "".join(b), PAPER)


# ---------------------------------------------------------------- enzyme
def fig_enzyme():
    b = []
    b.append(panel_title(30, 26, "LOCK AND KEY: CATALYSIS", TEAL))
    # enzyme 1
    b.append(path("M60 120 q -25 -45 20 -58 q 45 -12 62 18 q 15 26 -6 42 q -24 16 -46 8 q -18 -8 -30 -10 Z", "#d9f0ec", TEAL, 2.5))
    b.append(path("M92 62 q 10 12 4 22 q -5 9 -16 8 q -10 -1 -12 -11 q -2 -9 8 -14 Z", PAPER, TEAL, 2))
    b.append(t(98, 190, "enzyme", 12, TEAL, "middle", "bold"))
    b.append(t(98, 205, "active site is complementary", 10, INK, "middle"))
    # substrate
    b.append(path("M190 110 q 14 -18 30 0 q 16 18 -2 30 q -18 12 -30 -4 q -10 -14 2 -26 Z", "#fde68a", AMBER, 2))
    b.append(t(205, 190, "substrate", 12, AMBER, "middle", "bold"))
    b.append(arrow(150, 104, 185, 104, INK, 1.6, 7))
    # complex
    b.append(path("M300 120 q -25 -45 20 -58 q 45 -12 62 18 q 15 26 -6 42 q -24 16 -46 8 q -18 -8 -30 -10 Z", "#d9f0ec", TEAL, 2.5))
    b.append(path("M332 62 q 10 12 4 22 q -5 9 -16 8 q -10 -1 -12 -11 q -2 -9 8 -14 Z", "#fde68a", AMBER, 2))
    b.append(t(338, 190, "enzyme–substrate", 12, TEAL, "middle", "bold"))
    b.append(t(338, 205, "complex (transition state)", 10, INK, "middle"))
    b.append(arrow(262, 104, 292, 104, INK, 1.6, 7))
    # products
    b.append(path("M470 90 q 12 -14 25 0 q 13 14 -1 25 q -15 11 -25 -3 q -8 -12 1 -22 Z", "#fde68a", AMBER, 2))
    b.append(path("M520 118 q 12 -14 25 0 q 13 14 -1 25 q -15 11 -25 -3 q -8 -12 1 -22 Z", "#fde68a", AMBER, 2))
    b.append(t(505, 190, "products released", 12, AMBER, "middle", "bold"))
    b.append(t(505, 205, "enzyme unchanged, reusable", 10, INK, "middle"))
    b.append(arrow(428, 104, 462, 100, INK, 1.6, 7))
    # bottom curves
    b.append(panel_title(30, 265, "TEMPERATURE", AMBER))
    b.append(axes(80, 290, 300, 150, "temperature / °C", "rate of reaction", 100, 60, 4, 6))
    b.append(path("M80 430 C 130 420, 180 370, 215 320 C 235 292, 245 288, 252 292 C 270 320, 300 390, 360 425", "none", AMBER, 3))
    b.append(line(250, 292, 250, 440, AMBER, 1, "4 4"))
    b.append(t(250, 288, "optimum", 10, AMBER, "middle", "bold"))
    b.append(t(320, 330, "denatured:", 10, ROSE, "start", "bold"))
    b.append(t(320, 344, "active site loses shape", 10, ROSE))
    b.append(panel_title(500, 265, "pH", VIOLET))
    b.append(axes(550, 290, 300, 150, "pH", "rate of reaction", 100, 14, 4, 7))
    b.append(path("M550 420 C 600 415, 640 390, 675 330 C 690 302, 700 296, 710 300 C 730 330, 760 400, 830 430", "none", VIOLET, 3))
    b.append(line(700, 300, 700, 440, VIOLET, 1, "4 4"))
    b.append(t(700, 296, "optimum pH", 10, VIOLET, "middle", "bold"))
    b.append(t(825, 395, "denatures", 9.5, ROSE, "middle", "bold"))
    return svg(900, 480, "".join(b), PAPER)


# ---------------------------------------------------------------- transport
def fig_transport():
    b = []
    titles = [("DIFFUSION", TEAL, "high → low concentration\n(passive, no energy)"),
              ("OSMOSIS", BLUE, "water only: high → low\nwater potential (passive)"),
              ("ACTIVE TRANSPORT", ROSE, "low → high concentration\n(uses ATP, carrier proteins)")]
    for i, (title, col, sub) in enumerate(titles):
        x0 = 30 + i * 295
        b.append(panel_title(x0, 26, title, col))
        b.append(t(x0, 48, sub, 10.5, INK))
        # membrane bilayer
        ytop = 170
        b.append(rect(x0, ytop, 260, 34, "#fde8c8", "none"))
        for j in range(13):
            cx = x0 + 10 + j * 20
            b.append(circle(cx, ytop + 8, 5, "#f59e0b", "#b45309", 1))
            b.append(line(cx, ytop + 13, cx - 3, ytop + 26, "#b45309", 1))
            b.append(circle(cx, ytop + 26, 5, "#f59e0b", "#b45309", 1))
            b.append(line(cx, ytop + 26, cx + 3, ytop + 13, "#b45309", 1))
        b.append(t(x0 + 130, ytop + 52, "phospholipid bilayer", 9.5, AMBER if False else "#92400e", "middle"))
        # particles above and below
        if i == 0:
            for (px, py) in [(x0+50, 100), (x0+80, 120), (x0+120, 95), (x0+160, 118), (x0+200, 100), (x0+230, 125), (x0+70, 145)]:
                b.append(circle(px, py, 6, "#a7f3d0", TEAL, 1.4))
            for (px, py) in [(x0+90, 255), (x0+140, 270), (x0+195, 250)]:
                b.append(circle(px, py, 6, "#a7f3d0", TEAL, 1.4))
            b.append(arrow(x0+130, 155, x0+130, 205, TEAL, 2.2))
            b.append(t(x0+130, 232, "net movement down gradient", 9.5, TEAL, "middle"))
        elif i == 1:
            for (px, py) in [(x0+50, 105), (x0+100, 120), (x0+160, 100), (x0+215, 120)]:
                b.append(circle(px, py, 6, "#bfdbfe", BLUE, 1.4))
                b.append(t(px, py + 3, "W", 7, BLUE, "middle", "bold"))
            for (px, py) in [(x0+80, 255), (x0+150, 268), (x0+215, 252)]:
                b.append(circle(px, py, 6, "#bfdbfe", BLUE, 1.4))
                b.append(t(px, py + 3, "W", 7, BLUE, "middle", "bold"))
            # aquaporin channel
            b.append(rect(x0+118, ytop-4, 24, 42, "#dbeafe", BLUE, 1.4, 6))
            b.append(arrow(x0+130, 150, x0+130, 205, BLUE, 2.2))
            b.append(t(x0+130, 232, "through partially permeable membrane", 9.5, BLUE, "middle"))
        else:
            for (px, py) in [(x0+50, 255), (x0+95, 268), (x0+145, 252), (x0+200, 266)]:
                b.append(circle(px, py, 6, "#fecaca", ROSE, 1.4))
            for (px, py) in [(x0+70, 105), (x0+120, 120), (x0+185, 102)]:
                b.append(circle(px, py, 6, "#fecaca", ROSE, 1.4))
            b.append(rect(x0+108, ytop-6, 34, 46, "#fee2e2", ROSE, 1.6, 5))
            b.append(arrow(x0+125, 225, x0+125, 145, ROSE, 2.4))
            b.append(t(x0+125, 238, "carrier protein + ATP", 9.5, ROSE, "middle"))
    b.append(t(450, 360, "Same membrane, three different rules. Ask: is energy used? Is it water only? Which way is the gradient?", 10.5, INK, "middle", "italic"))
    return svg(900, 375, "".join(b), PAPER)


# ---------------------------------------------------------------- leaf
def fig_leaf():
    b = []
    b.append(panel_title(30, 26, "LEAF CROSS-SECTION", GREEN))
    # upper epidermis
    b.append(rect(150, 55, 520, 34, "#e5f5d5", GREEN, 2, 8))
    for i in range(11):
        b.append(line(170 + i * 47, 58, 170 + i * 47, 86, "#86a86b", 1))
    # palisade
    for i in range(9):
        x = 165 + i * 57
        b.append(rect(x, 92, 40, 92, "#bbf7d0", "#166534", 1.6, 14))
        b.append(circle(x + 20, 110, 6, "#166534", "#166534", 0.5))
        b.append(circle(x + 20, 140, 6, "#166534", "#166534", 0.5))
    # spongy
    b.append(rect(150, 188, 520, 120, "#f0fdf4", "none"))
    for (x, y, rx, ry, rot) in [(185, 215, 26, 16, -15), (255, 240, 30, 17, 10), (330, 210, 26, 15, -8),
                                (400, 250, 30, 16, 12), (475, 215, 27, 15, -12), (545, 248, 30, 16, 8),
                                (610, 215, 26, 15, -10), (650, 262, 24, 14, 15)]:
        b.append(ellipse(x, y, rx, ry, "#dcfce7", "#4d7c0f", 1.5, rot))
    # air spaces dots
    for (x, y) in [(220, 270), (295, 200), (370, 270), (445, 205), (515, 278), (585, 200), (640, 240)]:
        b.append(t(x, y, "•", 18, "#94a3b8", "middle"))
    # lower epidermis with stoma
    b.append(rect(150, 308, 520, 34, "#e5f5d5", GREEN, 2, 8))
    b.append(ellipse(410, 325, 24, 14, PAPER, GREEN, 2))
    b.append(t(410, 330, "stoma", 9, GREEN, "middle", "bold"))
    # guard cells
    b.append(path("M384 308 q -18 17 0 34 q -14 -17 0 -34", "#86efac", "#166534", 1.4))
    b.append(path("M436 308 q 18 17 0 34 q 14 -17 0 -34", "#86efac", "#166534", 1.4))
    # cuticle
    b.append(line(160, 50, 740, 50, "#ca8a04", 4))
    # labels
    b.append(leader(300, 70, 120, 48, "cuticle (waxy, waterproof)", "end", 10.5))
    b.append(leader(500, 70, 690, 44, "upper epidermis", "start", 10.5))
    b.append(leader(240, 130, 90, 115, "palisade mesophyll", "end", 11, "#166534"))
    b.append(leader(470, 235, 690, 185, "spongy mesophyll", "start", 11, "#4d7c0f"))
    b.append(leader(620, 250, 690, 250, "air spaces", "start", 10.5, "#64748b"))
    b.append(leader(436, 325, 690, 318, "guard cells + stoma", "start", 10.5, GREEN))
    b.append(leader(200, 325, 90, 350, "lower epidermis", "end", 10.5))
    b.append(leader(600, 120, 690, 110, "chloroplasts", "start", 10.5, "#166534"))
    # vein
    b.append(ellipse(580, 160, 32, 28, "#fecaca", ROSE, 2))
    b.append(t(580, 164, "vein", 9, ROSE, "middle", "bold"))
    b.append(t(450, 380, "Top: maximum light. Bottom: maximum gas exchange. Every layer is an answer to 'adaptation'.", 10.5, INK, "middle", "italic"))
    return svg(900, 400, "".join(b), PAPER)


# ---------------------------------------------------------------- villus
def fig_villus():
    b = []
    b.append(panel_title(30, 26, "VILLUS: THE ABSORPTION SURFACE", ROSE))
    # villus finger shape
    b.append(path("M120 330 L120 180 C120 80 300 80 300 180 L300 330 Z", "#fde8e8", ROSE, 3))
    # epithelium
    b.append(path("M120 330 L120 180 C120 105 175 90 210 90 C245 90 300 105 300 180 L300 330", "none", "#7f1d1d", 2))
    # microvilli
    for i in range(13):
        x = 108 + i * 16
        if x > 295:
            continue
        b.append(line(x, 168 if 120 < x < 300 else 330, x, 150 if 120 < x < 300 else 345, "#7f1d1d", 2))
    # capillary
    b.append(path("M155 330 L155 230 C155 170 260 170 260 230 L260 330", "none", "#dc2626", 9))
    b.append(path("M155 300 L155 232 C155 182 260 182 260 232 L260 300", "none", "#fecaca", 3))
    # lacteal
    b.append(path("M205 330 L205 215", "none", "#65a30d", 9))
    b.append(t(205, 205, "lacteal", 10, "#3f6212", "middle", "bold"))
    # labels
    b.append(leader(128, 158, 60, 130, "epithelial cell", "end", 10.5))
    b.append(leader(150, 150, 55, 160, "microvilli", "end", 10.5, "#7f1d1d"))
    b.append(leader(205, 120, 330, 95, "one cell thick → short diffusion distance", "start", 10.5))
    b.append(leader(207, 260, 330, 250, "capillary: glucose + amino acids\n→ blood", "start", 10.5, "#b91c1c"))
    b.append(leader(205, 300, 330, 320, "lacteal: fatty acids + glycerol\n→ lymph", "start", 10.5, "#3f6212"))
    b.append(t(520, 70, "WHY IT WINS MARKS", 12, ROSE, "start", "bold"))
    pts = ["large surface area (many villi + microvilli)",
           "thin wall: one cell thick",
           "rich blood supply maintains concentration gradient",
           "lacteal for lipid absorption",
           "mitochondria for active transport",
           "moist surface"]
    for i, p in enumerate(pts):
        b.append(circle(530, 92 + i * 26, 3, ROSE, ROSE, 0.5))
        b.append(t(540, 96 + i * 26, p, 10.5, INK))
    return svg(820, 380, "".join(b), PAPER)


# ---------------------------------------------------------------- heart
def fig_heart():
    b = []
    b.append(panel_title(30, 26, "THE HEART", ROSE))
    # body
    b.append(path("M250 70 C 340 55, 430 85, 455 150 C 480 215, 445 300, 380 330 C 340 348, 300 340, 280 310 C 250 340, 200 345, 170 320 C 110 275, 110 170, 160 115 C 185 88, 215 72, 250 70 Z", "#fdf2f2", ROSE, 3))
    # septum
    b.append(path("M305 78 L305 330", "none", ROSE, 4))
    # atria top
    b.append(path("M175 130 C 210 100 260 105 285 130", "none", "#9f1239", 2))
    b.append(path("M325 130 C 355 102 405 108 435 135", "none", "#9f1239", 2))
    # ventricles
    b.append(t(235, 235, "RIGHT", 11, "#9f1239", "middle", "bold"))
    b.append(t(235, 250, "VENTRICLE", 9.5, "#9f1239", "middle"))
    b.append(t(378, 235, "LEFT", 11, "#9f1239", "middle", "bold"))
    b.append(t(378, 250, "VENTRICLE", 9.5, "#9f1239", "middle"))
    b.append(t(235, 145, "right atrium", 10, "#9f1239", "middle"))
    b.append(t(380, 145, "left atrium", 10, "#9f1239", "middle"))
    # valves
    b.append(path("M225 165 L245 190 L265 165", "none", "#7f1d1d", 2.2))
    b.append(path("M345 165 L365 190 L385 165", "none", "#7f1d1d", 2.2))
    # vessels
    b.append(path("M200 110 C 190 55, 160 40, 130 38", "none", BLUE, 9))
    b.append(path("M225 100 C 225 55, 235 40, 235 22", "none", ROSE, 9))
    b.append(path("M390 102 C 400 48, 430 30, 460 26", "none", ROSE, 9))
    b.append(path("M410 112 C 440 90, 470 95, 490 110", "none", BLUE, 9))
    b.append(t(105, 78, "vena cava", 10.5, BLUE, "end", "bold"))
    b.append(line(108, 74, 190, 118, BLUE, 0.9))
    b.append(t(235, 20, "aorta", 10.5, ROSE, "middle", "bold"))
    b.append(t(468, 38, "pulmonary artery", 10.5, ROSE, "start", "bold"))
    b.append(t(495, 115, "pulmonary vein", 10.5, BLUE, "start", "bold"))
    # thickness callout
    b.append(t(378, 290, "thick muscular wall", 9.5, "#7f1d1d", "middle"))
    b.append(t(378, 303, "→ high pressure to body", 9.5, "#7f1d1d", "middle"))
    b.append(t(235, 290, "thinner wall", 9.5, "#7f1d1d", "middle"))
    b.append(t(235, 303, "→ lungs only", 9.5, "#7f1d1d", "middle"))
    # right side flow arrows
    for (x1,y1,x2,y2) in [(235,115,235,140),(235,200,235,270),(235,300,205,315)]:
        b.append(arrow(x1,y1,x2,y2,"#9f1239",1.4,6))
    # legend
    b.append(t(560, 70, "BLOOD PATH", 12, TEAL, "start", "bold"))
    steps = ["body → vena cava → right atrium", "→ right ventricle → pulmonary artery",
             "→ lungs (oxygenated)", "→ pulmonary vein → left atrium",
             "→ left ventricle → aorta → body"]
    for i, s in enumerate(steps):
        b.append(t(560, 95 + i * 24, s, 10.5, INK))
    b.append(t(560, 235, "VALVES", 12, TEAL, "start", "bold"))
    b.append(t(560, 258, "Atrioventricular: stop backflow into atria.", 10.5, INK))
    b.append(t(560, 274, "Semi-lunar: stop backflow from arteries.", 10.5, INK))
    b.append(t(560, 300, "Left wall thicker because it pumps", 10.5, INK))
    b.append(t(560, 315, "blood around the whole body.", 10.5, INK))
    b.append(t(430, 375, "The heart is a double pump: right → lungs, left → body. Never say 'the heart pumps blood around the body' and stop there.", 10, INK, "middle", "italic"))
    return svg(900, 390, "".join(b), PAPER)


# ---------------------------------------------------------------- alveolus
def fig_alveolus():
    b = []
    b.append(panel_title(30, 26, "ALVEOLUS + CAPILLARY", BLUE))
    b.append(circle(280, 190, 110, "#eff6ff", BLUE, 4))
    b.append(circle(280, 190, 100, "#f8fbff", BLUE, 1.2, "5 5"))
    # capillary wrapping
    b.append(path("M110 260 C 80 200, 120 120, 200 95 C 290 65, 390 105, 420 175 C 445 235, 400 290, 330 305", "none", "#dc2626", 18))
    b.append(path("M110 260 C 80 200, 120 120, 200 95 C 290 65, 390 105, 420 175 C 445 235, 400 290, 330 305", "none", "#fecaca", 8))
    # red cells in capillary
    for (x, y, rot) in [(125, 220, 30), (160, 135, 50), (235, 88, 10), (330, 92, -20), (405, 135, -50), (420, 215, -70), (370, 285, 10)]:
        b.append(ellipse(x, y, 12, 7, "#ef4444", "#7f1d1d", 1, rot))
    # labels
    b.append(leader(280, 190, 420, 70, "air space: high O₂,\nlow CO₂", "start", 10.5))
    b.append(leader(190, 180, 20, 105, "one-cell-thick wall", "start", 10.5, BLUE))
    b.append(leader(330, 305, 440, 330, "blood: low O₂, high CO₂", "start", 10.5, "#b91c1c"))
    b.append(t(285, 195, "O₂", 22, BLUE, "middle", "bold"))
    b.append(arrow(300, 205, 345, 235, BLUE, 2))
    b.append(t(245, 240, "CO₂", 18, "#64748b", "middle", "bold"))
    b.append(arrow(235, 232, 190, 200, "#64748b", 2))
    b.append(t(620, 70, "ADAPTATIONS (name the physics)", 12, BLUE, "start", "bold"))
    pts = ["huge total surface area (millions of alveoli)",
           "wall one cell thick → short diffusion path",
           "dense capillary network → steep gradient",
           "ventilation replaces air → keeps gradient",
           "moist lining → gases dissolve first",
           "surfactant stops alveoli collapsing"]
    for i, p in enumerate(pts):
        b.append(circle(630, 92 + i * 26, 3, BLUE, BLUE, 0.5))
        b.append(t(640, 96 + i * 26, p, 10.5, INK))
    b.append(t(450, 380, "Fick's law in words: rate ∝ surface area × concentration difference ÷ thickness.", 10.5, INK, "middle", "italic"))
    return svg(900, 395, "".join(b), PAPER)


# ---------------------------------------------------------------- nephron
def fig_nephron():
    b = []
    b.append(panel_title(30, 26, "NEPHRON: FILTER, REABSORB, COLLECT", VIOLET))
    # glomerulus + capsule
    b.append(circle(120, 120, 46, "#f5f3ff", VIOLET, 3))
    b.append(path("M100 100 q 22 -18 40 4 q 18 22 -4 38 q -22 16 -38 -4 q -14 -20 2 -38", "none", ROSE, 8))
    b.append(circle(120, 120, 16, "#fecaca", ROSE, 2))
    b.append(t(120, 60, "Bowman's capsule", 10, VIOLET, "middle", "bold"))
    b.append(t(120, 185, "glomerulus", 10, ROSE, "middle", "bold"))
    # tubule path
    b.append(path("M166 120 C 230 110, 250 90, 270 120 C 295 155, 250 180, 265 215 C 280 250, 330 240, 345 210 C 360 180, 350 160, 370 150 C 400 135, 430 160, 450 190 C 470 220, 470 260, 500 275 L 560 275", "none", VIOLET, 7))
    b.append(t(245, 80, "proximal convoluted tubule (PCT)", 10, VIOLET, "middle", "bold"))
    b.append(t(300, 295, "loop of Henle", 10, VIOLET, "middle", "bold"))
    b.append(t(470, 305, "distal convoluted tubule", 10, VIOLET, "middle", "bold"))
    b.append(t(600, 262, "collecting duct → ureter", 10, VIOLET, "start", "bold"))
    # arrows for reabsorption
    b.append(arrow(275, 115, 275, 75, TEAL, 1.6, 6))
    b.append(t(285, 70, "glucose, amino acids, most water", 9.5, TEAL))
    b.append(arrow(400, 165, 400, 130, TEAL, 1.6, 6))
    b.append(t(410, 125, "water (descending limb)", 9.5, TEAL))
    b.append(arrow(500, 265, 500, 225, TEAL, 1.6, 6))
    b.append(t(510, 220, "water (ADH-dependent)", 9.5, TEAL))
    b.append(t(120, 235, "ULTRAFILTRATION", 11, ROSE, "middle", "bold"))
    b.append(t(120, 250, "high pressure in glomerulus", 9.5, ROSE, "middle"))
    b.append(t(120, 264, "forces small molecules through", 9.5, ROSE, "middle"))
    b.append(t(120, 278, "basement membrane", 9.5, ROSE, "middle"))
    b.append(t(120, 300, "PROTEINS + CELLS STAY", 10, ROSE, "middle", "bold"))
    b.append(t(620, 80, "WHAT IS IN FILTRATE?", 11, VIOLET, "start", "bold"))
    for i, s in enumerate(["water", "glucose", "amino acids", "salts / ions", "urea"]):
        b.append(t(620, 104 + i * 20, "✓ " + s, 10.5, TEAL))
    for i, s in enumerate(["red blood cells", "large proteins"]):
        b.append(t(620, 214 + i * 20, "✗ " + s, 10.5, ROSE))
    b.append(t(620, 275, "SELECTIVE reabsorption:", 10.5, VIOLET, "start", "bold"))
    b.append(t(620, 292, "only useful molecules are", 10, INK))
    b.append(t(620, 306, "taken back by active transport.", 10, INK))
    b.append(t(450, 345, "Order matters: pressure filtration → selective reabsorption → ADH-controlled water recovery.", 10, INK, "middle", "italic"))
    return svg(850, 360, "".join(b), PAPER)


# ---------------------------------------------------------------- reflex
def fig_reflex():
    b = []
    b.append(panel_title(30, 26, "WITHDRAWAL REFLEX ARC", ROSE))
    # finger
    b.append(path("M60 210 q 0 -55 45 -55 q 45 0 45 55 l 0 80 l -90 0 Z", "#fde8d7", "#c2410c", 2))
    b.append(t(105, 225, "finger", 11, "#9a3412", "middle", "bold"))
    b.append(t(105, 242, "stimulus: heat", 9, "#9a3412", "middle"))
    # sensory neurone
    b.append(path("M150 230 C 230 230, 250 160, 330 160", "none", BLUE, 7))
    b.append(circle(150, 230, 12, "#dbeafe", BLUE, 2))
    b.append(t(240, 145, "sensory neurone", 10, BLUE, "middle", "bold"))
    # dorsal root ganglion
    b.append(circle(265, 185, 12, "#bfdbfe", BLUE, 2))
    b.append(t(265, 165, "dorsal root ganglion", 8.5, BLUE, "middle"))
    # spinal cord
    b.append(rect(355, 90, 90, 150, "#f5f3ff", VIOLET, 3, 16))
    b.append(circle(400, 165, 30, "#ede9fe", VIOLET, 2))
    b.append(t(400, 74, "SPINAL CORD", 10, VIOLET, "middle", "bold"))
    # synapse
    b.append(circle(335, 160, 10, "#a7f3d0", TEAL, 2))
    b.append(t(335, 140, "synapse", 8.5, TEAL, "middle"))
    # relay
    b.append(path("M400 165 C 430 165, 430 220, 455 220", "none", VIOLET, 6))
    b.append(t(432, 245, "relay neurone", 9.5, VIOLET, "middle", "bold"))
    # motor
    b.append(path("M455 220 C 520 220, 520 290, 590 290", "none", ROSE, 7))
    b.append(t(525, 310, "motor neurone", 10, ROSE, "middle", "bold"))
    # muscle
    b.append(ellipse(640, 290, 55, 32, "#fecaca", ROSE, 2.5, -10))
    b.append(t(640, 344, "effector: biceps contracts", 10, ROSE, "middle", "bold"))
    b.append(t(640, 360, "→ hand pulls away", 9.5, ROSE, "middle"))
    # sequence
    seq = ["1 receptor detects heat", "2 impulse → sensory neurone", "3 synapse: neurotransmitter diffuses",
           "4 relay neurone in spinal cord", "5 motor neurone", "6 muscle effector responds"]
    for i, s in enumerate(seq):
        b.append(t(60, 320 + i * 0, "", 1))  # placeholder
    # put sequence bottom in two columns
    for i, s in enumerate(seq[:3]):
        b.append(t(60, 330 + i * 17, s, 9.5, INK))
    for i, s in enumerate(seq[3:]):
        b.append(t(300, 330 + i * 17, s, 9.5, INK))
    b.append(t(450, 395, "Reflex = involuntary, rapid, protective. The brain is informed but does not start the response.", 10, INK, "middle", "italic"))
    return svg(760, 410, "".join(b), PAPER)


def write(name, content):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
        f.write(content)
    print("wrote", name, len(content))


if __name__ == "__main__":
    write("fig_cells.svg", fig_cells())
    write("fig_enzyme.svg", fig_enzyme())
    write("fig_transport.svg", fig_transport())
    write("fig_leaf.svg", fig_leaf())
    write("fig_villus.svg", fig_villus())
    write("fig_heart.svg", fig_heart())
    write("fig_alveolus.svg", fig_alveolus())
    write("fig_nephron.svg", fig_nephron())
    write("fig_reflex.svg", fig_reflex())
