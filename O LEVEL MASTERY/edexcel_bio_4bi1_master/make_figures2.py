"""Second batch of original SVG teaching diagrams."""
from make_figures import (svg, t, line, rect, circle, ellipse, path, arrow, leader,
                          panel_title, axes, write, INK, TEAL, DEEP, AMBER, ROSE,
                          VIOLET, GREEN, BLUE, PAPER)


def fig_eye():
    b = []
    b.append(panel_title(30, 26, "THE EYE: A RECEPTOR WITH AUTOFOCUS", TEAL))
    b.append(circle(300, 190, 120, "#f8fafc", INK, 3))
    # cornea
    b.append(path("M232 100 C 190 140, 190 240, 232 280", "none", "#93c5fd", 8))
    # iris
    b.append(line(255, 105, 240, 150, "#7c3aed", 10))
    b.append(line(255, 275, 240, 230, "#7c3aed", 10))
    b.append(t(205, 190, "pupil", 11, "#4c1d95", "middle", "bold"))
    # lens
    b.append(ellipse(300, 190, 26, 55, "#dbeafe", BLUE, 2))
    b.append(t(300, 196, "lens", 10, BLUE, "middle", "bold"))
    # retina
    b.append(path("M392 92 C 440 140, 440 240, 392 288", "none", "#fca5a5", 7))
    b.append(t(425, 190, "retina", 10.5, ROSE, "middle", "bold"))
    # optic nerve
    b.append(path("M400 250 C 450 265, 470 280, 500 285", "none", "#fbbf24", 12))
    b.append(t(505, 290, "optic nerve", 10.5, "#92400e", "start", "bold"))
    # ciliary body
    b.append(ellipse(262, 120, 12, 9, "#ddd6fe", VIOLET, 2))
    b.append(t(330, 82, "ciliary muscle", 10, VIOLET, "middle", "bold"))
    b.append(line(274, 118, 318, 86, VIOLET, 0.9))
    b.append(line(274, 262, 318, 294, VIOLET, 0.9))
    b.append(t(330, 330, "suspensory ligaments", 10, VIOLET, "middle", "bold"))
    b.append(t(300, 190 + 75, "fovea", 9, INK, "middle"))
    b.append(circle(392, 190, 3, INK, INK, 0.5))
    b.append(t(150, 372, "Light → cornea → pupil → lens → retina → optic nerve → brain", 10.5, INK, "start"))

    b.append(panel_title(560, 26, "FOCUSING", VIOLET))
    # near
    b.append(t(560, 60, "NEAR object", 11, TEAL, "start", "bold"))
    b.append(ellipse(650, 82, 20, 34, "#bfdbfe", BLUE, 2))
    b.append(t(700, 78, "ciliary muscles CONTRACT", 9.5, INK))
    b.append(t(700, 92, "suspensory ligaments SLACKEN", 9.5, INK))
    b.append(t(700, 106, "lens THICKENS (more convex)", 9.5, INK))
    b.append(t(700, 120, "more refraction, short focal length", 9.5, INK))
    # far
    b.append(t(560, 160, "DISTANT object", 11, AMBER, "start", "bold"))
    b.append(ellipse(650, 182, 14, 34, "#fde68a", AMBER, 2))
    b.append(t(700, 178, "ciliary muscles RELAX", 9.5, INK))
    b.append(t(700, 192, "suspensory ligaments TIGHTEN", 9.5, INK))
    b.append(t(700, 206, "lens THIN (less convex)", 9.5, INK))
    b.append(t(700, 220, "less refraction, long focal length", 9.5, INK))
    # pupil reflex
    b.append(t(560, 262, "LIGHT INTENSITY → PUPIL REFLEX", 11, ROSE, "start", "bold"))
    b.append(circle(600, 295, 18, "#111827", "#111827", 1))
    b.append(t(600, 330, "bright: circular muscles contract, radial relax → pupil smaller", 8.8, INK, "start"))
    b.append(circle(600, 355, 8, "#111827", "#111827", 1))
    b.append(t(620, 360, "dim: radial muscles contract → pupil larger", 8.8, INK, "start"))
    return svg(900, 400, "".join(b), PAPER)


def fig_flower():
    b = []
    b.append(panel_title(30, 26, "INSECT-POLLINATED", ROSE))
    b.append(panel_title(480, 26, "WIND-POLLINATED", TEAL))
    # insect flower
    b.append(path("M150 300 L150 180", "none", GREEN, 5))
    for i in range(6):
        import math
        a = math.radians(200 + i * 28)
        x = 150 + 80 * math.cos(a)
        y = 175 + 55 * math.sin(a)
        b.append(ellipse(x, y, 42, 22, "#fecdd3", ROSE, 2, 200 + i * 28))
    b.append(circle(150, 175, 30, "#fde68a", AMBER, 2))
    b.append(t(150, 180, "nectar", 9, AMBER, "middle", "bold"))
    # stamens and stigma inside
    b.append(line(150, 170, 130, 120, "#7c3aed", 3))
    b.append(circle(130, 116, 7, "#fbbf24", AMBER, 1.5))
    b.append(t(105, 108, "anther inside", 9.5, AMBER, "end", "bold"))
    b.append(line(150, 170, 172, 112, "#166534", 3))
    b.append(circle(174, 108, 6, "#166534", GREEN, 1.5))
    b.append(t(185, 100, "stigma inside", 9.5, GREEN, "start", "bold"))
    b.append(t(150, 355, "large colourful petals • scent • nectar • sticky pollen • few, large pollen grains", 8.8, INK, "middle"))
    # wind flower
    b.append(path("M600 300 L600 150", "none", GREEN, 5))
    b.append(ellipse(600, 155, 26, 12, "#d9f99d", GREEN, 2))
    b.append(t(600, 190, "small petals", 8, GREEN, "middle"))
    # dangling anthers
    for x in [570, 600, 630]:
        b.append(line(600, 155, x, 95, "#92400e", 2))
        b.append(ellipse(x, 90, 9, 6, "#fbbf24", AMBER, 1.5))
    b.append(t(645, 108, "anthers hang outside", 9.0, AMBER, "start", "bold"))
    # feathery stigma
    b.append(path("M600 150 C 620 120, 660 110, 680 80", "none", "#166534", 3))
    b.append(path("M660 95 l 14 -8 M665 102 l 16 -2 M655 88 l 8 -14", "none", "#166534", 2))
    b.append(t(690, 55, "large feathery stigma", 9.0, GREEN, "start", "bold"))
    b.append(t(600, 355, "small/dull petals • no scent/nectar • light pollen • exposed anthers and stigma", 8.8, INK, "middle"))
    b.append(t(450, 385, "Insect = targeted but costly. Wind = wasteful but cheap. Every structural difference is a trade-off.", 9.5, INK, "middle", "italic"))
    return svg(900, 400, "".join(b), PAPER)


def fig_menstrual():
    b = []
    b.append(panel_title(30, 26, "MENSTRUAL CYCLE: FOUR HORMONES, ONE STORY", VIOLET))
    x, y, w, h = 80, 70, 700, 260
    b.append(axes(x, y, w, h, "day of cycle", "relative level", 100, 28, 4, 7))
    # lining thickness
    b.append(path("M80 300 C 130 300, 150 250, 190 250 C 230 250, 250 300, 290 315 L360 320 C 400 300, 430 220, 470 220 C 520 220, 540 300, 600 320 L780 320", "none", "#d6d3d1", 10))
    b.append(t(700, 315, "uterus lining", 9, "#78716c", "end", "bold"))
    # FSH
    b.append(path("M80 310 C 120 300, 150 200, 200 190 C 240 182, 260 260, 300 300 C 330 325, 350 325, 420 325 L780 325", "none", BLUE, 2.6))
    # LH surge
    b.append(path("M80 325 L300 325 C 340 325, 355 120, 380 110 C 405 120, 415 300, 450 320 L780 325", "none", ROSE, 2.6))
    # oestrogen
    b.append(path("M80 320 C 150 315, 180 250, 230 230 C 280 210, 310 180, 340 175 C 380 170, 400 250, 430 285 C 460 315, 520 320, 780 325", "none", TEAL, 2.6))
    # progesterone
    b.append(path("M80 325 L330 325 C 360 320, 380 240, 420 220 C 470 195, 520 230, 550 280 C 580 320, 650 325, 780 325", "none", AMBER, 2.6))
    b.append(line(360, 70, 360, 330, VIOLET, 1, "4 4"))
    b.append(t(360, 62, "ovulation ≈ day 14", 10, VIOLET, "middle", "bold"))
    # legend
    items = [("FSH", BLUE), ("LH", ROSE), ("oestrogen", TEAL), ("progesterone", AMBER)]
    for i, (s, c) in enumerate(items):
        b.append(line(90 + i * 120, 365, 115 + i * 120, 365, c, 3))
        b.append(t(120 + i * 120, 369, s, 9.5, c, "start", "bold"))
    b.append(t(80, 395, "FSH → follicle grows → oestrogen rises → LH surge → ovulation → progesterone maintains lining.", 9.5, INK, "start"))
    b.append(t(80, 412, "If no fertilisation, progesterone falls → lining breaks down → menstruation → FSH rises again.", 9.5, INK, "start"))
    return svg(820, 425, "".join(b), PAPER)


def fig_dna():
    b = []
    b.append(panel_title(30, 26, "FROM GENE TO PROTEIN", VIOLET))
    # DNA helix
    for i in range(9):
        yy = 70 + i * 18
        b.append(path(f"M110 {yy} C 140 {yy-14}, 170 {yy+14}, 200 {yy}", "none", BLUE, 2.2))
        b.append(path(f"M110 {yy+6} C 140 {yy-8}, 170 {yy+20}, 200 {yy+6}", "none", ROSE, 2.2))
        b.append(line(125, yy - 3, 125, yy + 4, "#94a3b8", 1))
        b.append(line(155, yy - 6, 155, yy + 2, "#94a3b8", 1))
        b.append(line(185, yy - 2, 185, yy + 5, "#94a3b8", 1))
    b.append(t(155, 250, "DNA double helix", 10.5, VIOLET, "middle", "bold"))
    b.append(t(155, 266, "A–T, C–G", 10, INK, "middle"))
    # arrow to transcription
    b.append(arrow(215, 150, 270, 150, INK, 2))
    b.append(t(243, 138, "transcription", 9.5, INK, "middle", "bold"))
    # mRNA
    b.append(path("M280 150 C 300 135, 320 165, 340 150 C 360 135, 380 165, 400 150", "none", TEAL, 3))
    b.append(t(340, 180, "mRNA (single strand, U instead of T)", 9.5, TEAL, "middle", "bold"))
    b.append(t(340, 196, "leaves nucleus through a pore", 9, INK, "middle"))
    # ribosome
    b.append(ellipse(460, 150, 34, 26, "#fde68a", AMBER, 2))
    b.append(t(460, 155, "ribosome", 8.5, AMBER, "middle", "bold"))
    b.append(arrow(405, 150, 424, 150, INK, 2))
    # tRNA
    b.append(path("M460 120 C 480 100, 510 105, 520 120", "none", VIOLET, 2))
    b.append(t(520, 105, "tRNA brings amino acid", 9, VIOLET, "start", "bold"))
    b.append(t(520, 120, "anticodon pairs with codon", 8.5, INK))
    # polypeptide
    b.append(path("M495 165 C 540 175, 560 160, 590 170 C 620 180, 640 165, 670 175", "none", ROSE, 3))
    for i, xx in enumerate([520, 555, 590, 625, 660]):
        b.append(circle(xx, 170 + (i % 2) * 3, 8, "#fecaca", ROSE, 1.4))
    b.append(t(600, 200, "polypeptide → protein", 9.5, ROSE, "middle", "bold"))
    # key
    b.append(t(280, 250, "CODON = 3 bases on mRNA.  ANTICODON = 3 bases on tRNA.", 9.5, INK, "start", "bold"))
    b.append(t(280, 266, "Base sequence → amino acid sequence → protein shape → phenotype.", 9.5, INK, "start"))
    # mutation inset
    b.append(rect(650, 235, 310, 90, "#fff7ed", AMBER, 1.5, 8))
    b.append(t(575, 255, "MUTATION", 10.5, AMBER, "start", "bold"))
    b.append(t(575, 271, "substitution / insertion / deletion", 9, INK))
    b.append(t(575, 287, "→ changed codon → changed amino acid", 9, INK))
    b.append(t(575, 303, "→ protein may not fold correctly", 9, INK))
    b.append(t(575, 319, "often no effect (code is degenerate)", 9, INK))
    return svg(900, 335, "".join(b), PAPER)


def fig_mitosis_meiosis():
    b = []
    b.append(panel_title(30, 26, "MITOSIS", TEAL))
    b.append(panel_title(480, 26, "MEIOSIS", VIOLET))
    def chrom(x, y, c1=TEAL, c2=None):
        g = [path(f"M{x} {y} q -10 -16 0 -32 q 10 16 0 32", "none", c1, 5)]
        if c2:
            g.append(path(f"M{x+14} {y} q -10 -16 0 -32 q 10 16 0 32", "none", c2, 5))
        return "".join(g)
    # mitosis
    b.append(circle(100, 110, 30, "#f0fdfa", TEAL, 2))
    b.append(chrom(95, 120))
    b.append(chrom(110, 120))
    b.append(arrow(140, 110, 180, 110, TEAL, 2))
    b.append(circle(215, 110, 30, "#f0fdfa", TEAL, 2))
    b.append(chrom(208, 122))
    b.append(chrom(223, 122))
    b.append(arrow(250, 110, 290, 110, TEAL, 2))
    b.append(circle(325, 85, 22, "#f0fdfa", TEAL, 2))
    b.append(chrom(320, 96))
    b.append(circle(325, 140, 22, "#f0fdfa", TEAL, 2))
    b.append(chrom(320, 151))
    b.append(t(205, 185, "1 cell → 2 identical diploid cells", 10, TEAL, "middle", "bold"))
    b.append(t(205, 203, "for growth, repair, cloning, asexual reproduction", 9, INK, "middle"))
    # meiosis
    b.append(circle(540, 110, 34, "#f5f3ff", VIOLET, 2))
    b.append(chrom(528, 126, TEAL, ROSE)); b.append(chrom(550, 126, AMBER, BLUE))
    b.append(arrow(585, 110, 620, 110, VIOLET, 2))
    b.append(circle(660, 110, 30, "#f5f3ff", VIOLET, 2))
    b.append(chrom(648, 124, TEAL, ROSE)); b.append(chrom(670, 124, AMBER, BLUE))
    b.append(t(660, 165, "homologous pairs separate", 9, INK, "middle"))
    b.append(arrow(700, 110, 735, 110, VIOLET, 2))
    for i, (xx, yy) in enumerate([(770, 75), (820, 75), (770, 145), (820, 145)]):
        b.append(circle(xx, yy, 18, "#f5f3ff", VIOLET, 2))
        c = [TEAL, ROSE, AMBER, BLUE][i]
        b.append(path(f"M{xx} {yy+10} q -8 -14 0 -26", "none", c, 4))
    b.append(t(795, 190, "4 genetically different haploid cells", 10, VIOLET, "middle", "bold"))
    b.append(t(795, 208, "gametes: variation + halved chromosome number", 9, INK, "middle"))
    b.append(t(450, 245, "Mitosis: same. Meiosis: different. Crossing over and independent assortment create the difference.", 9.5, INK, "middle", "italic"))
    return svg(900, 260, "".join(b), PAPER)


def fig_punnett():
    b = []
    b.append(panel_title(30, 26, "MONOHYBRID CROSS: Tt × Tt", TEAL))
    # parents
    b.append(t(60, 70, "Parents:", 11, INK, "start", "bold"))
    b.append(t(125, 70, "Tt  ×  Tt", 12, TEAL, "start", "bold"))
    b.append(t(60, 90, "(T = tall, dominant; t = short, recessive)", 9.5, INK))
    # grid
    x0, y0, cell = 100, 110, 80
    for i in range(3):
        b.append(line(x0 + i * cell, y0, x0 + i * cell, y0 + 2 * cell, INK, 1.5))
        b.append(line(x0, y0 + i * cell, x0 + 2 * cell, y0 + i * cell, INK, 1.5))
    # headers
    b.append(t(x0 + cell * 0.5, y0 - 10, "T", 16, TEAL, "middle", "bold"))
    b.append(t(x0 + cell * 1.5, y0 - 10, "t", 16, TEAL, "middle", "bold"))
    b.append(t(x0 - 10, y0 + cell * 0.5 + 6, "T", 16, TEAL, "end", "bold"))
    b.append(t(x0 - 10, y0 + cell * 1.5 + 6, "t", 16, TEAL, "end", "bold"))
    geno = [["TT", "Tt"], ["Tt", "tt"]]
    for r in range(2):
        for c in range(2):
            b.append(t(x0 + cell * (c + 0.5), y0 + cell * (r + 0.5) + 7, geno[r][c], 20, INK, "middle", "bold"))
    # results
    b.append(t(330, 120, "Genotypes", 11, TEAL, "start", "bold"))
    b.append(t(330, 140, "1 TT : 2 Tt : 1 tt", 11, INK))
    b.append(t(330, 165, "Phenotypes", 11, TEAL, "start", "bold"))
    b.append(t(330, 185, "3 tall : 1 short", 11, INK))
    b.append(t(330, 210, "Probability of short = 1/4 = 25%", 10.5, ROSE, "start", "bold"))
    b.append(t(330, 235, "Probability of tall = 3/4 = 75%", 10.5, TEAL, "start", "bold"))
    b.append(t(60, 310, "Always write gametes, then fill the grid, then state genotype AND phenotype ratios.", 9.5, INK, "start", "italic"))
    b.append(t(60, 330, "A 2×2 grid answers a 4-mark question in four lines.", 9.5, INK, "start", "italic"))
    return svg(620, 345, "".join(b), PAPER)


def fig_carbon():
    b = []
    b.append(panel_title(30, 26, "THE CARBON CYCLE", GREEN))
    cx, cy = 380, 210
    nodes = {
        "CO2": (380, 70, "#dbeafe", BLUE),
        "plants": (190, 150, "#dcfce7", GREEN),
        "animals": (570, 150, "#fef3c7", AMBER),
        "decomposers": (570, 300, "#ede9fe", VIOLET),
        "fossil": (190, 300, "#f1f5f9", INK),
    }
    for k, (x, y, fill, col) in nodes.items():
        b.append(rect(x - 55, y - 25, 110, 50, fill, col, 2, 10))
        b.append(t(x, y + 5, k.upper(), 10.5, col, "middle", "bold"))
    # arrows
    b.append(arrow(240, 130, 330, 90, GREEN, 2)); b.append(t(270, 95, "photosynthesis", 8.8, GREEN, "middle"))
    b.append(arrow(430, 90, 520, 130, AMBER, 2)); b.append(t(490, 95, "respiration", 8.8, AMBER, "middle"))
    b.append(arrow(245, 165, 515, 165, INK, 2)); b.append(t(380, 158, "feeding", 8.8, INK, "middle"))
    b.append(arrow(560, 175, 560, 272, VIOLET, 2)); b.append(t(575, 220, "death + waste", 8.8, VIOLET))
    b.append(arrow(515, 300, 430, 90, VIOLET, 2, 8)); b.append(t(455, 250, "decomposition → CO₂", 8.8, VIOLET))
    b.append(arrow(190, 175, 190, 272, INK, 2)); b.append(t(205, 230, "death → fossilisation", 8.8, INK))
    b.append(arrow(190, 275, 330, 80, ROSE, 2)); b.append(t(120, 240, "combustion", 8.8, ROSE, "middle"))
    b.append(arrow(380, 95, 380, 45, BLUE, 2))
    b.append(t(380, 35, "atmosphere", 10, BLUE, "middle", "bold"))
    b.append(t(680, 70, "KEY IDEA", 11, TEAL, "start", "bold"))
    b.append(t(680, 92, "Carbon is recycled, not", 9.5, INK)); b.append(t(680, 106, "created. Each arrow is", 9.5, INK))
    b.append(t(680, 120, "a process, not a substance.", 9.5, INK))
    b.append(t(680, 145, "Combustion is the only", 9.5, INK)); b.append(t(680, 159, "arrow that adds fossil", 9.5, INK)); b.append(t(680, 173, "carbon back quickly.", 9.5, INK))
    return svg(820, 350, "".join(b), PAPER)


def fig_nitrogen():
    b = []
    b.append(panel_title(30, 26, "THE NITROGEN CYCLE", TEAL))
    # boxes
    b.append(rect(60, 60, 140, 46, "#dbeafe", BLUE, 2, 8)); b.append(t(130, 88, "N₂ in air", 11, BLUE, "middle", "bold"))
    b.append(rect(300, 60, 190, 46, "#dcfce7", GREEN, 2, 8)); b.append(t(395, 82, "nitrogen-fixing bacteria", 10, GREEN, "middle", "bold")); b.append(t(395, 97, "in root nodules → ammonia", 8.8, INK, "middle"))
    b.append(rect(300, 160, 190, 46, "#fef3c7", AMBER, 2, 8)); b.append(t(395, 182, "nitrifying bacteria", 10.5, AMBER, "middle", "bold")); b.append(t(395, 197, "ammonia → nitrite → nitrate", 8.8, INK, "middle"))
    b.append(rect(300, 260, 190, 46, "#f0fdf4", GREEN, 2, 8)); b.append(t(395, 282, "plant proteins", 10.5, GREEN, "middle", "bold")); b.append(t(395, 297, "nitrate → amino acids", 8.8, INK, "middle"))
    b.append(rect(560, 160, 170, 46, "#fef3c7", AMBER, 2, 8)); b.append(t(645, 182, "animals", 10.5, AMBER, "middle", "bold")); b.append(t(645, 197, "eat plants", 8.8, INK, "middle"))
    b.append(rect(650, 300, 170, 46, "#ede9fe", VIOLET, 2, 8)); b.append(t(645, 322, "decomposers", 10.5, VIOLET, "middle", "bold")); b.append(t(645, 337, "proteins → ammonia", 8.8, INK, "middle"))
    b.append(rect(60, 300, 170, 46, "#f1f5f9", INK, 2, 8)); b.append(t(145, 322, "denitrifying bacteria", 10, INK, "middle", "bold")); b.append(t(145, 337, "nitrate → N₂", 8.8, INK, "middle"))
    # arrows
    b.append(arrow(200, 80, 292, 80, BLUE, 2))
    b.append(arrow(395, 110, 395, 152, GREEN, 2))
    b.append(arrow(395, 210, 395, 252, AMBER, 2))
    b.append(arrow(490, 185, 552, 185, GREEN, 2))
    b.append(arrow(645, 210, 645, 292, AMBER, 2))
    b.append(arrow(558, 325, 490, 325, VIOLET, 2))
    b.append(arrow(300, 315, 230, 315, VIOLET, 2))
    b.append(path("M140 300 C 110 220, 120 120, 300 75", "none", INK, 2, "5 4"))
    b.append(t(120, 180, "denitrification", 8.8, INK, "middle", "bold"))
    b.append(t(680, 80, "NAMES TO USE", 11, TEAL, "start", "bold"))
    for i, s in enumerate(["Nitrogen-fixing bacteria", "Decomposers", "Nitrifying bacteria", "Denitrifying bacteria"]):
        b.append(t(680, 104 + i * 20, "• " + s, 9.3, INK))
    b.append(t(680, 205, "Specific species names are", 9, INK)); b.append(t(680, 219, "NOT required.", 9, ROSE, "start", "bold"))
    b.append(t(680, 245, "Plants absorb NITRATE,", 9, INK)); b.append(t(680, 259, "not N₂ gas.", 9, ROSE, "start", "bold"))
    return svg(870, 360, "".join(b), PAPER)


def fig_eutrophication():
    b = []
    b.append(panel_title(30, 26, "EUTROPHICATION: THE DEATH SPIRAL", TEAL))
    stages = [
        ("1", "Fertiliser leaches", "nitrates + phosphates enter water", AMBER),
        ("2", "Algal bloom", "surface algae multiply; block light", GREEN),
        ("3", "Plants die", "underwater plants cannot photosynthesise", "#4d7c0f"),
        ("4", "Decomposers multiply", "aerobic bacteria respire, use O₂", VIOLET),
        ("5", "Oxygen collapses", "fish and invertebrates suffocate", ROSE),
        ("6", "Dead zone", "decomposition continues; biodiversity falls", INK),
    ]
    for i, (n, head, sub, col) in enumerate(stages):
        x = 45 + i * 142
        b.append(circle(x + 60, 80, 22, col, col, 0))
        b.append(t(x + 60, 86, n, 15, "#ffffff", "middle", "bold"))
        b.append(rect(x, 110, 125, 108, "#ffffff", col, 2, 8))
        b.append(t(x + 62, 132, head, 8.0, col, "middle", "bold"))
        # wrap sub
        words = sub.split()
        lines, cur = [], ""
        for wd in words:
            if len(cur + " " + wd) > 18:
                lines.append(cur); cur = wd
            else:
                cur = (cur + " " + wd).strip()
        lines.append(cur)
        for j, ln in enumerate(lines):
            b.append(t(x + 62, 150 + j * 12, ln, 8.0, INK, "middle"))
        if i < 5:
            b.append(arrow(x + 128, 160, x + 140, 160, col, 2, 7))
    b.append(rect(45, 240, 800, 50, "#fef2f2", ROSE, 1.5, 8))
    b.append(t(60, 261, "EXAM ORDER:", 10, ROSE, "start", "bold"))
    b.append(t(140, 261, "nutrients → algae → light blocked → plants die → bacteria decompose → oxygen used → fish die.", 9.2, INK))
    b.append(t(60, 279, "Never jump straight from fertiliser to 'fish die'. The marks are in the middle steps.", 9.2, INK, "start", "italic"))
    return svg(900, 310, "".join(b), PAPER)


def fig_energy():
    b = []
    b.append(panel_title(30, 26, "ENERGY TRANSFER: WHY BIG PREDATORS ARE RARE", AMBER))
    # pyramid
    b.append(path("M330 70 L470 70 L520 150 L280 150 Z", "#dcfce7", GREEN, 2))
    b.append(path("M280 150 L520 150 L560 230 L240 230 Z", "#fef3c7", AMBER, 2))
    b.append(path("M240 230 L560 230 L600 310 L200 310 Z", "#fecaca", ROSE, 2))
    b.append(t(400, 118, "producers", 10, GREEN, "middle", "bold"))
    b.append(t(400, 198, "primary consumers", 10, AMBER, "middle", "bold"))
    b.append(t(400, 278, "secondary consumers", 10, ROSE, "middle", "bold"))
    b.append(t(400, 65, "10 000 kJ", 9, INK, "middle", "bold"))
    b.append(t(400, 145, "1 000 kJ", 9, INK, "middle", "bold"))
    b.append(t(400, 225, "100 kJ", 9, INK, "middle", "bold"))
    b.append(t(400, 325, "10 kJ", 9, INK, "middle", "bold"))
    # losses
    b.append(t(620, 80, "WHERE THE OTHER 90% GOES", 10.5, ROSE, "start", "bold"))
    losses = ["respiration (heat)", "movement", "egestion / excretion", "not eaten (bones, roots)", "incomplete digestion"]
    for i, s in enumerate(losses):
        b.append(t(620, 104 + i * 22, "• " + s, 9.5, INK))
    b.append(rect(600, 230, 280, 70, "#fff7ed", AMBER, 1.5, 8))
    b.append(t(615, 250, "Pyramid of energy NEVER inverts.", 9.2, AMBER, "start", "bold"))
    b.append(t(615, 266, "Pyramid of numbers can invert", 9.2, INK))
    b.append(t(615, 280, "(one oak tree → many insects).", 9.2, INK))
    # food chain
    b.append(t(60, 350, "grass → rabbit → fox", 11, INK, "start", "bold"))
    b.append(t(60, 370, "Arrow means 'is eaten by' — energy flows in the direction of the arrow.", 9.5, INK, "start", "italic"))
    return svg(980, 390, "".join(b), PAPER)


def fig_fermenter():
    b = []
    b.append(panel_title(30, 26, "INDUSTRIAL FERMENTER", TEAL))
    # vessel
    b.append(path("M180 70 L180 300 Q180 330 210 330 L430 330 Q460 330 460 300 L460 70 Z", "#f0fdfa", TEAL, 3))
    b.append(line(180, 70, 460, 70, TEAL, 3))
    # cooling jacket
    b.append(path("M165 90 L165 290", "none", BLUE, 7))
    b.append(path("M475 90 L475 290", "none", BLUE, 7))
    b.append(t(150, 200, "cooling jacket", 9.5, BLUE, "end", "bold"))
    # stirrer
    b.append(line(320, 40, 320, 290, INK, 3))
    b.append(line(280, 292, 360, 292, INK, 4))
    b.append(line(290, 275, 350, 275, INK, 3))
    b.append(t(320, 30, "motor / stirrer", 9.5, INK, "middle", "bold"))
    # air inlet
    b.append(path("M430 330 L430 360 L520 360", "none", GREEN, 3))
    b.append(t(525, 364, "sterile air in", 9.5, GREEN, "start", "bold"))
    # probes
    b.append(line(250, 80, 250, 170, VIOLET, 2))
    b.append(circle(250, 175, 5, VIOLET, VIOLET, 0))
    b.append(t(240, 195, "pH probe", 8.8, VIOLET, "end"))
    b.append(line(400, 80, 400, 200, AMBER, 2))
    b.append(circle(400, 205, 5, AMBER, AMBER, 0))
    b.append(t(410, 220, "temperature probe", 8.8, AMBER, "start"))
    # outlet
    b.append(path("M460 120 L520 120", "none", ROSE, 3))
    b.append(t(525, 124, "product out", 9.5, ROSE, "start", "bold"))
    # bubbles
    for i, (x, y, r) in enumerate([(300, 250, 6), (340, 220, 5), (300, 190, 4), (350, 160, 4)]):
        b.append(circle(x, y, r, "none", GREEN, 1.2))
    b.append(t(320, 315, "micro-organisms + nutrients", 8.8, TEAL, "middle", "bold"))
    # conditions
    b.append(t(560, 66, "CONDITIONS + WHY", 11, TEAL, "start", "bold"))
    rows = [("aseptic", "no competing microbes"), ("nutrients", "growth + product"), ("optimum temp", "max enzyme rate;\ncool to prevent overheating"),
            ("optimum pH", "enzymes not denatured"), ("oxygen", "aerobic respiration\n(if needed)"), ("agitation", "mixes, distributes\nO₂ + heat")]
    for i, (a, c) in enumerate(rows):
        yy = 96 + i * 38
        b.append(t(560, yy, a, 9.5, TEAL, "start", "bold"))
        for j, ln in enumerate(c.split("\n")):
            b.append(t(640, yy + j * 12, ln, 8.8, INK))
    b.append(t(560, 340, "Penicillin: Penicillium. Insulin: GM E. coli.", 9.2, INK, "start", "italic"))
    b.append(t(560, 356, "Yoghurt: Lactobacillus bulgaricus.", 9.2, INK, "start", "italic"))
    return svg(900, 400, "".join(b), PAPER)


def fig_potometer():
    b = []
    b.append(panel_title(30, 26, "POTOMETER: MEASURING TRANSPIRATION", BLUE))
    # plant shoot
    b.append(path("M220 190 L220 90", "none", GREEN, 4))
    for i, (dx, dy) in enumerate([(-60, -40), (60, -50), (-50, -90), (55, -95)]):
        b.append(path(f"M220 120 q {dx*0.5} {dy*0.4} {dx} {dy}", "none", GREEN, 3))
        b.append(ellipse(220 + dx, 120 + dy, 26, 12, "#bbf7d0", GREEN, 1.5, -25 if dx < 0 else 25))
    b.append(t(220, 60, "leafy shoot", 10, GREEN, "middle", "bold"))
    # tube
    b.append(rect(205, 190, 30, 150, "#dbeafe", BLUE, 2))
    b.append(rect(205, 205, 30, 80, "#93c5fd", BLUE, 1))
    b.append(t(240, 250, "water", 9, BLUE, "start"))
    # bubble
    b.append(ellipse(220, 285, 12, 6, "#ffffff", ROSE, 2))
    b.append(t(250, 290, "air bubble", 9, ROSE, "start", "bold"))
    # ruler
    b.append(rect(300, 200, 22, 140, "#fffbeb", AMBER, 1.5))
    for i in range(8):
        b.append(line(300, 210 + i * 16, 308, 210 + i * 16, AMBER, 1))
    b.append(t(311, 350, "ruler: distance moved per minute", 9, AMBER, "start", "bold"))
    # reservoir
    b.append(path("M205 330 L150 330 L150 290", "none", BLUE, 3))
    b.append(circle(140, 285, 14, "#dbeafe", BLUE, 2))
    b.append(t(120, 320, "reservoir (reset bubble)", 8.8, BLUE, "middle"))
    # clamp
    b.append(line(170, 190, 205, 190, INK, 3))
    b.append(t(150, 185, "clamp", 8.5, INK, "end"))
    # formula
    b.append(rect(360, 70, 480, 100, "#eff6ff", BLUE, 1.5, 8))
    b.append(t(375, 92, "RATE = distance moved (mm) ÷ time (min)", 10.5, BLUE, "start", "bold"))
    b.append(t(375, 112, "Control: same shoot, same light, same temperature, sealed joints.", 9, INK))
    b.append(t(375, 130, "Change ONE environmental factor at a time.", 9, INK))
    b.append(t(375, 150, "Sources of error: air leaks, bubble sticking, change in temperature.", 9, ROSE))
    # factors
    b.append(t(360, 200, "WHAT SPEEDS IT UP", 10.5, TEAL, "start", "bold"))
    for i, s in enumerate(["higher temperature", "more light", "more wind", "lower humidity"]):
        b.append(t(370, 224 + i * 20, "↑ " + s, 9.3, INK))
    b.append(t(360, 320, "All increase the water potential gradient between leaf and air.", 9.2, INK, "start", "italic"))
    return svg(860, 370, "".join(b), PAPER)


def fig_quadrat():
    b = []
    b.append(panel_title(30, 26, "QUADRAT SAMPLING", GREEN))
    # field grid
    b.append(rect(60, 60, 300, 240, "#f0fdf4", GREEN, 2))
    for i in range(1, 6):
        b.append(line(60 + i * 50, 60, 60 + i * 50, 300, "#bbf7d0", 1))
        b.append(line(60, 60 + i * 40, 360, 60 + i * 40, "#bbf7d0", 1))
    # random points
    import random
    random.seed(7)
    pts = []
    for i in range(5):
        x = random.choice([85, 135, 185, 235, 285, 335])
        y = random.choice([85, 125, 165, 205, 245, 285])
        pts.append((x, y))
        b.append(rect(x - 25, y - 20, 50, 40, "#fef08a", AMBER, 2))
        b.append(t(x, y + 4, "Q" + str(i + 1), 8, AMBER, "middle", "bold"))
    b.append(t(210, 320, "random coordinates, not 'nice' spots", 9.5, AMBER, "middle", "bold"))
    # formula
    b.append(t(400, 70, "ESTIMATE POPULATION SIZE", 11, TEAL, "start", "bold"))
    b.append(rect(400, 85, 470, 56, "#eff6ff", BLUE, 1.5, 8))
    b.append(t(415, 108, "total = (total area ÷ quadrat area) × mean count per quadrat", 9.8, BLUE, "start", "bold"))
    b.append(t(415, 128, "mean = sum of counts ÷ number of quadrats", 9.3, INK))
    b.append(t(400, 170, "METHOD (6 marks)", 10.5, TEAL, "start", "bold"))
    steps = ["1. two areas, same size", "2. random coordinates (calculator/grid)", "3. place 0.5 m × 0.5 m quadrat",
             "4. count species / estimate % cover", "5. repeat ≥ 10 quadrats per area", "6. compare means; calculate population"]
    for i, s in enumerate(steps):
        b.append(t(410, 194 + i * 20, s, 9.3, INK))
    b.append(t(400, 330, "Reliability: more quadrats, random placement, same observer, same quadrat size.", 9, ROSE, "start", "bold"))
    return svg(890, 345, "".join(b), PAPER)


def fig_skin():
    b = []
    b.append(panel_title(30, 26, "SKIN: THERMOSTAT", ROSE))
    # skin layers
    b.append(rect(60, 60, 420, 40, "#fde8d7", "#c2410c", 2))
    b.append(t(270, 85, "epidermis", 10, "#9a3412", "middle", "bold"))
    b.append(rect(60, 100, 420, 170, "#fef3c7", AMBER, 2))
    b.append(t(270, 190, "dermis", 10, AMBER, "middle", "bold"))
    b.append(rect(60, 270, 420, 40, "#fecaca", ROSE, 2))
    b.append(t(270, 295, "subcutaneous fat (insulation)", 9.5, ROSE, "middle", "bold"))
    # sweat gland
    b.append(path("M150 120 q -25 30 0 55 q 25 25 0 55", "none", BLUE, 3))
    b.append(path("M150 230 L150 270", "none", BLUE, 3))
    b.append(t(120, 135, "sweat gland", 8.8, BLUE, "end", "bold"))
    # hair
    b.append(path("M250 270 L250 120 L240 80", "none", INK, 3))
    b.append(t(260, 80, "hair", 8.8, INK, "start"))
    b.append(ellipse(258, 130, 8, 14, "#fca5a5", ROSE, 1.5))
    b.append(t(275, 135, "erector muscle", 8.5, ROSE, "start"))
    # blood vessels
    b.append(path("M330 110 q 20 30 0 55 q -20 30 0 55", "none", ROSE, 5))
    b.append(path("M380 110 q -15 30 0 55 q 15 30 0 55", "none", BLUE, 3))
    b.append(t(340, 240, "arteriole + capillary", 8.5, ROSE, "start"))
    # labels right
    b.append(t(520, 70, "TOO HOT", 11, ROSE, "start", "bold"))
    for i, s in enumerate(["sweat glands secrete sweat", "sweat evaporates → latent heat loss",
                           "vasodilation: arterioles widen", "more warm blood near skin → radiates heat",
                           "erector muscles relax → hairs lie flat"]):
        b.append(t(530, 94 + i * 18, "• " + s, 8.8, INK))
    b.append(t(520, 205, "TOO COLD", 11, BLUE, "start", "bold"))
    for i, s in enumerate(["sweat production stops", "vasoconstriction: arterioles narrow",
                           "less blood near skin → less heat loss", "shivering: muscles respire → heat",
                           "erector muscles contract → hairs trap air"]):
        b.append(t(530, 229 + i * 18, "• " + s, 8.8, INK))
    b.append(t(270, 335, "Negative feedback: a change is detected, a response reverses it, the body returns to the set point.", 9.2, INK, "middle", "italic"))
    return svg(860, 350, "".join(b), PAPER)


def fig_germination():
    b = []
    b.append(panel_title(30, 26, "GERMINATION: FOUR CONDITIONS", GREEN))
    conditions = [("A", "water + oxygen + warmth", "✓ germinates", GREEN),
                  ("B", "no water", "✗ no germination", ROSE),
                  ("C", "no oxygen (boiled water + oil)", "✗ no germination", ROSE),
                  ("D", "cold (fridge)", "✗ slow / none", AMBER)]
    for i, (lab, cond, res, col) in enumerate(conditions):
        x = 50 + i * 210
        b.append(t(x + 80, 65, lab, 14, col, "middle", "bold"))
        b.append(rect(x, 80, 165, 120, "#f8fafc", INK, 1.5, 8))
        # dish
        b.append(ellipse(x + 82, 155, 58, 14, "#dbeafe", BLUE, 2))
        b.append(rect(x + 24, 120, 116, 35, "#dbeafe", BLUE, 2))
        b.append(ellipse(x + 82, 120, 58, 14, "#eff6ff", BLUE, 2))
        # seeds
        for j in range(3):
            b.append(ellipse(x + 55 + j * 28, 150, 8, 6, "#a16207", "#78350f", 1))
        if lab == "A":
            for j in range(3):
                b.append(line(x + 55 + j * 28, 150, x + 55 + j * 28, 128, GREEN, 2))
                b.append(ellipse(x + 50 + j * 28, 126, 5, 3, GREEN, GREEN, 0))
        if lab == "C":
            b.append(rect(x + 24, 138, 116, 17, "#fde68a", AMBER, 1))
        b.append(t(x + 82, 220, cond, 8.8, INK, "middle", "bold"))
        b.append(t(x + 82, 238, res, 9, col, "middle", "bold"))
    b.append(t(450, 285, "Independent variable: one condition changed. Controls: same seed species, number, volume, time.", 9.2, INK, "middle"))
    return svg(900, 310, "".join(b), PAPER)


def fig_yeast():
    b = []
    b.append(panel_title(30, 26, "YEAST: ANAEROBIC RESPIRATION", AMBER))
    # boiling tubes
    for i, (lab, temp, res) in enumerate([("A", "20 °C", "steady bubbles"), ("B", "40 °C", "fastest bubbles"), ("C", "80 °C", "no bubbles")]):
        x = 90 + i * 190
        b.append(path(f"M{x} 80 L{x} 240 Q{x} 265 {x+25} 265 L{x+55} 265 Q{x+80} 265 {x+80} 240 L{x+80} 80", "#fffbeb", AMBER, 2))
        b.append(rect(x + 4, 170, 72, 88, "#fde68a", AMBER, 1))
        b.append(t(x + 40, 215, "yeast + glucose", 8, "#92400e", "middle", "bold"))
        # balloon
        b.append(ellipse(x + 40, 55, 28, 24, "#fecaca", ROSE, 2))
        b.append(t(x + 40, 58, "CO₂", 9, ROSE, "middle", "bold"))
        b.append(t(x + 40, 290, lab + ": " + temp, 9.5, INK, "middle", "bold"))
        b.append(t(x + 40, 307, res, 8.8, AMBER, "middle", "bold"))
    # limewater
    b.append(rect(680, 180, 100, 85, "#eff6ff", BLUE, 2, 8))
    b.append(rect(684, 215, 92, 46, "#dbeafe", BLUE, 1))
    b.append(t(730, 280, "limewater", 8.5, BLUE, "middle", "bold"))
    b.append(t(730, 296, "cloudy = CO₂", 8.5, ROSE, "middle", "bold"))
    b.append(t(60, 345, "Optimum ≈ 40 °C. Above optimum enzymes denature. Anaerobic: glucose → ethanol + CO₂ + small ATP.", 9, INK, "start"))
    return svg(850, 360, "".join(b), PAPER)


def fig_photosynthesis():
    b = []
    b.append(panel_title(30, 26, "PONDWEED: OXYGEN EVOLUTION", GREEN))
    # beaker
    b.append(path("M60 90 L60 280 Q60 300 80 300 L250 300 Q270 300 270 280 L270 90", "#eff6ff", BLUE, 2.5))
    b.append(rect(62, 130, 206, 168, "#dbeafe", BLUE, 1))
    b.append(t(165, 220, "water + NaHCO₃", 9.5, BLUE, "middle", "bold"))
    # pondweed
    b.append(path("M150 290 C 130 250, 180 230, 150 190 C 130 160, 170 150, 160 130", "none", GREEN, 4))
    for i, (x, y) in enumerate([(135, 240), (165, 215), (140, 180), (170, 160)]):
        b.append(ellipse(x, y, 12, 5, "#bbf7d0", GREEN, 1, -30))
    # funnel
    b.append(path("M120 140 L210 140 L180 90 L150 90 Z", "none", "#94a3b8", 2))
    # test tube
    b.append(rect(158, 40, 24, 60, "#eff6ff", BLUE, 2, 6))
    b.append(t(192, 50, "gas collects", 8.5, BLUE, "start", "bold"))
    b.append(t(192, 64, "glowing splint relights", 8.2, INK, "start"))
    # bubbles
    for i in range(6):
        b.append(circle(160 + (i % 2) * 6, 250 - i * 22, 3, "none", GREEN, 1))
    # lamp
    b.append(circle(400, 180, 26, "#fef08a", AMBER, 2))
    b.append(t(400, 185, "lamp", 9, AMBER, "middle", "bold"))
    b.append(arrow(370, 180, 300, 180, AMBER, 2))
    # distance ruler
    b.append(line(300, 220, 400, 220, INK, 1.5))
    b.append(t(350, 236, "distance", 8.5, INK, "middle"))
    # graph
    b.append(axes(500, 100, 330, 170, "light intensity", "rate (bubbles/min)", 60, 10, 4, 5))
    b.append(path("M500 270 C 550 250, 590 180, 650 140 C 700 110, 760 100, 830 98", "none", GREEN, 3))
    b.append(t(700, 90, "plateau: another factor limits", 8.5, ROSE, "middle", "bold"))
    b.append(t(60, 335, "Control: same pondweed, same temperature, same NaHCO₃ concentration, same time.", 9.2, INK, "start"))
    return svg(880, 350, "".join(b), PAPER)


def fig_blood_vessels():
    b = []
    b.append(panel_title(30, 26, "ARTERY", ROSE))
    b.append(panel_title(330, 26, "VEIN", BLUE))
    b.append(panel_title(630, 26, "CAPILLARY", GREEN))
    # artery
    b.append(circle(150, 160, 70, "#fef2f2", ROSE, 3))
    b.append(circle(150, 160, 48, "#fecaca", ROSE, 2))
    b.append(circle(150, 160, 30, PAPER, ROSE, 2))
    b.append(t(150, 164, "narrow lumen", 8.5, ROSE, "middle", "bold"))
    b.append(t(150, 255, "thick muscular + elastic wall", 9, INK, "middle", "bold"))
    b.append(t(150, 272, "high pressure, no valves", 8.5, INK, "middle"))
    # vein
    b.append(circle(450, 160, 70, "#eff6ff", BLUE, 3))
    b.append(circle(450, 160, 58, "#dbeafe", BLUE, 2))
    b.append(circle(450, 160, 40, PAPER, BLUE, 2))
    b.append(path("M430 160 L445 145 L445 175 Z", "#93c5fd", BLUE, 1.5))
    b.append(t(450, 255, "thin wall, wide lumen", 9, INK, "middle", "bold"))
    b.append(t(450, 272, "low pressure, valves stop backflow", 8.5, INK, "middle"))
    # capillary
    b.append(circle(750, 160, 40, "#f0fdf4", GREEN, 3))
    b.append(circle(750, 160, 32, PAPER, GREEN, 2))
    b.append(t(750, 164, "one cell thick", 8, GREEN, "middle", "bold"))
    b.append(t(750, 255, "exchange surface", 9, INK, "middle", "bold"))
    b.append(t(750, 272, "slow flow, porous wall", 8.5, INK, "middle"))
    b.append(t(450, 330, "Artery: away, thick, elastic. Vein: back, thin, valved. Capillary: exchange, one cell thick.", 9.2, INK, "middle", "italic"))
    return svg(900, 345, "".join(b), PAPER)


if __name__ == "__main__":
    write("fig_eye.svg", fig_eye())
    write("fig_flower.svg", fig_flower())
    write("fig_menstrual.svg", fig_menstrual())
    write("fig_dna.svg", fig_dna())
    write("fig_mitosis_meiosis.svg", fig_mitosis_meiosis())
    write("fig_punnett.svg", fig_punnett())
    write("fig_carbon.svg", fig_carbon())
    write("fig_nitrogen.svg", fig_nitrogen())
    write("fig_eutrophication.svg", fig_eutrophication())
    write("fig_energy.svg", fig_energy())
    write("fig_fermenter.svg", fig_fermenter())
    write("fig_potometer.svg", fig_potometer())
    write("fig_quadrat.svg", fig_quadrat())
    write("fig_skin.svg", fig_skin())
    write("fig_germination.svg", fig_germination())
    write("fig_yeast.svg", fig_yeast())
    write("fig_photosynthesis.svg", fig_photosynthesis())
    write("fig_blood_vessels.svg", fig_blood_vessels())
