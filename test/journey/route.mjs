// Our route for each journey trip, from the app's own code (android/offline) on the public Overture tiles.
//   node test/journey/route.mjs [--old] [trip-id ...]
// Writes ~/.cache/mr-map-ref/ours/<id>.json (or <id>.old.json): time, distance, the line in degrees, the roads, the
// tiles read, the nodes the search visited and the milliseconds. --old uses the 0.1.46 tile choice (a straight band).
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {load, grid, cache} from "./app.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), old = args.includes("--old");
const ids = args.filter(a => !a.startsWith("--"));
const trips = JSON.parse(fs.readFileSync(path.join(here, "trips.json"), "utf8")).trips.filter(t => !ids.length || ids.includes(t.id));
const app = load(), read = app.moquiDesktop.packages.overture;
const metres = (p, q) => Math.hypot((q[1] - p[1]) * 111320 * Math.cos(p[0] * Math.PI / 180), (q[0] - p[0]) * 111110);
function decode(text) {
    const out = [];
    let i = 0, lat = 0, lon = 0;
    while (i < text.length) for (const which of [0, 1]) {
        let shift = 0, value = 0, b;
        do { b = text.charCodeAt(i++) - 63; value |= (b & 31) << shift; shift += 5; } while (b >= 32);
        const d = value & 1 ? ~(value >> 1) : value >> 1;
        if (which) { lon += d; out.push([lat / 1e6, lon / 1e6]); } else lat += d;
    }
    return out;
}
fs.mkdirSync(path.join(cache, "ours"), {recursive: true});

// The small tiles of the drawn map, which tell a long trip the tiles it needs (streetStream.trip `guide`).
const small = app.mapTiles?.create({read, online: () => true, pack: () => null, degrees: () => p => p});
async function drive(t, mode) {
    const a = [t.from.lat, t.from.lon], b = [t.to.lat, t.to.lon];
    const {project, degrees} = grid(app, a, b);
    const began = performance.now();
    let built;
    if (old) {
        const length = Math.hypot((b[1] - a[1]) * 111320 * Math.cos(a[0] * Math.PI / 180), (b[0] - a[0]) * 111110);
        const km = Math.min(80, Math.ceil(length / 1000) + 4), band = Math.max(1200, Math.min(6000, length * .25));
        built = await app.streetStream.corridor(a, b, {km, band, read, online: true, limit: 8000});
    } else if (mode === "drive") built = await app.streetStream.trip([a, b], {project, degrees, read, online: true, limit: 8000, car: true, guide: small && ((z, x, y) => small.load(z, x, y))});
    else {
        // As footGraph of main.js: every way along the straight line, with the short links the tiles leave out.
        const S = app.streetStream, leg = Math.hypot((b[1] - a[1]) * 111320 * Math.cos(a[0] * Math.PI / 180), (b[0] - a[0]) * 111110);
        const tiles = S.corridorTiles(a, b, Math.ceil(leg / 1000) + 4, Math.max(1500, Math.min(3000, leg * .3)));
        const got = await S.tilePieces(tiles, {read, online: true, keep: p => p.class !== "motorway"}), pieces = [...got.values()].flatMap(t => t.pieces);
        S.joinPieces(pieces); S.stitch(pieces);
        built = {pieces, tiles: tiles.length};
    }
    const tilesMs = performance.now() - began;
    const graph = app.modeRouter.build(built.pieces, project);
    const r = app.modeRouter.routes(graph, mode, project(...a), project(...b), {}, 3)[0];
    if (!r) return {error: "no route", tiles: built.tiles};
    const dijkstra = app.modeRouter.route(graph, mode, project(...a), project(...b), {heuristic: false});
    // Our time for the reference path, when compare.mjs has saved it: our search with every edge more than 25 m from
    // the reference line made 20 times slower, timed with our real speeds. Under our time, our search missed a faster
    // path (tiles or rules); over it, our road speeds rank the reference path slower.
    let onRef = null;
    const refFile = path.join(cache, "ref", t.id + ".json");
    if (fs.existsSync(refFile)) {
        const shape = decode(JSON.parse(fs.readFileSync(refFile, "utf8")).trip.legs[0].shape).map(p => project(...p));
        const cells = new Map(), cell = 50, keyOf = (x, y) => Math.floor(x / cell) + ":" + Math.floor(y / cell);
        for (let i = 1; i < shape.length; i++) {
            const a = shape[i - 1], b = shape[i], steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10));
            for (let k = 0; k <= steps; k++) {
                const q = [a[0] + (b[0] - a[0]) * k / steps, a[1] + (b[1] - a[1]) * k / steps], key = keyOf(...q);
                if (!cells.has(key)) cells.set(key, []);
                cells.get(key).push(q);
            }
        }
        const far = q => {
            const cx = Math.floor(q[0] / cell), cy = Math.floor(q[1] / cell);
            for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const r of cells.get((cx + dx) + ":" + (cy + dy)) || []) if (Math.hypot(r[0] - q[0], r[1] - q[1]) <= 25) return false;
            return true;
        };
        const penalty = new Map();
        for (const e of graph.edges) {
            const mid = e.shape[Math.floor(e.shape.length / 2)], ends = [e.shape[0], e.shape.at(-1)];
            if (far(mid) || ends.every(far)) penalty.set(e, 20);
        }
        const r2 = app.modeRouter.route(graph, mode, project(...a), project(...b), {penalty});
        onRef = r2 && {seconds: Math.round(r2.seconds), metres: Math.round(r2.metres)};
        if (process.env.OFFREF && r2) {
            let run = null;
            for (const part of r2.parts) {
                const off = part.edge && penalty.has(part.edge);
                if (off && !run) run = {from: degrees(part.edge.shape[0]), metres: 0, names: new Set()};
                if (off) { run.metres += part.length; run.names.add(part.name + "/" + part.cls); }
                if (!off && run) { if (run.metres > 300) console.error("off ref", Math.round(run.metres), JSON.stringify(run.from), [...run.names].join(",")); run = null; }
            }
        }
    }
    const roads = new Map();
    for (const p of r.parts) if (p.name) roads.set(p.name, (roads.get(p.name) || 0) + p.length);
    return {seconds: Math.round(r.seconds), metres: Math.round(r.metres), via: r.via, ms: r.ms, visited: r.visited,
        onRef, dijkstra: dijkstra && {seconds: Math.round(dijkstra.seconds), visited: dijkstra.visited, ms: dijkstra.ms},
        tiles: built.tiles, full: built.full, main: built.main, fast: built.fast, rounds: built.rounds, fetched: built.fetched, missing: built.missing, tilesMs: Math.round(tilesMs),
        edges: graph.edges.length, roads: [...roads].sort((x, y) => y[1] - x[1]).slice(0, 8).map(([n, m]) => [n, Math.round(m)]),
        steps: r.steps.map(s => [Math.round(s.offset), s.cue, s.label || "", s.name || ""]),
        // The speed profile for the emulator replay (replay.py): [offset m, length m, km/h].
        speeds: r.parts.map(p => [Math.round(p.offset), Math.round(p.length), Math.round(p.speed)]),
        line: r.line.map(p => degrees(p).map(v => Math.round(v * 1e6) / 1e6))};
}

// A hike as the app plans one: a walking section downloaded from the Overture GeoParquet files (Maps → Download
// walking section, 3 km around the middle of the trip), then the walking router on it (engine.js).
async function walk(t) {
    const a = [t.from.lat, t.from.lon], b = [t.to.lat, t.to.lon];
    const began = performance.now();
    const pack = await app.areaDownload.download({name: t.id, lat: (a[0] + b[0]) / 2, lon: (a[1] + b[1]) / 2, km: 3,
        signal: new AbortController().signal, progress() {}, read});
    const {project, degrees} = app.localMap.projection(pack.region);
    const api = app.localMap.index(pack);
    const r = api.route(project(...a), project(...b));
    if (!r) return {error: "no route"};
    return {seconds: Math.round(r.metres / 1.25), metres: Math.round(r.metres), ms: Math.round(performance.now() - began),
        startGap: Math.round(r.startGap || 0), endGap: Math.round(r.endGap || 0), steps: (r.steps || []).map(s => [Math.round(s.offset || 0), s.cue, s.name || ""]),
        line: r.line.map(p => degrees(p).map(v => Math.round(v * 1e6) / 1e6))};
}

for (const t of trips) {
    let out;
    try { out = t.mode === "walk" ? await walk(t) : await drive(t, t.mode); } catch (error) { out = {error: String(error.stack || error)}; }
    out = {id: t.id, mode: t.mode, old, ...out};
    fs.writeFileSync(path.join(cache, "ours", t.id + (old ? ".old" : "") + ".json"), JSON.stringify(out));
    const {line, steps, ...brief} = out;
    console.log(JSON.stringify(brief));
}
