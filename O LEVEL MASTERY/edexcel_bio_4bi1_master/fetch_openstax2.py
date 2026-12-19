import os
import urllib.request
import concurrent.futures

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets", "candidates", "openstax")
os.makedirs(OUT, exist_ok=True)
BIO = "https://raw.githubusercontent.com/openstax/osbooks-biology-bundle/main/media/"
AP = "https://raw.githubusercontent.com/openstax/osbooks-anatomy-physiology/main/media/"
WM = "https://upload.wikimedia.org/wikipedia/commons/"

FILES = {
    "plant_cell": BIO + "Figure_03_03_01b_new.png",
    "urinary_system": BIO + "Figure_41_03_01.jpg",
    "cloning_dolly": BIO + "Figure_10_01_06.png",
    "seed_structure": BIO + "Figure_32_02_09.png",
    "germination_photo": BIO + "Figure_32_02_10.jpg",
    "virus_structures": BIO + "Figure_21_01_04ab.jpg",
    "virus_shapes": BIO + "Figure_17_01_04.png",
    "algal_bloom": BIO + "Figure_44_04_04.jpg",
    "ivf": AP + "2902_IVF-02.jpg",
    "skin_layers": AP + "501_Structure_of_the_skin.jpg",
    "platelets": BIO + "Figure_40_02_04ab.jpg",
    "phototropism": WM + "thumb/1/14/Phototropism_Diagram.svg/1280px-Phototropism_Diagram.svg.png",
    "germination_diagram": WM + "thumb/2/20/Germination-en.svg/1280px-Germination-en.svg.png",
    "eutrophication": WM + "thumb/8/8e/Eutrophication_diagram.svg/1280px-Eutrophication_diagram.svg.png",
    "eutrophication2": WM + "thumb/7/77/Ap_env_sci_-_eutrophication_diagram.svg/1280px-Ap_env_sci_-_eutrophication_diagram.svg.png",
    "antibiotic_resistance": WM + "thumb/7/72/Antibiotic_resistance-HE.svg/1280px-Antibiotic_resistance-HE.svg.png",
    "reflex_full": WM + "thumb/2/25/Reflex_arc.svg/1280px-Reflex_arc.svg.png",
}


def get(item):
    name, url = item
    ext = os.path.splitext(url.split("?")[0])[1].lower()
    if ext not in (".jpg", ".jpeg", ".png", ".svg"):
        ext = ".png"
    dest = os.path.join(OUT, name + ext)
    if os.path.exists(dest) and os.path.getsize(dest) > 3000:
        return name, "cached", os.path.getsize(dest)
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "4BI1StudyGuide/1.0"})
        data = urllib.request.urlopen(req, timeout=60).read()
        open(dest, "wb").write(data)
        return name, "ok", len(data)
    except Exception as e:
        return name, f"ERR {e}", 0


with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
    for name, status, size in ex.map(get, FILES.items()):
        print(f"{name:24s} {status:12s} {size}")
