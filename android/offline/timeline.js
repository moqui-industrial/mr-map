// Timeline (Google Maps: "Your timeline"): a day of my own path and stops, on this phone only and off until the person
// turns it on. Points come while the map is open, guides or records; nothing runs in the background for it.
window.mapTimeline = (() => {
    const KEY = "map.timeline.v1", ON = "map.timeline.on", DAY = 86400000, MAX = 40000;
    const metres = (a, b) => Math.hypot((b[1] - a[1]) * 111110, (b[2] - a[2]) * 111320 * Math.cos(a[1] * Math.PI / 180));
    let points = null, dirty = 0;
    const on = () => localStorage.getItem(ON) === "on";
    const turn = value => { if (value) localStorage.setItem(ON, "on"); else localStorage.removeItem(ON); };
    // [time in ms, latitude, longitude, mode ("" when the app only showed the map)]
    function load() {
        if (points) return points;
        try { points = JSON.parse(localStorage.getItem(KEY) || "[]").filter(p => Array.isArray(p) && p.slice(0, 3).every(Number.isFinite)); } catch (_) { points = []; }
        return points;
    }
    function save() { dirty = 0; try { localStorage.setItem(KEY, JSON.stringify(load())); return true; } catch (_) { points = load().slice(-Math.floor(load().length / 2)); return false; } }
    // Keep a point every 25 m, or every 2 minutes at one place. A poor fix is not kept.
    function add(lat, lon, {accuracy = 10, mode = "", at = Date.now()} = {}) {
        if (!on() || !(accuracy <= 60) || !Number.isFinite(lat) || !Number.isFinite(lon)) return false;
        const list = load(), last = list.at(-1), p = [Math.round(at), +lat.toFixed(5), +lon.toFixed(5), mode];
        if (last && at - last[0] < 120000 && metres(last, p) < 25) return false;
        list.push(p);
        if (list.length > MAX) list.splice(0, list.length - MAX);
        if (++dirty >= 10) save();
        return true;
    }
    const start = date => { const d = new Date(date); d.setHours(0, 0, 0, 0); return d.getTime(); };
    const days = () => [...new Set(load().map(p => start(p[0])))].sort((a, b) => b - a);
    // Stops: 5 minutes or more within 80 m. Between them the moves, with their kind from the guidance or the speed.
    function day(date) {
        const from = start(date), to = start(from + DAY * 1.5), list = load().filter(p => p[0] >= from && p[0] < to), out = [];
        for (let i = 0; i < list.length;) {
            let j = i;
            while (j + 1 < list.length && metres(list[i], list[j + 1]) < 80 && list[j + 1][0] - list[j][0] < 6 * 3600000) j++;
            if (j > i && list[j][0] - list[i][0] >= 300000) {
                const part = list.slice(i, j + 1), mean = k => part.reduce((s, p) => s + p[k], 0) / part.length;
                out.push({type: "stop", from: list[i][0], to: list[j][0], lat: mean(1), lon: mean(2)});
                i = j + 1; continue;
            }
            const move = out.at(-1)?.type === "move" ? out.at(-1) : null;
            // Faster than an express train: the app was closed on the way, or the phone was wrong. No line across the city.
            const jump = i && metres(list[i - 1], list[i]) > 300 && metres(list[i - 1], list[i]) / Math.max(1, (list[i][0] - list[i - 1][0]) / 1000) > 70, before = jump ? null : list[i - 1];
            if (jump) { out.push({type: "move", from: list[i][0], to: list[i][0], line: [list[i]]}); i++; continue; }
            if (move) { if (list[i][0] - move.to > 1800000) out.push({type: "move", from: list[i][0], to: list[i][0], line: [list[i]]}); else { move.line.push(list[i]); move.to = list[i][0]; } }
            else out.push({type: "move", from: before?.[0] ?? list[i][0], to: list[i][0], line: before ? [before, list[i]] : [list[i]]});
            i++;
        }
        const items = out.filter(x => x.type === "stop" || x.line.length > 1);
        for (const m of items) if (m.type === "move") {
            m.metres = m.line.reduce((s, p, i) => i ? s + metres(m.line[i - 1], p) : 0, 0);
            const kmh = m.metres / Math.max(1, (m.to - m.from) / 1000) * 3.6, said = m.line.map(p => p[3]).filter(Boolean);
            m.mode = said.length > m.line.length / 3 ? said[said.length >> 1] : kmh > 25 ? "drive" : kmh > 9 ? "bike" : "walk";
            m.line = m.line.map(p => [p[1], p[2]]);
        }
        const totals = {};
        for (const m of items) if (m.type === "move") { const t = totals[m.mode] ??= {metres: 0, ms: 0}; t.metres += m.metres; t.ms += m.to - m.from; }
        return {date: from, items, totals, stops: items.filter(x => x.type === "stop").length};
    }
    function erase(date) { const from = start(date), to = start(from + DAY * 1.5); points = load().filter(p => p[0] < from || p[0] >= to); save(); }
    function clear() { points = []; save(); }
    return {on, turn, add, days, day, erase, clear, save, start};
})();
