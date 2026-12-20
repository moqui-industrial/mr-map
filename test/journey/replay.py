#!/usr/bin/env python3
"""Journey replay on the Android emulator: drive (or ride, or walk) the route the app's guidance service logged, at a
real speed with realistic GPS noise, to arrival. Writes the fixes and a transcript of every spoken cue with its time
and its distance to the turn, and checks that each cue was spoken in full before its turn.

    replay.py TRIP OUT_DIR [--mode drive] [--serial emulator-5554] [--noise 4] [--max-seconds 5400] [--wait 0]

Before: install the release APK, open the trip in the app and tap Start (the guidance service logs the route under
the MapGuideRoute tag). With --wait N the replay starts first: it holds the trip's start point (a fix a second) for up
to N s until the route is in the log, so the taps on Directions and Start get fresh fixes (test/journey/gps.py says why). The speed profile comes from route.mjs (~/.cache/mr-map-ref/ours/TRIP.json, the road speed of
each part of our route) with slowing for each turn; without it a fixed speed per mode. Synthetic positions only.
"""
import argparse, json, math, os, random, re, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gps import Gps

ADB = os.path.expanduser("~/Android/Sdk/platform-tools/adb")
p = argparse.ArgumentParser()
p.add_argument("trip"); p.add_argument("out")
p.add_argument("--mode", default="drive"); p.add_argument("--serial", default="emulator-5554")
p.add_argument("--noise", type=float, default=4.0, help="GPS noise, metres (1 sigma, correlated)")
p.add_argument("--max-seconds", type=float, default=5400)
p.add_argument("--wait", type=float, default=0, help="hold the start point up to this many seconds until the route is logged")
p.add_argument("--transcript-only", action="store_true", help="only write the transcript from DIR/fixes.jsonl and DIR/logcat.txt")
p.add_argument("--start", help="LAT,LON to hold with --wait, for a trip that is not in trips.json (the UI journey)")
a = p.parse_args()
os.makedirs(a.out, exist_ok=True)
adb = [ADB, "-s", a.serial]

def logcat_dump(*tags):
    return subprocess.run(adb + ["logcat", "-d", "-v", "epoch", "-s", *tags], capture_output=True, text=True).stdout

def routes(text):
    parts = {}
    for line in text.splitlines():
        m = re.search(r"MapGuideRoute: (\d+) (\d+)/(\d+) (.*)$", line)
        if m: parts.setdefault(m.group(1), {})[int(m.group(2))] = (int(m.group(3)), m.group(4))
    done = []
    for rid, chunks in parts.items():
        n = next(iter(chunks.values()))[0]
        if len(chunks) == n: done.append((int(rid), json.loads("".join(chunks[i][1] for i in range(1, n + 1)))))
    return sorted(done)

def metres(p, q):
    k = math.cos(math.radians((p[0] + q[0]) / 2))
    return math.hypot((q[0] - p[0]) * 111110, (q[1] - p[1]) * 111320 * k)

class Line:
    def __init__(self, pts):
        self.pts, self.at = pts, [0.0]
        for i in range(1, len(pts)): self.at.append(self.at[-1] + metres(pts[i - 1], pts[i]))
        self.length = self.at[-1]
    def point(self, d):
        d = max(0.0, min(self.length, d))
        lo, hi = 0, len(self.at) - 1
        while hi - lo > 1:
            mid = (lo + hi) // 2
            if self.at[mid] <= d: lo = mid
            else: hi = mid
        s = self.at[hi] - self.at[lo]; t = 0 if s == 0 else (d - self.at[lo]) / s
        p0, p1 = self.pts[lo], self.pts[hi]
        return [p0[0] + t * (p1[0] - p0[0]), p0[1] + t * (p1[1] - p0[1])], math.degrees(math.atan2((p1[1] - p0[1]) * math.cos(math.radians(p0[0])), p1[0] - p0[0])) % 360

# The guidance route the app logged (the newest one).
def write_transcript(out_dir, trip, mode, rid, metres, cues, gps_problems):
    # The transcript: every utterance the voice started, with its end, against the replay's position.
    track = [json.loads(l) for l in open(os.path.join(out_dir, "fixes.jsonl"))]
    def along_at(ms):
        best = None
        for f in track:
            if f["t"] <= ms: best = f
        return best
    said, started, ended, arrived = [], {}, {}, None
    for l in open(os.path.join(out_dir, "logcat.txt")):
        m = re.search(r"Cue at (\d+) \((\w+)\): (.*)$", l)
        if m: said.append({"ms": int(m.group(1)), "by": m.group(2), "text": m.group(3).strip()})
        m = re.search(r"Spoken start (\S+) at (\d+): (.*)$", l)
        if m: started[m.group(1) + ":" + m.group(2)] = (int(m.group(2)), m.group(3).strip())
        m = re.search(r"Spoken (done|stopped|error) (\S+)(?: at (\d+))?", l)
        if m and m.group(3): ended.setdefault(m.group(2), []).append((int(m.group(3)), m.group(1)))
        m = re.search(r"Arrived at (\d+)", l)
        if m: arrived = int(m.group(1))
    rows = []
    for key, (ms, text) in sorted(started.items(), key=lambda x: x[1][0]):
        uid = key.split(":")[0]
        end = next(((t, how) for t, how in ended.get(uid, []) if t >= ms), (None, None))
        f0, f1 = along_at(ms), along_at(end[0]) if end[0] else None
        # The turn a cue is about: the next one; for "In 300 meters, ..." the next one at least 40 % of that distance on (the
        # first cue of a turn comes as the car passes the last one, which is then a few metres ahead).
        said_m = re.match(r"In (\d+(?:\.\d+)?) (meters|kilometers?)", text)
        least = float(said_m.group(1)) * (1000 if said_m and said_m.group(2).startswith("k") else 1) * 0.4 if said_m else 0
        turn = next((c for c in cues if f0 and c > f0["along"] + least), None) if f0 else None
        rows.append({"start_ms": ms, "end_ms": end[0], "end": end[1], "seconds": round((end[0] - ms) / 1000, 1) if end[0] else None, "text": text,
            "along": f0 and f0["along"], "turn_at": turn, "to_turn_m": round(turn - f0["along"]) if turn and f0 else None,
            "to_turn_at_end_m": round(turn - f1["along"]) if turn and f1 else None,
            "speed": f0 and f0["speed"]})
    problems = [r for r in rows if r["end"] != "done"] + [r for r in rows if r["to_turn_at_end_m"] is not None and r["to_turn_at_end_m"] < 0 and not r["text"].startswith("Your destination")]
    json.dump({"trip": trip, "mode": mode, "route": rid, "gps_problems": gps_problems, "metres": metres, "turns": cues, "cues": said, "spoken": rows,
        "arrived_ms": arrived, "problems": problems}, open(os.path.join(out_dir, "transcript.json"), "w"), indent=1)
    with open(os.path.join(out_dir, "transcript.md"), "w") as md:
        md.write("| Time | Spoken for | Distance to the turn (start → end) | Speed | Text |\n|---|---|---|---|---|\n")
        for r in rows:
            md.write("| %s | %s s | %s → %s m | %s km/h | %s |\n" % (time.strftime("%H:%M:%S", time.localtime(r["start_ms"] / 1000)), r["seconds"],
                r["to_turn_m"], r["to_turn_at_end_m"], round((r["speed"] or 0) * 3.6), r["text"]))
    print("utterances", len(rows), "cut off or late", len(problems), "arrived" if arrived else "NO ARRIVAL", "gps problems", len(gps_problems))


if a.transcript_only:
    # Again from the files of a run (after a change to this transcript): the route from its transcript.json.
    old = json.load(open(os.path.join(a.out, "transcript.json")))
    write_transcript(a.out, a.trip, a.mode, old["route"], old["metres"], old["turns"], old.get("gps_problems", []))
    sys.exit(0)

stream = open(os.path.join(a.out, "logcat.txt"), "w")
TAGS = ["MapGuide", "MapGuideRoute", "chromium"]
# A bigger log buffer, so the end-of-run dump also holds a long drive.
subprocess.run(adb + ["logcat", "-G", "16M"], capture_output=True)
def start_logger(since=None):
    # From `since` (epoch s) when it starts again: adbd restarts (adb root) end the logcat stream with no sign.
    return subprocess.Popen(adb + ["logcat", "-v", "epoch"] + (["-T", "%.3f" % since] if since else []) + ["-s", *TAGS], stdout=stream, stderr=subprocess.DEVNULL)
logger = start_logger()
sys.stdout.reconfigure(line_buffering=True)
gps = Gps(a.serial)
known = routes(logcat_dump("MapGuideRoute"))
if not known and a.wait:
    # Hold the trip's start (a phone that waits at the start) until the guidance route is logged.
    if a.start: here = [float(v) for v in a.start.split(",")]
    else:
        trip = next(t for t in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "trips.json")))["trips"] if t["id"] == a.trip)
        here = [trip["from"]["lat"], trip["from"]["lon"]]
    begin = time.time(); n = 0
    print("holding the start point until the route is logged")
    while not known and time.time() - begin < a.wait:
        j = ((n % 7) - 3) * 2e-6
        gps.fix(here[0] + j, here[1] - j); n += 1
        time.sleep(max(0, begin + n - time.time()))
        if n % 2 == 0: known = routes(logcat_dump("MapGuideRoute"))
    print("held the start for %d s" % n)
if not known: logger.terminate(); gps.close(); sys.exit("No route in the log: open the trip and tap Start first")
rid, route = known[-1]
line, cues = Line(route["line"]), route["cues"]
# Speed profile (m/s) by fraction of the route.
fixed = {"drive": 20.0, "bike": 4.5, "walk": 1.3}[a.mode]
profile = None
ours = os.path.expanduser("~/.cache/mr-map-ref/ours/%s.json" % a.trip)
if os.path.exists(ours):
    o = json.load(open(ours))
    if o.get("speeds") and o.get("metres"): profile = [(s[0] / o["metres"], (s[0] + s[1]) / o["metres"], s[2] / 3.6) for s in o["speeds"]]
def road_speed(d):
    if not profile: return fixed
    f = d / max(1.0, line.length)
    for lo, hi, v in profile:
        if lo <= f < hi: return max(2.0, v)
    return profile[-1][2]
def target_speed(d):
    v = road_speed(d)
    if a.mode == "drive":
        # Slow for each turn: about 6 m/s at the turn, 9 m/s within 30 m after it.
        for c in cues:
            gap = c - d
            if 0 <= gap < 200: v = min(v, max(6.0, math.sqrt(36 + 2 * 1.5 * gap)))
            elif -30 < gap < 0: v = min(v, 9.0)
    return v

def fix(lat, lon, accuracy, speed, bearing):
    # Checked: a gone test provider or a dead adb shell is set up again and the fix sent again (gps.py).
    return gps.fix(lat, lon, accuracy)

random.seed(hash(a.trip) & 0xffff)
nx = ny = 0.0; rho = 0.8
d, v, start = 0.0, 0.0, time.time()
print("route", rid, "metres", round(line.length), "turns at", [round(c) for c in cues])
fixes = open(os.path.join(a.out, "fixes.jsonl"), "w")
tick = 0
while True:
    tick += 1
    now = start + tick
    time.sleep(max(0, now - time.time()))
    want = target_speed(d)
    v = min(want, v + 2.5) if want > v else max(want, v - 3.0)
    d = min(line.length, d + v)
    newer = [r for r in routes(logcat_dump("MapGuideRoute")) if r[0] > rid] if tick % 5 == 0 else []
    if newer:
        # A new route (a reroute or a faster route): go on along it from the car's position.
        rid, route = newer[-1]; here, _ = line.point(d)
        line, cues = Line(route["line"]), route["cues"]
        d = min(range(len(line.pts)), key=lambda i: metres(line.pts[i], here)); d = line.at[d]
        print("new route", rid, "metres", round(line.length))
    pt, bearing = line.point(d)
    # Correlated GPS noise (a random walk that returns to the road), and a reported accuracy of 3 to 9 m.
    nx = rho * nx + random.gauss(0, a.noise * math.sqrt(1 - rho * rho)); ny = rho * ny + random.gauss(0, a.noise * math.sqrt(1 - rho * rho))
    lat = pt[0] + ny / 111110; lon = pt[1] + nx / (111320 * math.cos(math.radians(pt[0])))
    acc = max(3.0, min(9.0, a.noise * 1.5 + random.uniform(-1, 2)))
    took = fix(lat, lon, acc, v, bearing)
    if logger.poll() is not None:
        gps.problem("the logcat stream ended; starting it again")
        logger = start_logger(time.time() - 3)
    # t: the replay's clock for this fix; sent: when it went to the emulator (a late loop shows as sent > t).
    fixes.write(json.dumps({"t": int(now * 1000), "sent": int(time.time() * 1000), "lat": round(lat, 7), "lon": round(lon, 7), "along": round(d, 1), "speed": round(v, 1), "route": rid, **({} if took else {"refused": True})}) + "\n"); fixes.flush()
    # At the end: stop (the slowing for the last turn kept the speed at 9 m/s, and the loop never ended).
    if d >= line.length - 1: print("arrived after %.0f s" % (now - start)); break
    if now - start > a.max_seconds: print("time limit"); break
for _ in range(5):
    time.sleep(1); pt, _ = line.point(line.length); fix(pt[0], pt[1], 4, 0, 0)
gps.close()
logger.terminate(); stream.close()
# The log buffer of the whole run, when it holds more of the voice than the stream got (a stream that dropped out).
spoken = lambda text: text.count("Spoken start")
dump = subprocess.run(adb + ["logcat", "-d", "-v", "epoch", "-s", *TAGS], capture_output=True, text=True).stdout
if spoken(dump) > spoken(open(os.path.join(a.out, "logcat.txt")).read()):
    open(os.path.join(a.out, "logcat.txt"), "w").write(dump); print("used the log buffer for the transcript")

write_transcript(a.out, a.trip, a.mode, rid, round(line.length), cues, gps.problems)
