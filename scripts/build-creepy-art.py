"""Creepy Tech artwork: web-sized transparent copies + compact mapping files.

Run by hand when the artwork package changes (the PNG masters are 250 MB, so they stay out of git):
  python scripts/build-creepy-art.py <folder with library.json and assets/>
Needs Pillow. Writes public/creepy-tech/*.webp and src/data/creepyArt*.json.
Public files are cached for a year: raise ART_VERSION in src/lib/creepyArt.ts after a re-run.
"""
import json, os, re, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

src = sys.argv[1]
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
out = os.path.join(root, "public", "creepy-tech")
os.makedirs(out, exist_ok=True)
lib = json.load(open(os.path.join(src, "library.json"), encoding="utf-8"))

# Shown at most 104px wide, so 300px stays sharp on 3x phones. A sheet holds 3 x 3 tiles.
SIZES = {"dark": 960, "light": 960, "power": 320, "glass": 680, "desk": 680, "clip": 138}


def convert(key):
    im = Image.open(os.path.join(src, "assets", key + ".png")).convert("RGBA")
    if im.getextrema()[3][0] == 255:
        raise SystemExit(key + ".png has no transparency")
    side = SIZES.get(key, 300)
    im.thumbnail((side, side), Image.LANCZOS)
    im.save(os.path.join(out, key + ".webp"), "WEBP", quality=84, alpha_quality=90, method=6)


keys = lib["available"] + list(SIZES)
with ThreadPoolExecutor(6) as pool:
    list(pool.map(convert, keys))

fallback = dict(lib["fallback"])
universal = fallback.pop("Universal")
sprites = {e["key"]: e["sprite"] for e in lib["inventory"] if e.get("sprite") is not None}
known = set(lib["available"]) | set(sprites)
used = list(lib["art"].values()) + list(fallback.values()) + [universal] + list(lib["subjects"].values())
assert not set(used) - known, set(used) - known
assert all(re.fullmatch(r"[AF]\d{2,3}", k) for k in known)


def write(name, data):
    with open(os.path.join(root, "src", "data", name), "w", encoding="utf-8", newline="\n") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write("\n")


write("creepyArt.json", {"posts": lib["art"], "subjects": lib["subjects"], "categories": fallback,
                         "universal": universal, "sprites": sprites, "files": lib["available"]})
write("creepyArtInventory.json", [{k: e[k] for k in ("key", "title", "category", "brief")} for e in lib["inventory"]])
print(len(keys), "pictures,", sum(os.path.getsize(os.path.join(out, k + ".webp")) for k in keys) // 1024, "KB")
