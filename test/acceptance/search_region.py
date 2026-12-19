"""Write a synthetic region file for the place search check: python3 search_region.py OUT.json

Every name, place and number is made up. The square is open sea, so no real place or person is near it.
Import the file in Maps -> Map settings -> Import file. See plans/search.md."""
import json
import math
import random
import sys

name = "Synthetic search test"
lat0, lon0, km = -20.5, -150.5, 6
south, north = lat0 - km / 2 / 111.11, lat0 + km / 2 / 111.11
scale = 111320 * math.cos(math.radians((north + south) / 2))
west, east = lon0 - km * 500 / scale, lon0 + km * 500 / scale
size = [(east - west) * scale, (north - south) * 111110]
cx, cy = size[0] / 2, size[1] / 2
rng = random.Random(7)

# Streets every 300 m, so that Directions has a walking graph.
edges, step, nodes = [], 300, {}
def node(i, j):
    return nodes.setdefault((i, j), len(nodes))
cols, rows = int(size[0] // step), int(size[1] // step)
for i in range(cols + 1):
    for j in range(rows + 1):
        here = [round(i * step, 1), round(j * step, 1)]
        if i < cols:
            edges.append([node(i, j), node(i + 1, j), 3, f"Synthetic Street {j + 1}", [here, [round((i + 1) * step, 1), here[1]]]])
        if j < rows:
            edges.append([node(i, j), node(i, j + 1), 3, f"Test Avenue {i + 1}", [here, [here[0], round((j + 1) * step, 1)]]])

places, hours = [], []
def place(title, kind, dx, dy, **details):
    details.setdefault("a", f"{rng.randint(1, 999)} Synthetic Street")
    details.setdefault("l", "Testville")
    places.append([title, kind, round(cx + dx, 1), round(cy + dy, 1), details])

cafe = "eat and drink cafe coffee shop"
# Brand branches at several distances. Their hours come from OpenStreetMap-like rows below (the join).
for dx, dy in [(250, 0), (-700, 300), (0, -1300), (1900, 900), (-2400, -2100)]:
    place("Starbucks", "coffee shop", dx, dy, b="Starbucks", w="Q0", c=cafe, p="+1 555 0100", u="https://example.com/coffee")
    hours.append(["Starbucks", round(cx + dx + 15, 1), round(cy + dy, 1), "Mo-Su 05:30-21:00", "Starbucks"])
place("Starbucks Coffee Company", "coffee shop", 2600, -200, c=cafe)
# Coffee shops whose hours cross midnight, run 24/7 or close on holidays.
place("Night Owl Cafe", "cafe", 120, 80, c=cafe, h="24/7")
place("Midnight Espresso", "coffee shop", -150, -90, c=cafe, h="Mo-Su 18:00-02:00")
place("Morning Cup", "coffee shop", 300, -260, c=cafe, h="Mo-Fr 06:00-11:00; PH off")
place("Harbor Roasters", "coffee shop", -420, 380, c=cafe)
# "Apple Store": one Apple retail store and many places with "apple" in the name, nearer.
place("Apple Lagoon Center", "electronics store", 1500, -600, b="Apple", c="shopping retail electronics store",
      p="+1 555 0101", u="https://example.com/apple", h="Mo-Sa 10:00-20:00; Su 11:00-18:00")
place("Apple Spice Kitchen", "restaurant", 60, 40, c="eat and drink restaurant", h="Mo-Su 11:00-22:00")
place("Pineapple Juice Bar", "juice bar", -40, 70, c="eat and drink juice bar")
place("Big Apple Pizza", "pizza restaurant", 90, -50, c="eat and drink restaurant pizza restaurant")
place("Apple Valley Dental", "dental clinic", -80, -60, c="health and medical dentist")
# Filler: a full region of made-up shops, for the search time.
kinds = ["restaurant", "clothing store", "bank", "hair salon", "grocery store", "auto repair", "pharmacy", "hotel"]
words = ["Coral", "Lagoon", "Reef", "Tide", "Palm", "Sand", "Wave", "Shell", "Harbor", "Island"]
for n in range(60000):
    kind = kinds[n % len(kinds)]
    place(f"{words[n % 10]} {words[(n // 10) % 10]} {kind.title()} {n}", kind,
          rng.uniform(-cx + 5, cx - 5), rng.uniform(-cy + 5, cy - 5), c=kind)

pack = {"release": "2026-11-18.0", "region": {"name": name, "bounds": [west, south, east, north], "scale": scale,
        "credits": "Synthetic test data. No real places.", "timeZone": "Pacific/Tahiti"},
        "land": [], "roads": [["residential", e[3], e[4]] for e in edges], "edges": edges, "places": places, "hours": hours}
with open(sys.argv[1], "w") as out:
    json.dump(pack, out, separators=(",", ":"))
print(len(places), "places,", len(edges), "edges,", len(hours), "hours rows")
