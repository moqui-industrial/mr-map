// Only the visible Overture tiles pass through the native range reader. Keep trip packs separate.
window.streetStream=(()=>{
    const maxBytes=64*1024*1024;
    let database;
    function store(mode,operation){
        database??=new Promise((resolve,reject)=>{
            const req=indexedDB.open("map.browse",1);
            req.onupgradeneeded=()=>req.result.createObjectStore("tiles").createIndex("age","age");
            req.onerror=()=>reject(req.error);
            req.onsuccess=()=>resolve(req.result);
        });
        return database.then(db=>new Promise((resolve,reject)=>{
            const tx=db.transaction("tiles",mode);
            const result=operation(tx.objectStore("tiles"));
            tx.oncomplete=()=>resolve(result?.result);
            tx.onabort=()=>reject(tx.error);
        }));
    }
    function save(key,bytes){
        return store("readwrite",table=>{
            const previous=table.get(key),count=table.get("size");
            count.onsuccess=()=>{
                let total=(count.result||0)+bytes.byteLength-(previous.result?.bytes?.byteLength||0);
                table.put({age:Date.now(),bytes},key);
                if(total<=maxBytes){table.put(total,"size");return;}
                const oldest=table.index("age").openCursor();
                oldest.onsuccess=()=>{
                    const cursor=oldest.result;
                    if(!cursor || total<=maxBytes){table.put(total,"size");return;}
                    total-=cursor.value.bytes.byteLength;
                    cursor.delete();cursor.continue();
                };
            };
        });
    }
    function archive(theme,read){
        const url="https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/"+areaDownload.release+"/"+theme+".pmtiles";
        return new vectorMaps.PMTiles({getKey:()=>url,async getBytes(offset,length){
            if(length>16777216)throw Error("Tile too large");
            const data=new Uint8Array(length);
            for(let i=0;i<length;i+=2097152){
                const end=Math.min(length,i+2097152);
                const r=await read(url,offset+i,offset+end);
                if(r.status!==206)throw Error("Tile server unavailable");
                if(r.bytes){
                    if(r.bytes.byteLength!==end-i)throw Error("Incomplete tile");
                    data.set(r.bytes,i);
                    continue;
                }
                const chunk=atob(r.bodyBase64);
                if(chunk.length!==end-i)throw Error("Incomplete tile");
                for(let j=0;j<chunk.length;j++)data[i+j]=chunk.charCodeAt(j);
            }
            return {data:data.buffer};
        }});
    }
    const lon=(x,n)=>x/n*360-180;
    const lat=(y,n)=>Math.atan(Math.sinh(Math.PI*(1-2*y/n)))*180/Math.PI;
    const tileY=(v,n)=>(1-Math.asinh(Math.tan(Math.min(85.0511,Math.max(-85.0511,v))*Math.PI/180))/Math.PI)*n/2;
    function visible([west,south,east,north],w){
        const tiles=[];
        for(const theme of ["transportation","base"]){
            const max=theme==="base"?13:14;
            const z=Math.min(max,Math.max(0,Math.round(Math.log2(w*360/((east-west)*360)))));
            if(theme==="transportation" && z<4)continue;
            const n=2**z;
            const left=Math.floor((west+180)*n/360),right=Math.floor((east+180)*n/360);
            const top=Math.floor(tileY(north,n)),bottom=Math.floor(tileY(south,n));
            for(let x=Math.max(0,left);x<=Math.min(n-1,right);x++)for(let y=top;y<=bottom;y++){
                const key=[areaDownload.release,theme,z,x,y].join("/");
                tiles.push({theme,z,x,y,n,key,rank:Math.hypot(x-(left+right)/2,y-(top+bottom)/2)});
            }
        }
        return tiles.sort((a,b)=>a.rank-b.rank).slice(0,32);
    }
    function parse(bytes,tile){
        const layers=vectorMaps.decode(bytes),shapes=[];
        for(const name of ["land_use","water","segment","infrastructure"]){
            const layer=layers[name];if(!layer)continue;
            for(let i=0;i<layer.length;i++){
                const f=layer.feature(i),p=f.properties;
                // Springs, waterfalls and drinking water are points. Keep them for drawing and water search.
                const water=(name==="water" || name==="infrastructure") && areaDownload.waterKind(name==="water"?"base/water":"base/infrastructure",p);
                if(f.type===1 && water && ["spring","seasonal spring","hot spring","waterfall","drinking water"].includes(water)){
                    const pt=f.loadGeometry()[0]?.[0];
                    if(pt)shapes.push({kind:"waterpoint",cls:water,label:p["@name"]||water[0].toUpperCase()+water.slice(1),
                        points:[[lat(tile.y+pt.y/f.extent,tile.n),lon(tile.x+pt.x/f.extent,tile.n)]]});
                    continue;
                }
                if(name==="infrastructure")continue;
                if(name==="land_use" && !["park","grass","garden","forest"].includes(p.class))continue;
                if(name==="segment" && p.subtype && p.subtype!=="road")continue;
                const major=["motorway","trunk","primary","secondary","tertiary"].includes(p.class);
                // Generalized transportation lines often have no class at regional zooms.
                if(f.type===1 || (name==="land_use" && f.type!==3))continue;
                const trail=["path","footway","track","bridleway","steps","cycleway","pedestrian"].includes(p.class);
                const kind=name==="segment"?(major?"main":trail?"trail":"road"):name==="water" && f.type===2?"river":name;
                const rings=[];
                for(const path of f.loadGeometry()){
                    if(path.length<2)continue;
                    const points=path.map(pt=>[lat(tile.y+pt.y/f.extent,tile.n),lon(tile.x+pt.x/f.extent,tile.n)]);
                    if(f.type===3)rings.push(points);
                    else shapes.push({kind,points,label:p["@name"],cls:kind==="river"?water||"stream":p.class});
                }
                if(rings.length)shapes.push({kind,points:rings[0],holes:rings.slice(1)});
            }
        }
        return shapes;
    }
    function searchTiles([west,south,east,north],theme){
        const n=16384, left=Math.max(0,Math.floor((west+180)*n/360)),right=Math.min(n-1,Math.floor((east+180)*n/360));
        const top=Math.max(0,Math.floor(tileY(north,n))),bottom=Math.min(n-1,Math.floor(tileY(south,n)));
        const tiles=[],keys=new Set();
        function add(x,y){
            const key=[areaDownload.release,theme,14,x,y].join("/");
            if(keys.has(key) || x<left || x>right || y<top || y>bottom)return;
            keys.add(key);tiles.push({x,y,n,key});
        }
        if((right-left+1)*(bottom-top+1)>64){
            // Place tiles only exist at z14. Spread a bounded request budget across the view.
            if(theme!=="places")return null;
            tiles.partial=true;
            const cities=window.locationOverview?.within?.([west,south,east,north])||[];
            for(const [lon,lat] of cities){
                add(Math.floor((lon+180)*n/360),Math.floor(tileY(lat,n)));
                if(tiles.length>=20)break;
            }
            for(let i=0;i<6;i++)for(let j=0;j<6;j++)
                add(Math.floor(left+(right-left+1)*(i+.5)/6),Math.floor(top+(bottom-top+1)*(j+.5)/6));
            add(Math.floor((left+right)/2),Math.floor((top+bottom)/2));
            tiles.cached=async()=>{
                const prefix=[areaDownload.release,theme,14,""].join("/");
                const range=IDBKeyRange.bound(prefix,prefix+"\uffff");
                for(const source of [()=>store("readonly",s=>s.getAllKeys(range)),()=>offline("tiles","readonly",s=>s.getAllKeys(range))]){
                    const rows=await source();
                    for(const key of rows){
                        const [, , ,x,y]=key.split("/");
                        add(+x,+y);
                        if(tiles.length>=320)return;
                    }
                }
            };
        }else for(let x=left;x<=right;x++)for(let y=top;y<=bottom;y++)add(x,y);
        return tiles.sort((a,b)=>Math.hypot(a.x-(left+right)/2,a.y-(top+bottom)/2)-Math.hypot(b.x-(left+right)/2,b.y-(top+bottom)/2));
    }
    function searchPoints(bytes,tile,theme,project,box){
        const address=theme==="addresses",layer=vectorMaps.decode(bytes)[address?"address":"place"],places=[];
        for(let i=0;i<(layer?.length||0);i++){
            const f=layer.feature(i),p=f.properties,pt=f.loadGeometry()[0]?.[0];
            if(!pt || f.type!==1 || p.operating_status==="permanently_closed")continue;
            const [x,y]=project(lat(tile.y+pt.y/f.extent,tile.n),lon(tile.x+pt.x/f.extent,tile.n));
            if(x<box[0]||y<box[1]||x>box[2]||y>box[3])continue;
            if(address && p.street && p.number){
                let levels=[];
                try{levels=JSON.parse(p.address_levels||"[]")||[];}catch(_){}
                const fields=[p.street,p.number,p.unit,p.postal_city||(levels.length>1?levels.at(-1)?.value:""),
                    levels[0]?.value,p.postcode,p.country].map(v=>String(v||""));
                places.push([fields.slice(0,3).filter(Boolean).join(" "),"Address",x,y,fields]);
            }else if(!address && p["@name"]){
                let address;
                try{address=JSON.parse(p.addresses||"[]")?.[0];}catch(_){}
                places.push([p["@name"],(p.basic_category||"Place").replaceAll("_"," "),x,y,null,
                    address?.locality||"",(address?.region||"").split("-").at(-1),address?.freeform||""]);
                for(const fields of areaDownload.venueAddresses(p.addresses))
                    places.push([p["@name"]+" · "+fields[1]+" "+fields[0],"Address",x,y,fields]);
            }
        }
        return places;
    }
    // Permanent regional tiles are independent of the bounded browsing cache.
    let offlineDB;
    function offline(table,mode,operation){
        offlineDB??=new Promise((resolve,reject)=>{
            const req=indexedDB.open("map.sections",1);
            req.onupgradeneeded=()=>{
                req.result.createObjectStore("sections");
                req.result.createObjectStore("tiles");
            };
            req.onerror=()=>reject(req.error);
            req.onsuccess=()=>resolve(req.result);
        });
        return offlineDB.then(db=>new Promise((resolve,reject)=>{
            const tx=db.transaction(table,mode),request=operation(tx.objectStore(table));
            tx.oncomplete=()=>resolve(request?.result);
            tx.onabort=()=>reject(tx.error);
        }));
    }
    const sections=()=>offline("sections","readonly",s=>s.getAll());
    const permanent=key=>offline("tiles","readonly",s=>s.get(key));
    async function stored(key){
        const local=await permanent(key);
        if(!local)return store("readonly",t=>t.get(key));
        if(!local.compressed)return local;
        const bytes=await new Response(new Blob([local.bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
        return {bytes};
    }
    function ranges([west,south,east,north]){
        const out=[];
        for(const theme of ["base","transportation","places","addresses"]){
            const max=theme==="base"?13:14;
            // World base tiles below z6 exceed 8 MB (z0 is 17 MB). The bundled overview draws those zooms.
            for(let z=theme==="base"?6:theme==="transportation"?4:14;z<=max;z++){
                const n=2**z, x=v=>Math.max(0,Math.min(n-1,Math.floor((v+180)*n/360)));
                const l=x(west),r=x(east),t=Math.max(0,Math.floor(tileY(north,n))),b=Math.min(n-1,Math.floor(tileY(south,n)));
                out.push({theme,z,l,t,width:r-l+1,count:(r-l+1)*(b-t+1)});
            }
        }
        return out;
    }
    function tileAt(ranges,offset){
        for(const {theme,z,l,t,width,count} of ranges){
            if(offset>=count){offset-=count;continue;}
            const x=l+offset%width,y=t+Math.floor(offset/width);
            return {theme,x,y,z,key:[areaDownload.release,theme,z,x,y].join("/")};
        }
    }
    async function install(section,read,progress,signal){
        const bins=ranges(section.bounds),id=section.id;
        const previous=await offline("sections","readonly",s=>s.get(id));
        // Resume only a plan with the same tiles. A changed plan starts again; shared tiles are reused.
        const state=previous?.release===areaDownload.release && previous.total===bins.reduce((sum,b)=>sum+b.count,0)?previous:
            {...section,release:areaDownload.release,done:0,total:bins.reduce((sum,b)=>sum+b.count,0),bytes:0};
        const sources={};
        await offline("sections","readwrite",s=>s.put(state,id));
        while(state.done<state.total){
            if(signal.aborted)return;
            const batch=Array.from({length:Math.min(8,state.total-state.done)},(_,i)=>tileAt(bins,state.done+i));
            const writes=await Promise.allSettled(batch.map(async tile=>{
                const {key,theme,z,x,y}=tile;
                const kept=await permanent(key);
                if(kept?.owners.includes(id))return kept.bytes.byteLength;
                let item=kept;
                if(!item){
                    let bytes=(await store("readonly",s=>s.get(key)))?.bytes;
                    if(!bytes){
                        const pm=sources[theme]??=archive(theme,read);
                        bytes=(await pm.getZxy(z,x,y))?.data||new ArrayBuffer(0);
                    }
                    // A generalized world tile over 8 MB is kept empty. Lower zooms then show the overview.
                    if(bytes.byteLength>8388608){console.warn("Skipped large tile "+key);bytes=new ArrayBuffer(0);}
                    const compressed=bytes.byteLength>2048 && !!window.CompressionStream && !!window.DecompressionStream;
                    if(compressed)bytes=await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
                    item={bytes,compressed,owners:[]};
                }
                item.owners.push(id);
                await offline("tiles","readwrite",s=>s.put(item,key));
                return item.bytes.byteLength;
            }));
            const failure=writes.find(w=>w.status==="rejected");
            if(failure)throw failure.reason;
            for(const w of writes)state.bytes+=w.value;
            state.done+=batch.length;
            await offline("sections","readwrite",s=>s.put(state,id));
            progress(state);
        }
        if(section.elevation!==false && window.demReader)await installElevation(state,read,progress,signal);
        return state;
    }
    // Copernicus GLO-30 for the region, after its map tiles. Tiles are kept as the source stores them and shared
    // between regions like map tiles. Open sea has no source file and no tile.
    async function elevationPlan(bounds,read){
        return demReader.plan(bounds,read,async cell=>(await permanent("dem/"+cell+"/h"))?.header,
            async(cell,header)=>{
                const kept=await permanent("dem/"+cell+"/h");
                await offline("tiles","readwrite",s=>s.put({header,owners:kept?.owners||[]},"dem/"+cell+"/h"));
            });
    }
    async function installElevation(state,read,progress,signal){
        const id=state.id,plan=await elevationPlan(state.bounds,read);
        if(state.dem?.total!==plan.tiles.length)state.dem={done:0,total:plan.tiles.length,bytes:0,size:plan.bytes};
        for(const h of plan.headers){
            const key="dem/"+h.cell+"/h",kept=await permanent(key);
            if(kept && !kept.owners.includes(id)){kept.owners.push(id);await offline("tiles","readwrite",s=>s.put(kept,key));}
        }
        const headers=new Map(plan.headers.map(h=>[h.cell,h]));
        while(state.dem.done<state.dem.total){
            if(signal.aborted)return;
            const batch=plan.tiles.slice(state.dem.done,state.dem.done+4);
            const writes=await Promise.allSettled(batch.map(async t=>{
                const kept=await permanent(t.key);
                if(kept?.owners.includes(id))return kept.bytes.byteLength;
                let item=kept;
                if(!item){
                    const h=headers.get(t.cell),start=h.offsets[t.index];
                    const bytes=await demReader.bytes(read,h.url,start,start+h.counts[t.index]);
                    item={bytes:bytes?bytes.buffer:new ArrayBuffer(0),compressed:false,owners:[]};
                }
                item.owners.push(id);
                await offline("tiles","readwrite",s=>s.put(item,t.key));
                return item.bytes.byteLength;
            }));
            const failure=writes.find(w=>w.status==="rejected");
            if(failure)throw failure.reason;
            for(const w of writes)state.dem.bytes+=w.value;
            state.dem.done+=batch.length;
            await offline("sections","readwrite",s=>s.put(state,id));
            progress(state);
        }
    }
    // A section is complete when its map tiles and, for new downloads, its elevation are saved.
    const complete=s=>!!s && s.release===areaDownload.release && s.done===s.total && (s.elevation===false || (!!s.dem && s.dem.done===s.dem.total));
    function describe(s){
        if(s.done<s.total){const percent=100*s.done/s.total;return {label:"Map · "+percent.toFixed(1)+"% · "+(s.bytes/1048576).toFixed(1)+" MB",percent};}
        const d=s.dem||{done:0,total:0,bytes:0},percent=d.total?100*d.done/d.total:100;
        return {label:"Elevation · "+percent.toFixed(1)+"% · "+(d.bytes/1048576).toFixed(1)+" of "+((d.size||0)/1048576).toFixed(0)+" MB",percent};
    }
    async function removeSection(id){
        await offline("tiles","readwrite",table=>{
            const request=table.openCursor();
            request.onsuccess=()=>{
                const cursor=request.result;
                if(!cursor)return;
                const item=cursor.value;
                if(item.owners.includes(id)){
                    item.owners=item.owners.filter(owner=>owner!==id);
                    if(item.owners.length)cursor.update(item);else cursor.delete();
                }
                cursor.continue();
            };
        });
        await offline("sections","readwrite",s=>s.delete(id));
    }
    function create(read,redraw){
        const archives={},ready=new Map(),loading=new Set(),failed=new Map();
        let current=[],timer,active=0,network=false,generation=0,storageFull=false;
        async function load(tile){
            const {theme,key,x,y,z}=tile,token=generation;
            let bytes;
            try{bytes=(await stored(key))?.bytes;}catch(_){}
            if(!bytes){
                if(!network || !read || !current.some(t=>t.key===key))return;
                const pm=archives[theme]??=archive(theme,read);
                const found=await pm.getZxy(z,x,y);
                bytes=found?.data||new ArrayBuffer(0);
                if(bytes.byteLength>8388608)throw Error("Large map tile");
                if(token!==generation)return;
                try{await save(key,bytes);}catch(_){storageFull=true;}
            }
            if(token!==generation)return;
            const shapes=bytes.byteLength?parse(bytes,tile):[];
            ready.set(key,shapes);
            while(ready.size>40)ready.delete(ready.keys().next().value);
            failed.delete(key);redraw();
        }
        function pump(){
            for(const tile of current){
                if(active>=3)break;
                const key=tile.key;
                if(ready.has(key)||loading.has(key)||failed.get(key)>Date.now())continue;
                loading.add(key);active++;
                load(tile).then(()=>{
                    if(!ready.has(key) && current.some(t=>t.key===key)){failed.set(key,Infinity);redraw();}
                }).catch(()=>{
                    delete archives[tile.theme];failed.set(key,Date.now()+30000);redraw();
                }).finally(()=>{active--;loading.delete(key);pump();});
            }
        }
        function draw(ctx,bounds,w,screen,enabled,roadCoverage){
            if(enabled!==network){failed.clear();network=enabled;}
            current=visible(bounds,w);
            clearTimeout(timer);timer=setTimeout(pump,180);
            const labels=[],seen=new Set();
            for(const theme of ["base","transportation"])for(const tile of current){
                const shapes=ready.get(tile.key);
                if(!shapes || theme!==tile.theme)continue;
                const [u,v]=screen(lat(tile.y,tile.n),lon(tile.x,tile.n));
                const [r,b]=screen(lat(tile.y+1,tile.n),lon(tile.x+1,tile.n));
                // A cached empty tile must not hide an installed street. Tile interiors do not overlap.
                if(theme==="transportation" && roadCoverage && shapes.some(s=>["road","main","trail"].includes(s.kind)))
                    roadCoverage.push([u,v,r,b]);
                ctx.save();ctx.beginPath();ctx.rect(u,v,r-u,b-v);ctx.clip();
                ctx.lineCap=ctx.lineJoin="round";
                for(const {kind,points,label,holes,cls} of shapes){
                    if(kind==="waterpoint"){
                        if(tile.z<12)continue;
                        const [x,y]=screen(...points[0]);
                        ctx.beginPath();ctx.arc(x,y,4.5,0,Math.PI*2);
                        ctx.fillStyle=cls==="drinking water"?"#0b5fa5":"#2f8fd0";ctx.fill();
                        ctx.lineWidth=1.5;ctx.strokeStyle="white";ctx.stroke();
                        continue;
                    }
                    ctx.beginPath();
                    for(const p of points)ctx.lineTo(...screen(...p));
                    if(kind==="river"){
                        // Seasonal streams are dashed, as on a topographic map.
                        if(cls?.startsWith("seasonal"))ctx.setLineDash([5,3]);
                        ctx.strokeStyle="#4aa3d8";ctx.lineWidth=/river|canal/.test(cls||"")?2.2:1.4;ctx.stroke();
                        ctx.setLineDash([]);
                    }else if(kind==="trail"){
                        // Trails and tracks are dashed, as on a topographic map.
                        ctx.setLineDash(cls==="track"?[6,3]:[3,3]);
                        ctx.strokeStyle=cls==="track"?"#8a6a3b":"#a0522d";ctx.lineWidth=tile.z<13?1:1.6;ctx.stroke();
                        ctx.setLineDash([]);
                    }else if(kind==="road"||kind==="main"){
                        ctx.strokeStyle=kind==="main"?"#e1be86":tile.z<12?"#d3bd96":"#fff";
                        ctx.lineWidth=kind==="main"?2.6:tile.z<12?1.2:1.6;ctx.stroke();
                        if(label && kind==="main" && !seen.has(label) && labels.length<12){
                            const [x,y]=screen(...points[points.length>>1]);
                            if(x>30 && x<w-30 && y>130 && y<ctx.canvas.clientHeight-140 &&
                                !labels.some(([a,b])=>Math.abs(x-a)<105 && Math.abs(y-b)<22)){
                                labels.push([x,y,label]);seen.add(label);
                            }
                        }
                    }else{
                        for(const ring of holes){
                            ctx.moveTo(...screen(...ring[0]));
                            for(const p of ring)ctx.lineTo(...screen(...p));
                        }
                        ctx.fillStyle=kind==="water"?"#82cce4":"#b9deba";ctx.fill("evenodd");
                    }
                }
                ctx.restore();
            }
            ctx.save();ctx.font="600 11px system-ui";ctx.textAlign="center";
            for(const [x,y,label] of labels){
                ctx.strokeStyle="white";ctx.lineWidth=3;ctx.strokeText(label,x,y);
                ctx.fillStyle="#506560";ctx.fillText(label,x,y);
            }
            ctx.restore();
            return labels.map(([x,y,name])=>[x-name.length*3.2,x+name.length*3.2,y]);
        }
        // Search uses the same disk budget as browsing. Do not send the search string.
        async function search(bounds,theme,project,box,online,valid,accept){
            const token=generation,tiles=searchTiles(bounds,theme),missing=[];
            if(!tiles)return "Address search needs a smaller area";
            const summary=tiles.partial?"Sample of this area":"";
            if(tiles.cached)try{await tiles.cached();}catch(_){}

            const live=()=>token===generation && valid();
            function decode(tile,bytes){
                if(bytes.byteLength && live())accept(searchPoints(bytes,tile,theme,project,box));
            }
            for(const tile of tiles){
                if(!live())return;
                try{
                    const cached=await stored(tile.key);
                    if(cached){decode(tile,cached.bytes);continue;}
                }catch(_){}
                missing.push(tile);
            }
            if(!missing.length)return summary;
            if(!online || !read)return "Partial offline coverage";
            const pm=archives[theme]??=archive(theme,read);
            let incomplete=false;
            async function worker(){
                while(live() && missing.length){
                    const tile=missing.shift();
                    try{
                        // A network read without an answer must not hold the search.
                        let wait;
                        const result=await Promise.race([pm.getZxy(14,tile.x,tile.y),
                            new Promise((_,reject)=>{wait=setTimeout(()=>reject(Error("Tile read timed out")),window.mapTileLimit||10000);})])
                            .finally(()=>clearTimeout(wait));
                        if(!live())return;
                        const bytes=result?.data||new ArrayBuffer(0);
                        if(bytes.byteLength>8388608)throw Error("Large search tile");
                        decode(tile,bytes);
                        try{await save(tile.key,bytes);}catch(_){storageFull=true;}
                    }catch(_){incomplete=true;}
                }
            }
            await Promise.all([worker(),worker(),worker()]);
            if(incomplete){delete archives[theme];return "Partial coverage · Retry when online";}
            return summary;
        }
        window.addEventListener("online",()=>{failed.clear();redraw();});
        function status(){
            if(storageFull)return "Storage full · View only";
            const count=current.filter(t=>ready.has(t.key)).length;
            if(current.some(t=>failed.has(t.key)))return count?"Partial coverage":"Overview only";
            if(count<current.length)return network?"Loading map…":"Reading cache…";
            return count?"Map cached":"";
        }
        function stop(){network=false;current=[];clearTimeout(timer);}
        async function clear(){
            stop();generation++;ready.clear();failed.clear();storageFull=false;
            await store("readwrite",table=>table.clear());
        }
        // Water in the loaded base tiles of the view: springs and drinking water as places, streams as lines.
        function water(project){
            const places=[],waterways=[];
            for(const tile of current){
                if(tile.theme!=="base")continue;
                for(const s of ready.get(tile.key)||[]){
                    if(s.kind==="waterpoint")places.push([s.label,s.cls,...project(...s.points[0])]);
                    else if(s.kind==="river" && s.points.length>1)waterways.push([s.cls||"stream",s.label||"",s.points.map(p=>project(...p))]);
                }
            }
            return {places,waterways};
        }
        return {draw,stop,ready,status,clear,search,water};
    }
    return {create,visible,archive,parse,searchTiles,searchPoints,sections,install,removeSection,ranges,
        elevationPlan,complete,describe,item:permanent};
})();
