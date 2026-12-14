"""One small offline area. Use a separate working directory for each area."""
import json
import math
from pathlib import Path

release = "2026-11-18.0"
config = Path("region.json")
custom = config.exists()
region = json.loads(config.read_text()) if custom else {
    "name": "Central Florence", "bounds": [11.245, 43.765, 11.265, 43.78]
}
west, south, east, north = bounds = region["bounds"]
if not (-180 <= west < east <= 180 and -90 < south < north < 90):
    raise ValueError("Expected west, south, east, north. Split areas at the antimeridian.")
if not isinstance(region["name"], str) or not 1 <= len(region["name"].strip()) <= 80:
    raise ValueError("Provide a region name.")
scale = 111320 * math.cos(math.radians((north + south) / 2)) if custom else 80480
if (east - west) * scale > 25000 or (north - south) * 111110 > 25000:
    raise ValueError("Split this area into smaller regions (25 km per side).")
if custom and not str(region.get("credits", "")).strip():
    raise ValueError("Provide reviewed data notices for this region.")
lock = Path(".region-bounds")
identity = json.dumps([release, bounds])
if lock.exists() and lock.read_text() != identity:
    raise ValueError("Use a new cache directory for each region and release.")
if not lock.exists() and custom and any(Path(".").glob("*.parquet")):
    raise ValueError("Start with an empty cache directory.")
lock.write_text(identity)
