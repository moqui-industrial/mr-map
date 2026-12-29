// The app's own routing scripts (android/offline), loaded in Node for the journey check: the same code as the phone,
// reading the same public Overture tiles. Byte ranges are kept in ~/.cache/mr-map-ref/tiles, so a second run reads
// no network. No user data: only public tiles and the trip ends in trips.json.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";
import os from "node:os";
import {fileURLToPath} from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const offline = process.env.MR_MAP_OFFLINE || path.join(here, "../../android/offline");
export const cache = process.env.MR_MAP_REF || path.join(os.homedir(), ".cache/mr-map-ref");

// A range read as the Android host answers one: {status: 206, bytes}.
async function read(url, start, end) {
    const key = crypto.createHash("sha1").update(url + "|" + start + "|" + end).digest("hex");
    const whole = start === undefined, status = whole ? 200 : 206;
    const file = path.join(cache, "tiles", key.slice(0, 2), key);
    if (fs.existsSync(file)) return {status, bytes: new Uint8Array(fs.readFileSync(file))};
    for (let attempt = 0; ; attempt++) {
        try {
            const r = await fetch(url, whole ? {} : {headers: {Range: "bytes=" + start + "-" + (end - 1)}});
            if (r.status !== status) throw Error("HTTP " + r.status);
            const bytes = new Uint8Array(await r.arrayBuffer());
            fs.mkdirSync(path.dirname(file), {recursive: true});
            fs.writeFileSync(file, bytes);
            return {status, bytes};
        } catch (error) {
            if (attempt >= 3) throw error;
        }
    }
}

export function load() {
    const context = {console, setTimeout, clearTimeout, setInterval, clearInterval, fetch, atob, btoa, Response, Blob,
        TextDecoder, TextEncoder, URL, AbortController, performance, structuredClone, DecompressionStream, CompressionStream, DOMException, queueMicrotask};
    context.window = context;
    context.localStorage = {getItem: () => null, setItem() {}, removeItem() {}};
    vm.createContext(context);
    for (const name of ["engine.js", "regions.js", "reader.js", "download.js", "navigation.js", "tiles.js", "stream.js", "modes.js", "drive.js", ...(fs.existsSync(path.join(offline, "tileset.js")) ? ["tileset.js"] : [])])
        vm.runInContext(fs.readFileSync(path.join(offline, name), "utf8"), context, {filename: name});
    context.moquiDesktop = {packages: {overture: read}};
    return context;
}

// A local metre grid around a trip, as the map's projection (engine.js) with the scale of its latitude.
export function grid(app, a, b) {
    const pad = 1.5, lat = (a[0] + b[0]) / 2;
    const bounds = [Math.min(a[1], b[1]) - pad, Math.min(a[0], b[0]) - pad, Math.max(a[1], b[1]) + pad, Math.max(a[0], b[0]) + pad];
    return app.localMap.projection({bounds, scale: 111320 * Math.cos(lat * Math.PI / 180)});
}
