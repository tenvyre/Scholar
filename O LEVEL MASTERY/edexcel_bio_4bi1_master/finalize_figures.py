import os
import json
import shutil
import cairosvg
from PIL import Image

BASE = os.path.dirname(os.path.abspath(__file__))
CAND = os.path.join(BASE, "assets", "candidates", "openstax")
OUT = os.path.join(BASE, "assets", "figures")
os.makedirs(OUT, exist_ok=True)

# name -> candidate filename
MAP = {
    "fig_enzyme.png": "enzyme_induced.jpg",
    "fig_enzyme_energy.png": "enzyme_energy.jpg",
    "fig_diffusion.png": "diffusion.jpg",
    "fig_osmosis.png": "osmosis.jpg",
    "fig_active_transport.png": "active_transport.jpg",
    "fig_leaf.png": "leaf.jpg",
    "fig_photosynthesis.png": "photosynthesis.jpg",
    "fig_root_hair.png": "root_hair.jpg",
    "fig_transpiration.png": "transpiration.png",
    "fig_phloem.png": "phloem.jpg",
    "fig_flower.png": "flower.jpg",
    "fig_digestive.png": "digestive.jpg",
    "fig_villus.png": "villus.png",
    "fig_peristalsis.png": "peristalsis.jpg",
    "fig_heart.png": "heart.jpg",
    "fig_circulation.png": "heart2.png",
    "fig_vessels.png": "vessels.jpg",
    "fig_blood.png": "blood.jpg",
    "fig_alveoli.png": "alveoli.jpg",
    "fig_gas_exchange.png": "alveoli2.jpg",
    "fig_breathing.png": "breathing.jpg",
    "fig_nephron.png": "nephron.jpg",
    "fig_urinary.png": "urinary_system.jpg",
    "fig_skin.png": "skin.jpg",
    "fig_eye.png": "eye.jpg",
    "fig_synapse.png": "synapse.jpg",
    "fig_insulin.png": "insulin.jpg",
    "fig_dna.png": "dna.jpg",
    "fig_meiosis.png": "meiosis2.jpg",
    "fig_punnett.png": "punnett.png",
    "fig_menstrual.png": "menstrual.png",
    "fig_placenta.png": "placenta.jpg",
    "fig_immune.png": "immune.jpg",
    "fig_platelets.png": "platelets.jpg",
    "fig_carbon.png": "carbon.jpg",
    "fig_nitrogen.png": "nitrogen.png",
    "fig_pyramid.png": "pyramid.png",
    "fig_foodchain.png": "foodchain.jpg",
    "fig_quadrat.png": "quadrat.jpg",
    "fig_seed.png": "seed_structure.png",
    "fig_germination.png": "germination_diagram.png",
    "fig_eutrophication.png": "eutrophication.png",
    "fig_phototropism.png": "phototropism.png",
    "fig_bacteria.png": "prokaryote.jpg",
    "fig_cloning.png": "cloning_dolly.png",
    "fig_ivf.png": "ivf.jpg",
    "fig_skin_layers.png": "skin_layers.jpg",
    "fig_algal_bloom.png": "algal_bloom.jpg",
}

for out, src in MAP.items():
    s = os.path.join(CAND, src)
    if not os.path.exists(s):
        print("MISSING", src)
        continue
    d = os.path.join(OUT, out)
    if src.lower().endswith(".png") or src.lower().endswith(".jpg"):
        im = Image.open(s).convert("RGBA")
        bg = Image.new("RGB", im.size, "white")
        bg.paste(im, mask=im.split()[-1])
        bg.save(d)
    else:
        shutil.copyfile(s, d)
    print("ok", out)

# composite animal + plant cells
a = Image.open(os.path.join(CAND, "cell_plant_animal.png")).convert("RGBA")
b = Image.open(os.path.join(CAND, "plant_cell.png")).convert("RGBA")
def white(im):
    bg = Image.new("RGB", im.size, "white")
    bg.paste(im, mask=im.split()[-1])
    return bg
a, b = white(a), white(b)
h = max(a.height, b.height)
canvas = Image.new("RGB", (a.width + b.width + 60, h), "white")
canvas.paste(a, (0, (h - a.height) // 2))
canvas.paste(b, (a.width + 60, (h - b.height) // 2))
canvas.save(os.path.join(OUT, "fig_cells.png"))

# high-resolution reflex arc from SVG
cairosvg.svg2png(url=os.path.join(CAND, "Reflex_Arc.svg"),
                 write_to=os.path.join(OUT, "fig_reflex.png"),
                 output_width=2000, background_color="white")

# potometer / fermenter
cairosvg.svg2png(url=os.path.join(CAND, "Potetometer.svg"),
                 write_to=os.path.join(OUT, "fig_potometer.png"),
                 output_width=1400, background_color="white")
cairosvg.svg2png(url=os.path.join(CAND, "Bioreactor_principle.svg"),
                 write_to=os.path.join(OUT, "fig_fermenter.png"),
                 output_width=1400, background_color="white")

print("done")
