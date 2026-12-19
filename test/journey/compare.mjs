// Our route against a reference router (Valhalla, built locally from a Geofabrik extract) for each journey trip.
//   node test/journey/compare.mjs [--old] [trip-id ...]        (VALHALLA=http://127.0.0.1:18602 by default)
// Reads ~/.cache/mr-map-ref/ours/<id>.json (route.mjs), asks Valhalla for its route and for the time of our line
// (trace_route), and fails a trip when the reference says our path is more than 5 % slower than its own, or when our
// line misses the main road of the reference route (under 80 % of its longest named road within 40 m of our line;
// drives and walks only).
// Writes ~/.cache/mr-map-ref/compare.json and prints a table.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {cache} from "./app.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const ids = process.argv.slice(2).filter(a => !a.startsWith("--")), suffix = process.argv.includes("--old") ? ".old" : "";
const trips = JSON.parse(fs.readFileSync(path.join(here, "trips.json"), "utf8")).trips.filter(t => !ids.length || ids.includes(t.id));
const base = process.env.VALHALLA || "http://127.0.0.1:18602";
const costing = {drive: "auto", bike: "bicycle", walk: "pedestrian"};

function decode(text, precision = 6) {
    const out = [], f = 10 ** precision;
    let i = 0, lat = 0, lon = 0;
    while (i < text.length) {
        for (const which of [0, 1]) {
            let shift = 0, value = 0, b;
            do { b = text.charCodeAt(i++) - 63; value |= (b & 31) << shift; shift += 5; } while (b >= 32);
            const d = value & 1 ? ~(value >> 1) : value >> 1;
            if (which) lon += d; else lat += d;
        }
        out.push([lat / f, lon / f]);
    }
    return out;
}
const metres = (p, q) => Math.hypot((q[1] - p[1]) * 111320 * Math.cos(p[0] * Math.PI / 180), (q[0] - p[0]) * 111110);
// The distance from a point to a line, in metres (a local flat grid).
function gap(p, line) {
    let best = Infinity;
    const k = 111320 * Math.cos(p[0] * Math.PI / 180);
    for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i];
        const ax = (a[1] - p[1]) * k, ay = (a[0] - p[0]) * 111110, bx = (b[1] - p[1]) * k, by = (b[0] - p[0]) * 111110;
        const dx = bx - ax, dy = by - ay, q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / q)) : 0;
        best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
    }
    return best;
}
// The part of `part` (a line) that lies within `within` metres of `line`, as a fraction of its length.
function covered(part, line, within = 40) {
    let all = 0, near = 0;
    for (let i = 1; i < part.length; i++) {
        const m = metres(part[i - 1], part[i]), mid = [(part[i - 1][0] + part[i][0]) / 2, (part[i - 1][1] + part[i][1]) / 2];
        all += m;
        if (gap(mid, line) <= within) near += m;
    }
    return all ? near / all : 1;
}
async function ask(endpoint, body) {
    const r = await fetch(base + "/" + endpoint, {method: "POST", body: JSON.stringify(body)});
    const json = await r.json();
    if (!r.ok) throw Error(endpoint + ": " + (json.error || r.status));
    return json;
}
// Fewer points for trace_route: one each 50 m is enough to keep the path.
function thin(line, step = 50) {
    const out = [line[0]];
    let along = 0;
    for (let i = 1; i < line.length; i++) { along += metres(line[i - 1], line[i]); if (along >= step || i === line.length - 1) { out.push(line[i]); along = 0; } }
    return out;
}

const rows = [];
fs.mkdirSync(path.join(cache, "ref"), {recursive: true});
for (const t of trips) {
    const file = path.join(cache, "ours", t.id + suffix + ".json");
    const ours = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
    const row = {id: t.id, mode: t.mode};
    try {
        const ref = await ask("route", {locations: [{lat: t.from.lat, lon: t.from.lon}, {lat: t.to.lat, lon: t.to.lon}], costing: costing[t.mode],
            directions_options: {units: "km"}});
        fs.writeFileSync(path.join(cache, "ref", t.id + ".json"), JSON.stringify(ref));
        const leg = ref.trip.legs[0], refLine = decode(leg.shape);
        row.refSeconds = Math.round(ref.trip.summary.time); row.refKm = ref.trip.summary.length;
        // The main road: the longest named stretch of the reference route.
        const named = new Map();
        for (const m of leg.maneuvers) {
            const name = (m.street_names || [])[0];
            if (!name) continue;
            const part = refLine.slice(m.begin_shape_index, m.end_shape_index + 1);
            const n = named.get(name) || {km: 0, parts: []};
            n.km += m.length; n.parts.push(part); named.set(name, n);
        }
        const main = [...named].sort((a, b) => b[1].km - a[1].km)[0];
        row.mainRoad = main?.[0] || "";
        if (!ours || ours.error) throw Error(ours?.error || "no route.mjs output");
        row.ourSeconds = ours.seconds; row.ourKm = Math.round(ours.metres / 100) / 10; row.via = ours.via || "";
        row.visited = ours.visited; row.ms = ours.ms; row.tiles = ours.tiles;
        const trace = await ask("trace_route", {shape: thin(ours.line).map(([lat, lon]) => ({lat, lon})), costing: costing[t.mode], shape_match: "map_snap"});
        row.oursInRef = Math.round(trace.trip.summary.time);
        row.slower = Math.round((row.oursInRef / row.refSeconds - 1) * 1000) / 10;
        row.mainCovered = main ? Math.round(main[1].parts.reduce((m, p) => m + covered(p, ours.line) * metres(p[0], p.at(-1)), 0) /
            main[1].parts.reduce((m, p) => m + metres(p[0], p.at(-1)), 0) * 100) : 100;
        row.shared = Math.round(covered(refLine, ours.line) * 100);
        // A bike route needs only the time: the reference's bicycle costing prefers quiet streets over a main road.
        row.pass = row.slower <= 5 && (t.mode === "bike" || row.mainCovered >= 80);
    } catch (error) { row.error = String(error.message || error); row.pass = false; }
    rows.push(row);
    console.log(JSON.stringify(row));
}
fs.writeFileSync(path.join(cache, "compare" + suffix + ".json"), JSON.stringify(rows, null, 1));
console.log("\n| Trip | Mode | Ours (ref time of our path) | Reference | Slower | Main road | Covered | Pass |\n|---|---|---|---|---|---|---|---|");
for (const r of rows) console.log(`| ${r.id} | ${r.mode} | ${r.oursInRef ?? "-"} s | ${r.refSeconds ?? "-"} s | ${r.slower ?? "-"} % | ${r.mainRoad ?? ""} | ${r.mainCovered ?? "-"} % | ${r.pass ? "yes" : "NO " + (r.error || "")} |`);
process.exitCode = rows.every(r => r.pass) ? 0 : 1;
