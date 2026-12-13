// Project to local metres. Coordinates in the pack follow the same axis order.
(() => {
    const project = (lat, lon) => [(lon - 11.245) * 80480, (43.78 - lat) * 111110];
    const degrees = ([x, y]) => [43.78 - y / 111110, 11.245 + x / 80480];
    const inside = ([x, y]) => x >= 0 && y >= 0 && x <= 1609.6 && y <= 1666.65;
    const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const length = line => line.slice(1).reduce((sum, point, i) => sum + distance(point, line[i]), 0);
    const fold = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    function index(data) {
        const points = data.places.map(([name, kind, x, y]) => ({name, kind, point: [x,y], key: fold(name), category: fold(kind)}));
        const nodes = [], links = [];
        function add(a, b, name, shape) {
            nodes[a] = shape[0];
            nodes[b] = shape[shape.length-1];
            (links[a] ||= []).push({b, name, shape, cost: length(shape)});
        }
        for (const [a, b, direction, name, shape] of data.edges) {
            if (direction & 1) add(a, b, name, shape);
            if (direction & 2) add(b, a, name, shape.slice().reverse());
        }
        function search(query, center) {
            const pair = /^([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)$/.exec(query.trim());
            if (pair) {
                const point = project(+pair[1], +pair[2]);
                return inside(point) ? [{name:query,kind:"Coordinates",point}] : [];
            }
            const q = fold(query).replace(/\s+(firenze|florence)$/, "");
            if (!q) return [];
            const words = q.split(" ").map(w => w === "caffe" ? "cafe" : w);
            const score = p => (p.key === q ? 0 : p.key.startsWith(q) ? 1 : p.key.includes(q) ? 2 : 3) * 5000 + distance(center, p.point);
            return points.filter(p => words.every(w => /^\d+$/.test(w) ? p.key.split(" ").includes(w) :
                p.key.includes(w) || p.category.includes(w))).sort((a,b) => score(a)-score(b)).slice(0,24);
        }
        // Dijkstra from nearby entrances. Retain the distance to each entrance separately from network length.
        function route(from, to) {
            if (!inside(from) || !inside(to)) return null;
            const best = new Float64Array(nodes.length).fill(Infinity);
            const previous = [], queue = new Set();
            const nearby = point => nodes.map((p,id) => ({id, gap:distance(p,point)}))
                .filter(n => n.gap < 65).sort((a,b) => a.gap-b.gap).slice(0,4);
            for (const {id,gap} of nearby(from)) { best[id] = gap * 4; queue.add(id); }
            const goals = nearby(to);
            if (!goals.length) return null;
            let end = -1, cost = Infinity;
            while (queue.size) {
                let a = -1;
                for (const n of queue) if (a < 0 || best[n] < best[a]) a = n;
                if (best[a] >= cost) break;
                queue.delete(a);
                const goal = goals.find(g => g.id === a);
                if (goal && best[a] + goal.gap * 4 < cost) { end = a; cost = best[a] + goal.gap * 4; }
                for (const edge of links[a] || []) {
                    const next = best[a] + edge.cost;
                    if (next >= best[edge.b]) continue;
                    previous[edge.b] = {a,edge};
                    best[edge.b] = next;
                    queue.add(edge.b);
                }
            }
            if (end < 0) return null;
            let start = end;
            const path = [];
            while (previous[start]) {
                const {a, edge} = previous[start];
                path.push(edge);
                start = a;
            }
            if (!path.length) return null;
            path.reverse();
            const steps = [];
            for (const edge of path) {
                const last = steps.at(-1);
                if (last && last.name === edge.name) last.metres += edge.cost;
                else steps.push({name:edge.name, metres:edge.cost, point:edge.shape[0]});
            }
            return {line:path.flatMap(e=>e.shape), steps, metres:path.reduce((s,e)=>s+e.cost,0),
                startGap:distance(nodes[start],from), endGap:distance(nodes[end],to)};
        }
        return {search, route, points};
    }
    window.localMap = {project,degrees,inside,distance,index};
})();
