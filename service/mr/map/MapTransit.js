/*
 * Transit directions (plans/parity/google-maps.md, D10). Transitous (https://transitous.org) plans with the open
 * timetables of the world. It is run by volunteers for open source, non-commercial apps, and asks each app for a way to
 * reach its operator: set mr_map_transit_contact (a web address or an e-mail address) on the server. Without it, transit
 * is off and no request goes out. The request has the start, the destination and the time, never the user.
 */
const num = v => { if (v === null || v === undefined || v === "") return NaN; const n = Number(v); return Number.isFinite(n) ? n : NaN }
const fail = (code, message, status = 400) => ({status, error: {code, message: ec.l10n.localize(message)}})
const text = (v, n = 80) => String(v ?? "").replace(/[\x00-\x1F<>]/g, " ").trim().slice(0, n)
const place = v => { const p = String(v || "").split(",").map(num); return p.length === 2 && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180 ? p : null }
const color = v => /^[0-9a-f]{6}$/i.test(String(v || "")) ? "#" + v : null
// One answer of the planner as the app shows it: the times, the transfers and the legs with their line, stops and shape.
function slim(data) {
    return (Array.isArray(data?.itineraries) ? data.itineraries : []).slice(0, 6).map(it => ({
        start: it.startTime, end: it.endTime, seconds: num(it.duration) || 0, transfers: num(it.transfers) || 0,
        legs: (Array.isArray(it.legs) ? it.legs : []).slice(0, 20).map(l => ({mode: text(l.mode, 30), name: text(l.routeShortName || l.displayName || l.routeLongName, 30), headsign: text(l.headsign), agency: text(l.agencyName),
            color: color(l.routeColor), textColor: color(l.routeTextColor), start: l.startTime, end: l.endTime, seconds: num(l.duration) || 0, metres: num(l.distance) || null, live: !!l.realTime,
            from: text(l.from?.name), to: text(l.to?.name), stops: Array.isArray(l.intermediateStops) ? l.intermediateStops.length + 1 : null,
            line: String(l.legGeometry?.points || "").slice(0, 60000), precision: num(l.legGeometry?.precision) || 6}))
    })).filter(it => it.legs.length)
}
function plan(p) {
    if (!ec.user.userId) return fail("notSignedIn", "Sign in for transit directions.", 401)
    const contact = text(System.getProperty("mr_map_transit_contact"), 120)
    if (!contact) return fail("notSetUp", "Transit is not set up on your server.", 409)
    const from = place(p.from), to = place(p.to), at = p.time ? new Date(String(p.time)) : new Date()
    if (!from || !to || !Number.isFinite(at.getTime())) return fail("badTrip", "Choose a start and a destination.")
    const url = String(System.getProperty("mr_map_transit_url") || "https://api.transitous.org/api/v5/plan")
    if (!/^https:\/\//.test(url)) return fail("notSetUp", "Transit is not set up on your server.", 409)
    try {
        const r = ec.service.rest().uri(url + "?fromPlace=" + from.join(",") + "&toPlace=" + to.join(",") + "&time=" + encodeURIComponent(at.toISOString()) + "&arriveBy=" + (String(p.arriveBy) === "true") + "&numItineraries=5")
            .timeout(20).denyInternal().addHeader("Accept", "application/json").addHeader("User-Agent", "MR-Map-Server/1.0 (" + contact + ")").call()
        if (r.statusCode < 200 || r.statusCode >= 300) throw new Error("HTTP " + r.statusCode)
        return {status: 200, body: {itineraries: slim(JSON.parse(r.text(8 * 1024 * 1024))), attribution: "Timetables: Transitous", sources: "https://transitous.org/sources/"}}
    } catch (err) {
        ec.logger.warn("Transit plan failed: " + String(err?.message || err).slice(0, 200))
        return fail("unavailable", "Transit directions are unavailable now. Try again.", 502)
    }
}
const operations = {plan};
({
    slim,
    execute: (op, parameters) => {
        if (!Object.hasOwn(operations, op)) throw new Error("Unknown transit operation " + op)
        return operations[op](parameters)
    }
})
