import urllib.parse, urllib.request, json, os, re, html, sys

TOPICS = {
 "cells": "plant cell animal cell comparison diagram",
 "enzyme": "enzyme lock and key diagram",
 "transport": "osmosis diffusion active transport cell membrane diagram",
 "leaf": "leaf cross section diagram",
 "villus": "villus small intestine diagram",
 "heart": "human heart anatomy diagram",
 "alveolus": "alveolus gas exchange diagram",
 "nephron": "nephron diagram kidney",
 "reflex": "reflex arc diagram",
 "eye": "human eye anatomy diagram",
 "flower": "insect pollinated flower diagram",
 "menstrual": "menstrual cycle hormones diagram",
 "dna": "DNA double helix structure diagram",
 "meiosis": "mitosis meiosis diagram",
 "punnett": "monohybrid cross punnett square",
 "carbon": "carbon cycle diagram",
 "nitrogen": "nitrogen cycle diagram",
 "eutrophication": "eutrophication diagram",
 "energy": "ecological pyramid energy diagram",
 "fermenter": "bioreactor fermenter diagram",
 "potometer": "potometer diagram",
 "quadrat": "quadrat sampling diagram",
 "skin": "skin thermoregulation diagram",
 "germination": "seed germination diagram",
 "photosynthesis": "photosynthesis diagram plant",
 "vessels": "artery vein capillary diagram",
 "foodchain": "food chain diagram",
 "placenta": "placenta diagram fetus",
 "urinary": "urinary system kidney diagram",
}

BASE = os.path.dirname(__file__)
CAND = os.path.join(BASE, "assets", "candidates")
os.makedirs(CAND, exist_ok=True)
meta_path = os.path.join(CAND, "meta.json")
meta = {}
if os.path.exists(meta_path):
    meta = json.load(open(meta_path))

only = sys.argv[1:] or list(TOPICS)
for key in only:
    q = TOPICS[key]
    url = ("https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search"
           f"&gsrsearch={urllib.parse.quote('filetype:bitmap ' + q)}&gsrnamespace=6&gsrlimit=8"
           "&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=800")
    req = urllib.request.Request(url, headers={"User-Agent": "4BI1StudyGuide/1.0 (educational)"})
    try:
        d = json.load(urllib.request.urlopen(req, timeout=30))
    except Exception as e:
        print("ERR", key, e); continue
    items = []
    for p in d.get('query', {}).get('pages', {}).values():
        ii = p['imageinfo'][0]; md = ii.get('extmetadata', {})
        lic = md.get('LicenseShortName', {}).get('value', '?')
        artist = re.sub('<[^>]+>', '', md.get('Artist', {}).get('value', 'Unknown')).strip()
        artist = html.unescape(artist)[:90]
        items.append({"title": p['title'], "url": ii.get('thumburl') or ii['url'],
                      "license": lic, "artist": artist, "page": ii.get('descriptionurl', ''),
                      "w": ii.get('width'), "h": ii.get('height')})
    folder = os.path.join(CAND, key)
    os.makedirs(folder, exist_ok=True)
    for i, it in enumerate(items):
        ext = os.path.splitext(it['url'].split('?')[0])[1].lower()
        if ext not in ('.png', '.jpg', '.jpeg', '.gif'): ext = '.png'
        path = os.path.join(folder, f"{i}{ext}")
        if not os.path.exists(path) or os.path.getsize(path) < 1000:
            try:
                rq = urllib.request.Request(it['url'], headers={"User-Agent": "4BI1StudyGuide/1.0"})
                open(path, 'wb').write(urllib.request.urlopen(rq, timeout=40).read())
            except Exception as e:
                print("DL ERR", key, i, e)
        if os.path.exists(path):
            it['file'] = path
    meta[key] = items
    json.dump(meta, open(meta_path, "w"), indent=1)
    print(key, len(items), flush=True)
