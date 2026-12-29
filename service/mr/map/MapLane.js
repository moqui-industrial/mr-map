/*
 * Lanes and exit numbers for the drive (plans/parity/google-maps.md, G3). Overture has neither. OpenStreetMap has
 * turn:lanes on ways and the exit number (ref) on highway=motorway_junction nodes. The server keeps them by z12 web map
 * tile (MapLaneTile) as MapRoad.js keeps speed cameras: roadLanes answers the ways within 30 m of the route the app
 * sends and marks missing tiles Pending; the fill job reads them from an Overpass API. One tile serves every user, and no
 * route is stored.
 */
const ZOOM = 12, N = 2 ** ZOOM, TILE = "mr.map.MapLaneTile", REFRESH = 60 * 86400000, RETRY = 86400000, WAYS_MAX = 20000
const ATTRIBUTION = "Lanes and exits © OpenStreetMap contributors"
const num = v => { if (v === null || v === undefined || v === "") return NaN; const n = typeof v === "object" && typeof v.toNumber === "function" ? v.toNumber() : Number(v); return Number.isFinite(n) ? n : NaN }
const time = v => { if (v == null) return 0; for (const t of [new Date(v).getTime(), new Date(String(v).replace(" ", "T")).getTime()]) if (Number.isFinite(t)) return t; return 0 }
const find = (name, where) => { const f = ec.entity.find(name).disableAuthz(); if (where) for (const [k, v] of Object.entries(where)) f.condition(k, v); return f }
const fail = (code, message, status = 400) => ({status, error: {code, message: ec.l10n.localize(message)}})
const tileX = lon => Math.max(0, Math.min(N - 1, Math.floor((lon + 180) / 360 * N)))
const tileY = lat => Math.max(0, Math.min(N - 1, Math.floor((1 - Math.asinh(Math.tan(Math.max(-85.05, Math.min(85.05, lat)) * Math.PI / 180)) / Math.PI) / 2 * N)))
// "lat,lon;lat,lon;...": at most 600 points.
function routePoints(text) {
    return String(text || "").split(";").slice(0, 600).map(p => p.split(",").map(Number)).filter(p => p.length === 2 && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180 && p.every(Number.isFinite))
}
// The tiles the route crosses, in its order, at most `max`.
function tileKeys(route, max = 60) {
    const keys = new Set()
    for (let i = 0; i < route.length; i++) {
        const a = route[i], b = route[i + 1] || a, steps = Math.min(50, Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / .02)))
        for (let s = 0; s < steps; s++) keys.add(ZOOM + "/" + tileX(a[1] + (b[1] - a[1]) * s / steps) + "/" + tileY(a[0] + (b[0] - a[0]) * s / steps))
        if (keys.size >= max) break
    }
    return [...keys].slice(0, max)
}
function tileBounds(key) {
    const [, x, y] = key.split("/").map(Number), lat = v => Math.atan(Math.sinh(Math.PI * (1 - 2 * v / N))) * 180 / Math.PI
    return [x / N * 360 - 180, lat(y + 1), (x + 1) / N * 360 - 180, lat(y)]
}
const query = ([w, s, e, n]) => { const box = "(" + [s, w, n, e].map(v => v.toFixed(6)).join(",") + ")"
    return "[out:json][timeout:60];(way[\"highway\"][\"turn:lanes\"]" + box + ";way[\"highway\"][\"turn:lanes:forward\"]" + box + ";way[\"highway\"][\"turn:lanes:backward\"]" + box +
        ";node[\"highway\"=\"motorway_junction\"][\"ref\"]" + box + ";);out geom qt;" }
const lanes = v => { const t = String(v || "").trim(); return /^[a-z_;|]{1,200}$/.test(t) ? t : "" }
// Overpass JSON as {ways: [[lanes one way or forward, lanes backward, [lat, lon, lat, lon, ...]]], exits: [[lat, lon, ref]]}.
function rowsOf(data) {
    const ways = [], exits = [], round = v => Math.round(v * 1e5) / 1e5
    for (const el of Array.isArray(data?.elements) ? data.elements : []) {
        const t = el?.tags || {}
        if (el?.type === "node" && t.highway === "motorway_junction" && Number.isFinite(num(el.lat)) && Number.isFinite(num(el.lon))) {
            const ref = String(t.ref || "").trim()
            if (/^[0-9A-Za-z][0-9A-Za-z ;,-]{0,11}$/.test(ref)) exits.push([round(num(el.lat)), round(num(el.lon)), ref.split(/[;,]/)[0].trim()])
            continue
        }
        if (el?.type !== "way" || !Array.isArray(el.geometry) || el.geometry.length < 2) continue
        const one = /^(yes|1|true)$/.test(String(t.oneway || "")) || t.junction === "roundabout" || /^motorway/.test(String(t.highway || "")) && t.oneway !== "no"
        const forward = lanes(t["turn:lanes:forward"]) || (one ? lanes(t["turn:lanes"]) : ""), backward = lanes(t["turn:lanes:backward"])
        if (!forward && !backward) continue
        const line = el.geometry.filter(g => g && Number.isFinite(num(g.lat)) && Number.isFinite(num(g.lon))).slice(0, 400).flatMap(g => [round(num(g.lat)), round(num(g.lon))])
        if (line.length >= 4) ways.push([forward, backward, line])
        if (ways.length >= WAYS_MAX) break
    }
    return {ways, exits}
}
// Metres from a point to a line of [lat, lon] points.
function nearLine(q, line) {
    const k = Math.cos(q[0] * Math.PI / 180), P = r => [(r[1] - q[1]) * 111320 * k, (r[0] - q[0]) * 111110]
    let best = Infinity
    for (let i = 1; i < line.length; i++) {
        const [ax, ay] = P(line[i - 1]), [bx, by] = P(line[i]), dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0
        best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy))
    }
    return best
}
// The lanes and the exits along a route, and the tiles still to read.
function roadLanes(p) {
    if (!ec.user.userId) return fail("notSignedIn", "Sign in for lanes.", 401)
    const route = routePoints(p.route)
    if (route.length < 2) return fail("badRoute", "Choose a route.")
    const now = Date.now(), ways = [], exits = [], pending = []
    if (String(System.getProperty("mr_map_lane_source") || "overpass") === "off") return {status: 200, body: {ways, exits, pending, attribution: ATTRIBUTION}}
    // The part of the route near each tile only, so a long route stays fast.
    const boxes = route.slice(1).map((b, i) => [route[i], b])
    let added = 0
    for (const key of tileKeys(route)) {
        const row = find(TILE, {tileKey: key}).one()
        if (row?.statusId === "Ready") {
            let rows = null
            try { rows = JSON.parse(row.rowsJson || "null") } catch (_) {}
            const [w, s, e, n] = tileBounds(key), m = .003
            const part = boxes.filter(([a, b]) => Math.max(a[1], b[1]) >= w - m && Math.min(a[1], b[1]) <= e + m && Math.max(a[0], b[0]) >= s - m && Math.min(a[0], b[0]) <= n + m).flat()
            if (part.length < 2) continue
            for (const way of rows?.ways || []) { const l = way[2], i = (l.length >> 2) << 1; if (nearLine([l[i], l[i + 1]], part) < 30 || nearLine([l[0], l[1]], part) < 15 && nearLine([l[l.length - 2], l[l.length - 1]], part) < 15) ways.push(way) }
            for (const x of rows?.exits || []) if (nearLine(x, part) < 30) exits.push(x)
            continue
        }
        if (row?.statusId === "Failed" && now - time(row.requestedDate) < RETRY) continue
        pending.push(key)
        if (row) { if (row.statusId === "Failed") { row.set("statusId", "Pending"); row.set("attemptCount", 0); row.set("requestedDate", new Date(now)); row.update() } continue }
        if (added >= 40) continue
        const v = ec.entity.makeValue(TILE)
        v.set("tileKey", key); v.set("statusId", "Pending"); v.set("requestedDate", new Date(now)); v.set("attemptCount", 0)
        v.create(); added++
    }
    return {status: 200, body: {ways: ways.slice(0, 4000), exits: exits.slice(0, 500), pending, attribution: ATTRIBUTION}}
}
// Read one tile. A busy source (429, 502-504) keeps it Pending; the third other failure makes it Failed.
function fillTile(p) {
    const key = String(p.tileKey || ""), row = find(TILE, {tileKey: key}).forUpdate(true).one()
    if (!row || !/^12\/\d+\/\d+$/.test(key)) return {status: "missing"}
    const url = String(System.getProperty("mr_map_lane_overpass_url") || System.getProperty("mr_map_hours_overpass_url") || "https://overpass-api.de/api/interpreter")
    try {
        if (!/^https:\/\//.test(url)) throw new Error("the Overpass URL is not https")
        const r = ec.service.rest().uri(url + "?data=" + encodeURIComponent(query(tileBounds(key)))).timeout(90).denyInternal()
            .addHeader("Accept", "application/json").addHeader("User-Agent", "MR-Map-Server/1.0 (lane tiles, one server cache)").call()
        if ([429, 502, 503, 504].includes(r.statusCode)) return {status: "busy", code: r.statusCode}
        if (r.statusCode < 200 || r.statusCode >= 300) throw new Error("HTTP " + r.statusCode)
        const data = JSON.parse(r.text(32 * 1024 * 1024))
        if (data?.remark && /runtime error|timed out|out of memory/i.test(String(data.remark))) throw new Error(String(data.remark).slice(0, 160))
        const rows = rowsOf(data)
        row.set("rowsJson", JSON.stringify(rows)); row.set("rowCount", rows.ways.length + rows.exits.length); row.set("statusId", "Ready")
        row.set("fetchedDate", new Date()); row.set("attemptCount", 0); row.set("lastError", null); row.update()
        return {status: "ready", rows: rows.ways.length + rows.exits.length}
    } catch (err) {
        const attempts = (num(row.attemptCount) || 0) + 1, message = String(err?.message || err).slice(0, 250)
        ec.logger.warn("Lane tile " + key + " failed (attempt " + attempts + "): " + message)
        row.set("attemptCount", attempts); row.set("lastError", message)
        if (attempts >= 3 && row.statusId !== "Ready") { row.set("statusId", "Failed"); row.set("requestedDate", new Date()) }
        row.update()
        return {status: "failed", message}
    }
}
// The fill job: each tile in its own transaction; one that fails is logged and the next goes on.
function fillTiles(p) {
    if (String(System.getProperty("mr_map_lane_source") || "overpass") === "off") return {filled: 0, failed: 0, note: "mr_map_lane_source is off"}
    const asked = p.limit == null || p.limit === "" ? NaN : num(p.limit), raw = num(System.getProperty("mr_map_lane_fill_limit"))
    const limit = Math.min(40, asked >= 0 ? asked : raw >= 0 ? raw : 8), started = Date.now()
    let filled = 0, failed = 0, note = null
    if (!limit) return {filled, failed, note: "limit 0"}
    const queue = Array.from(find(TILE).condition("statusId", "Pending").orderBy("requestedDate").limit(limit).list()).map(r => r.tileKey)
    if (queue.length < limit) for (const r of find(TILE).condition("statusId", "Ready").condition("fetchedDate", "less-than", new Date(started - REFRESH)).orderBy("fetchedDate").limit(1).list()) queue.push(r.tileKey)
    for (const key of queue) {
        if (Date.now() - started > 50000) break
        let out
        try { out = ec.service.sync().name("mr.map.MapRoadServices.fill#LaneTile").parameters({tileKey: key}).requireNewTransaction(true).call() || {} }
        catch (err) { out = {status: "failed"}; ec.logger.warn("Lane tile " + key + " stopped: " + String(err?.message || err)) }
        if (ec.message.hasError()) { ec.logger.warn("Lane tile " + key + ": " + ec.message.getErrorsString()); ec.message.clearErrors(); out = {status: "failed"} }
        if (out.status === "busy") { note = "The lane source is busy (HTTP " + out.code + "); the rest waits for the next run"; break }
        if (out.status === "ready") filled++; else if (out.status === "failed") failed++
    }
    return {filled, failed, note}
}
const operations = {roadLanes, fillTile, fillTiles};
({
    rowsOf, tileKeys, tileBounds, query,
    execute: (op, parameters) => {
        if (!Object.hasOwn(operations, op)) throw new Error("Unknown lane operation " + op)
        return operations[op](parameters)
    }
})
