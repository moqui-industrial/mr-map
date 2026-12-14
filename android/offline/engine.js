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
    const categories=[
        {title:"Coffee",query:/^(coffee( shops?| houses?)?|cafes?|caffe|espresso)$/,kind:/^(cafe|coffee shop|coffee house|espresso bar|coffee roaster|coffee and tea)$/},
        {title:"Restaurants",query:/^(restaurants?|food|places to eat|dining)$/,kind:/(^| )restaurant$|^(diner|pizzeria|food truck|food court|fast food|pizza)$/}
    ];
    function category(text){
        const q=fold(text).replace(/ near me$/,"");
        return categories.find(c=>c.query.test(q));
    }
    function index(data, searchOnly=false) {
        const {project,inside} = projection(data.region);
        const points = data.places.map(([name, kind, x, y]) => ({name, kind, point: [x,y], key: fold(name), category: fold(kind)}));
        if(searchOnly)return {search};
        const businesses=points.filter(p=>!["address","road","path","street"].includes(p.category));
        function nearby(text,origin,radius){
            const group=category(text);
            const words=fold(text).replace(/ near me$/,"").split(" ").filter(Boolean);
            if(!words.length || !Number.isFinite(radius) || radius<=0)return [];
            const hits=[],seen=new Set();
            for(const p of businesses){
                if(group?!group.kind.test(p.category):!words.every(w=>p.key.includes(w)||p.category.includes(w)))continue;
                const gap=distance(origin,p.point);
                if(gap>radius)continue;
                const id=p.key+"|"+p.point.join(",");
                if(!seen.has(id)){seen.add(id);hits.push({...p,gap});}
            }
            return hits.sort((a,b)=>a.gap-b.gap||a.name.localeCompare(b.name)).slice(0,24);
        }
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
            // Overture labels put the street before the house number. Accept house-first queries
            // without treating a unit number as the street number on numbered streets.
            const streetFirst=/^\d+$/.test(words[0]) ? [...words.slice(1),words[0]].join(" ") : "";
            const score = p => {
                const address = p.kind === "Address" && numbers.length;
                const digits = address ? p.key.split(" ").filter(w => /^\d+$/.test(w)) : [];
                if(address && (p.key===q || p.key===streetFirst))return distance(center,p.point)-40000;
                const houseFirst=address && streetFirst && p.key.startsWith(streetFirst+" ");
                const wrongNumber = address && !houseFirst && numbers.some((n,i) => digits[i] !== n);
                const match = p.key === q ? 0 : p.key.startsWith(q) ? 1 : p.key.includes(q) ? 2 : 3;
                return (wrongNumber ? 10 : address && digits.length > numbers.length ? 5 : match)*40000 + distance(center,p.point);
            };
            return points.filter(p => words.every(w => /^\d+$/.test(w) ? p.key.split(" ").includes(w) :
                p.key.includes(w) || p.category.includes(w) || (aliases.has(w) && (p.key.includes(aliases.get(w)) || p.category.includes(aliases.get(w)))))).sort((a,b) => score(a)-score(b)).slice(0,24);
        }
        // Project onto permitted edges, keeping the distance from each pin separate.
        // Split selected edges in this route only. The original graph remains reusable.
        function closest(pin) {
            let best=null;
            for(const edge of data.edges){
                const line=edge[4];
                for(let i=1;i<line.length;i++){
                    const a=line[i-1],b=line[i],dx=b[0]-a[0],dy=b[1]-a[1];
                    const squared=dx*dx+dy*dy;
                    if(!squared)continue;
                    const t=Math.min(1,Math.max(0,((pin[0]-a[0])*dx+(pin[1]-a[1])*dy)/squared));
                    const point=[a[0]+t*dx,a[1]+t*dy],gap=distance(pin,point);
                    if(gap>=65 || best && gap>=best.gap)continue;
                    best={edge,pos:i-1+t,point,gap};
                }
            }
            return best;
        }
        function route(from,to){
            if(!inside(from)||!inside(to))return null;
            const origin=closest(from),dest=closest(to);
            if(!origin||!dest)return null;
            const graph=links.slice();
            let count=nodes.length;
            function link(a,b,name,shape){
                const cost=length(shape);
                if(cost>0)graph[a]=[...(graph[a]||[]),{b,name,shape,cost}];
            }
            for(const edge of new Set([origin.edge,dest.edge])){
                const [a,b,mask,name,shape]=edge;
                const cuts=[{id:a,pos:0,point:shape[0]}];
                for(const cut of [origin,dest].filter(p=>p.edge===edge).sort((x,y)=>x.pos-y.pos)){
                    if(cut.pos===shape.length-1)cut.id=b;
                    else if(cut.pos===cuts.at(-1).pos)cut.id=cuts.at(-1).id;
                    else{cut.id=count++;cuts.push(cut);}
                }
                cuts.push({id:b,pos:shape.length-1,point:shape.at(-1)});
                for(let i=1;i<cuts.length;i++){
                    const x=cuts[i-1],y=cuts[i];
                    const part=[x.point,...shape.slice(Math.floor(x.pos)+1,Math.ceil(y.pos)),y.point];
                    if(mask&1)link(x.id,y.id,name,part);
                    if(mask&2)link(y.id,x.id,name,part.slice().reverse());
                }
            }
            const best=new Float64Array(count).fill(Infinity),previous=[],queue=new Set([origin.id]);
            best[origin.id]=0;
            while(queue.size){
                let a=-1;
                for(const id of queue)if(a<0||best[id]<best[a])a=id;
                if(a===dest.id)break;
                queue.delete(a);
                for(const edge of graph[a]||[]){
                    const next=best[a]+edge.cost;
                    if(next>=best[edge.b])continue;
                    previous[edge.b]={a,edge};best[edge.b]=next;queue.add(edge.b);
                }
            }
            let start=dest.id;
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
                startGap:origin.gap, endGap:dest.gap};
        }
        return {search, nearby, route, points};
    }
    window.localMap = {projection,distance,index,fold,category};
})();
