// Store the original file. Rebuild the in-memory search and walking indexes on open.
window.regionFiles = (() => {
    const text = s => typeof s === "string" && s.length <= 1024;
    const point = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
    const line = l => Array.isArray(l) && l.length >= 2 && l.length < 32000 && l.every(point);
    const node = n => Number.isInteger(n) && n >= 0 && n < 500000;
    function validate(pack) {
        const r = pack?.region;
        const bad = () => { throw Error("Invalid map file. Keep the last installed map."); };
        if (!r || !text(r.name) || !r.name.trim() || r.name.length > 80 || !text(pack.release) ||
            typeof r.credits !== "string" || !r.credits.trim() || !Array.isArray(r.bounds) ||
            r.bounds.length !== 4 || !r.bounds.every(Number.isFinite)) bad();
        const [w,s,e,n] = r.bounds;
        if (!(w >= -180 && w < e && e <= 180 && s > -90 && s < n && n < 90 &&
            Number.isFinite(r.scale) && r.scale > 0 &&
            Math.abs(r.scale - 111320 * Math.cos((n+s)*Math.PI/360)) < 0.01 &&
            (e-w)*r.scale <= 25000 && (n-s)*111110 <= 25000)) bad();
        if (![pack.land,pack.roads,pack.places,pack.edges].every(Array.isArray) ||
            !pack.edges.length || !pack.places.length ||
            !pack.land.every(a => Array.isArray(a) && a.length>1 && text(a[0]) && a.slice(1).every(line)) ||
            !pack.roads.every(a => Array.isArray(a) && text(a[0]) && text(a[1]) && line(a[2])) ||
            !pack.places.every(a => Array.isArray(a) && text(a[0]) && text(a[1]) && point(a.slice(2,4)) &&
                (a.length===4 || (a.length===5 && a[1]==="Address" && Array.isArray(a[4]) && a[4].length===7 && a[4].every(text)))) ||
            !pack.edges.every(a => Array.isArray(a) && node(a[0]) && node(a[1]) &&
                [1,2,3].includes(a[2]) && text(a[3]) && line(a[4]) &&
                (a.length===5 || (a.length===6 && Array.isArray(a[5]) && a[5].length===3 && a[5].every(text))))) bad();
        const nodes=new Map(), {inside}=localMap.projection(r);
        for(const [a,b,,,shape] of pack.edges){
            if(!shape.every(inside))bad();
            for(const [id,p] of [[a,shape[0]],[b,shape.at(-1)]]){
                if(nodes.has(id) && localMap.distance(nodes.get(id),p)>0.01)bad();
                nodes.set(id,p);
            }
        }
        return JSON.stringify(r.bounds);
    }
    function transaction(mode,run) {
        return new Promise((resolve,reject) => {
            const open = indexedDB.open("map.regions",1);
            open.onupgradeneeded = () => open.result.createObjectStore("regions");
            open.onerror = () => reject(open.error);
            open.onsuccess = () => {
                const db = open.result;
                const tx = db.transaction("regions", mode);
                const request = run(tx.objectStore("regions"));
                tx.oncomplete = () => resolve(request.result);
                tx.onabort = () => reject(tx.error);
                db.close();
            };
        });
    }
    async function install(file) {
        if (!file || file.size > 32*1024*1024) throw Error("Choose a map file up to 32 MB.");
        const raw = await file.text();
        const pack = JSON.parse(raw);
        const id = validate(pack);
        await transaction("readwrite", store => store.put({name:pack.region.name,raw}, id));
        return id;
    }
    return {install,validate,
        list: () => transaction("readonly", store => store.getAllKeys()),
        read: id => transaction("readonly", store => store.get(id)),
        remove: id => transaction("readwrite", store => store.delete(id))};
})();
