"""Build the offline overview from Natural Earth public domain data with Python 3."""
import json
import sys
from pathlib import Path
from urllib.request import urlretrieve

cache = Path(sys.argv[1])
cache.mkdir(parents=True, exist_ok=True)
source = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/"


def features(name):
    path = cache / (name + ".json")
    if not path.exists():
        urlretrieve(source + "ne_" + name + ".geojson", path)
    return json.loads(path.read_text())["features"]


def line(points):
    coords = [(round(x, 3), round(y, 3)) for x, y in points]
    xs, ys = zip(*coords)
    return [min(xs), min(ys), max(xs), max(ys), coords]


land, borders, cities = [], [], []
for item in features("50m_admin_0_countries"):
    geom = item["geometry"]
    parts = geom["coordinates"]
    for polygon in ([parts] if geom["type"] == "Polygon" else parts):
        land.append([line(ring) for ring in polygon])
for item in features("50m_admin_1_states_provinces_lines"):
    geom = item["geometry"]
    parts = geom["coordinates"]
    for segment in ([parts] if geom["type"] == "LineString" else parts):
        borders.append(line(segment))
for item in features("10m_populated_places_simple"):
    props = item["properties"]
    x, y = item["geometry"]["coordinates"]
    cities.append([round(x, 4), round(y, 4), props["name"], props["adm1name"], props["iso_a2"], props["scalerank"]])
cities.sort(key=lambda item: item[-1])
out = Path(__file__).resolve().parents[1] / "offline" / "overview.json"
out.write_text(json.dumps(dict(land=land, borders=borders, cities=cities), separators=(",", ":"), ensure_ascii=False))
