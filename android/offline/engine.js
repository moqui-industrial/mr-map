// Project to local metres. Coordinates in the pack follow the same axis order.
(() => {
    function projection(region) {
        const [west,south,east,north] = region?.bounds || [11.245,43.765,11.265,43.78];
        const scale = region?.scale || 80480;
        const size = [(east-west)*scale, (north-south)*111110];
        const project = (lat,lon) => [(lon-west)*scale,(north-lat)*111110];
        const degrees = ([x,y]) => [north-y/111110,west+x/scale];
        const inside = p => p.every((v,i) => v >= 0 && v <= size[i]+0.05);
        return {project,degrees,inside,size};
    }
    const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const length = line => line.slice(1).reduce((sum, point, i) => sum + distance(point, line[i]), 0);
    const fold = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    function index(data) {
        const {project,inside} = projection(data.region);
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
            const q = data.region ? fold(query) : fold(query).replace(/\s+(firenze|florence)$/, "");
            if (!q) return [];
            const words = q.split(" ").filter(w => !["apt","unit","apartment"].includes(w));
            if (!words.length) return [];
            const aliases = new Map([["st","street"],["ave","avenue"],["rd","road"],["ln","lane"],["blvd","boulevard"],["dr","drive"],["pkwy","parkway"],["caffe","cafe"]]);
            const numbers = words.filter(w => /^\d+$/.test(w));
            const score = p => {
                const address = p.kind === "Address" && numbers.length;
                const digits = address ? p.key.split(" ").filter(w => /^\d+$/.test(w)) : [];
                const wrongNumber = address && numbers.some((n,i) => digits[i] !== n);
                const match = p.key === q ? 0 : p.key.startsWith(q) ? 1 : p.key.includes(q) ? 2 : 3;
                return (wrongNumber ? 10 : address && digits.length > numbers.length ? 5 : match)*40000 + distance(center,p.point);
            };
            return points.filter(p => words.every(w => /^\d+$/.test(w) ? p.key.split(" ").includes(w) :
                p.key.includes(w) || p.category.includes(w) || (aliases.has(w) && (p.key.includes(aliases.get(w)) || p.category.includes(aliases.get(w)))))).sort((a,b) => score(a)-score(b)).slice(0,24);
        }
        // Dijkstra from nearby entrances. Retain the distance to each entrance separately from network length.
        function route(from, to) {
            if (!inside(from) || !inside(to)) return null;
            const best = new Float64Array(nodes.length).fill(Infinity);
            const previous = [], queue = new Set();
            const nearby = point => nodes.map((p,id) => ({id, gap:distance(p,point)}))
                .filter(n => n.gap < 65).sort((a,b) => a.gap-b.gap).slice(0,4);
            const entrances = p => { const list = nearby(p); return list[0]?.gap < 0.1 ? list.filter(n=>n.gap < 0.1) : list; };
            for (const {id,gap} of entrances(from)) { best[id] = gap * 4; queue.add(id); }
            const goals = entrances(to);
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
            const steps = window.walkGuide.maneuvers(path);
            return {line:path.flatMap(e=>e.shape), steps, metres:path.reduce((s,e)=>s+e.cost,0),
                startGap:distance(nodes[start],from), endGap:distance(nodes[end],to)};
        }
        return {search, route, points};
    }
    window.localMap = {projection,distance,index};
})();
