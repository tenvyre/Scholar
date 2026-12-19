import os
import urllib.request
import concurrent.futures

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets", "candidates", "openstax")
os.makedirs(OUT, exist_ok=True)

BIO = "https://raw.githubusercontent.com/openstax/osbooks-biology-bundle/main/media/"
AP = "https://raw.githubusercontent.com/openstax/osbooks-anatomy-physiology/main/media/"

FILES = {
    # cells / molecules / transport
    "cell_plant_animal": BIO + "Figure_03_03_01a_corrected.png",
    "prokaryote": BIO + "Figure_03_02_01-79f1.jpg",
    "virus": BIO + "Figure_17_01_02-ac64.jpg",
    "diffusion": BIO + "Figure_03_05_01-3bc3.jpg",
    "osmosis": BIO + "Figure_03_05_02-4246.jpg",
    "active_transport": BIO + "Figure_03_06_02.jpg",
    "enzyme_induced": BIO + "Figure_04_01_07.jpg",
    "enzyme_energy": BIO + "Figure_04_01_06.jpg",
    # plants
    "leaf": BIO + "CNX_AP_Bio_Figure_08_02_13.jpg",
    "leaf2": BIO + "Figure_30_04_06.jpg",
    "photosynthesis": BIO + "Figure_05_01_04-97d8.jpg",
    "root_hair": BIO + "Figure_31_01_01.jpg",
    "transpiration": BIO + "Figure_30_05_04.png",
    "phloem": BIO + "Figure_30_05_07.jpg",
    "flower": BIO + "Figure_14_04_02.jpg",
    # human physiology
    "digestive": BIO + "Figure_16_02_01.jpg",
    "villus": BIO + "Figure_34_01_11f.png",
    "peristalsis": AP + "2404_PeristalsisN.jpg",
    "heart": AP + "2008_Internal_Anatomy_of_the_HeartN.jpg",
    "heart2": BIO + "Figure_16_03_02-4437.png",
    "vessels": BIO + "CNX_AP_Bio_40_03_09.jpg",
    "blood": BIO + "Figure_40_02_01.jpg",
    "alveoli": BIO + "Figure_39_01_09.jpg",
    "alveoli2": AP + "2319_Fig_23.19-56b5.jpg",
    "breathing": BIO + "Figure_39_03_03.jpg",
    "nephron": BIO + "Figure_41_03_04.jpg",
    "nephron2": AP + "2618_Nephron_Secretion_Reabsorption.jpg",
    "urinary": AP + "2604_Nerves_Innervating_the_Urinary_SystemN.jpg",
    "skin": AP + "515_Thermoregulation.jpg",
    "eye": AP + "1413_Structure_of_the_Eye.jpg",
    "eye2": BIO + "Figure_36_05_02.png",
    "reflex": AP + "1400_CO_Photo.jpg",
    "reflex2": AP + "1505_Comparison_of_Somatic_and_Visceral_Reflexes.jpg",
    "synapse": BIO + "Figure_35_02_07.jpg",
    "insulin": AP + "1822_The_Homostatic_Regulation_of_Blood_Glucose_Levels.jpg",
    # genetics / reproduction
    "dna": BIO + "Figure_09_01_03ab.jpg",
    "meiosis": BIO + "Figure_11_01_05.jpg",
    "meiosis2": BIO + "Figure_11_01_06.jpg",
    "punnett": BIO + "Figure_08_02_05.png",
    "menstrual": BIO + "Figure_18_03_07.png",
    "menstrual2": AP + "Figure_28_02_07.jpg",
    "placenta": AP + "2910_The_Placenta-02.jpg",
    "immune": BIO + "Figure_17_03_07.jpg",
    "clotting": AP + "1909_Blood_Clotting.jpg",
    # ecology
    "carbon": BIO + "Figure_B46_03_04_carbon.jpg",
    "nitrogen": BIO + "Figure_46_03_06.png",
    "pyramid": BIO + "Figure_46_02_02.png",
    "foodchain": BIO + "Figure_46_01_03.jpg",
    "quadrat": BIO + "Figure_45_01_02.jpg",
}


def get(item):
    name, url = item
    ext = os.path.splitext(url.split("?")[0])[1].lower() or ".jpg"
    dest = os.path.join(OUT, name + ext)
    if os.path.exists(dest) and os.path.getsize(dest) > 5000:
        return name, "cached", os.path.getsize(dest)
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "4BI1StudyGuide/1.0"})
        data = urllib.request.urlopen(req, timeout=60).read()
        open(dest, "wb").write(data)
        return name, "ok", len(data)
    except Exception as e:
        return name, f"ERR {e}", 0


with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
    for name, status, size in ex.map(get, FILES.items()):
        print(f"{name:16s} {status:10s} {size}")
