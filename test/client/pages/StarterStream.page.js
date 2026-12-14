test("Zoom out past the Provo boundary with Trails open and choose a complete section",async()=>{
    const field=document.getElementById("field"),get=s=>field.querySelector(s);
    const click=a=>get('[data-act="'+a+'"]').click(),tick=()=>new Promise(requestAnimationFrame);
    if(!get("canvas"))await new Promise(resolve=>{
        const watch=new MutationObserver(()=>{if(get("canvas")){watch.disconnect();resolve();}});
        watch.observe(field,{childList:true,subtree:true});
    });
    field.style.width="390px";field.style.height="844px";
    await window.startupFix.success({coords:{latitude:40.263542,longitude:-111.673060,accuracy:5}});
    click("find-Trails");await tick();
    const scale=()=>get(".ruler").textContent;
    const initial=scale();
    for(let i=0;i<12;i++)click("minus");
    await tick();
    assert.ok(scale()!==initial && scale().includes("km"),scale());
    assert.equal(get("h2").textContent,"Trails");
    for(let i=0;i<12;i++)click("plus");
    await tick();assert.equal(scale(),initial);
    click("data");click("plan-center");click("size-12");
    assert.ok(get(".content small").textContent.includes("12 × 12 km"));
    click("size-6");assert.ok(get(".content small").textContent.includes("6 × 6 km"));
    click("close");
    assert.ok(!field.classList.contains("planning"));
});
test("Each download includes the full square and addresses near its edge",()=>{
    for(const km of [3,6,12,24]){
        const section=areaDownload.create("Orem",40.29,-111.69,km);
        const projection=localMap.projection(section.pack.region);
        for(const dim of projection.size)assert.ok(Math.abs(dim-km*1000)<1);
        const [w,s,e,n]=section.pack.region.bounds;
        const row={street:"North State Street",number:"58",postal_city:"Orem",country:"US",
            geometry:{coordinates:[e-.0001,n-.0001]},bbox:{xmin:w,ymin:s,xmax:e,ymax:n}};
        section.accept("addresses/address",row);
        assert.equal(localMap.index(section.pack,true).search("58 N State St",[0,0]).length,1);
    }
});
test("Read visible tiles once and reopen the same area from IndexedDB without network",async()=>{
    const original=vectorMaps.PMTiles,decode=vectorMaps.decode;
    let reads=0;
    const bounds=[-111.701,40.282,-111.691,40.292];
    const tiles=streetStream.visible(bounds,390);
    assert.ok(tiles.length>1 && tiles.length<=32);
    const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
    function view(online){
        return new Promise(resolve=>{
            const stream=streetStream.create(()=>{},()=>{
                if(stream.ready.size===tiles.length){stream.stop();resolve();}
            });
            stream.draw(ctx,bounds,390,()=>[0,0],online);
        });
    }
    try{
        vectorMaps.PMTiles=class {async getZxy(){reads++;return {data:new Uint8Array([1,2,3]).buffer};}};
        vectorMaps.decode=()=>({});
        await view(true);
        assert.equal(reads,tiles.length);
        await view(false);
        assert.equal(reads,tiles.length);
    }finally{vectorMaps.PMTiles=original;vectorMaps.decode=decode;}
});
test("Keep generalized street segments, draw rivers as lines and preserve lake islands",()=>{
    const original=vectorMaps.decode;
    const path=[{x:0,y:0},{x:10,y:20},{x:25,y:0}];
    const feature=(type,geometry)=>({type,extent:4096,properties:{},loadGeometry:()=>geometry});
    const layer=(...features)=>({length:features.length,feature:i=>features[i]});
    try{
        vectorMaps.decode=()=>({segment:layer(feature(2,[path])),water:layer(feature(2,[path]),feature(3,[path,path]))});
        const shapes=streetStream.parse(new ArrayBuffer(0),{n:1024,x:194,y:386,z:10});
        assert.ok(shapes.some(s=>s.kind==="road"));
        assert.ok(shapes.some(s=>s.kind==="river"));
        assert.equal(shapes.find(s=>s.kind==="water").holes.length,1);
    }finally{vectorMaps.decode=original;}
});

test("Browse worldwide offline regions and choose one state or both halves",async()=>{
    const field=document.getElementById("field"),get=s=>field.querySelector(s);
    function waitFor(check){
        if(check())return Promise.resolve();
        return new Promise(resolve=>{
            const watcher=new MutationObserver(()=>{if(check()){watcher.disconnect();resolve();}});
            watcher.observe(field,{childList:true,subtree:true});
        });
    }
    get('[data-act="data"]').click();
    const query=get("#region-query");
    query.value="Utah";await query.oninput();
    const row=get("#region-options button");
    assert.ok(row.textContent.includes("United States"));
    row.click();
    await waitFor(()=>get("#region-list"));
    assert.ok(get("#region-list").textContent.includes("North"));
    assert.ok(get("#region-list").textContent.includes("South"));
    Array.from(get("#region-list").children).find(el=>el.textContent.includes("Download all of Utah")).click();
    assert.ok(get("#section-actions"));
    const catalog=await (await fetch("/shell/start/catalog.json")).json();
    assert.ok(catalog.children.length>200);
});
test("Keep downloaded tiles after clearing browsing cache, resume and remove explicitly",async()=>{
    const pm=vectorMaps.PMTiles, decode=vectorMaps.decode;
    let count=0;
    const section={id:"sample",name:"Sample",bounds:[11.2501,43.77,11.25011,43.77001]};
    const control=new AbortController();
    try{
        vectorMaps.PMTiles=class {async getZxy(){count++;return {data:new Uint8Array([1,2,3]).buffer};}};
        vectorMaps.decode=()=>({});
        const read=()=>{throw Error("External request");};
        await streetStream.install(section,read,()=>control.abort(),control.signal);
        const paused=(await streetStream.sections()).find(s=>s.id===section.id);
        assert.ok(paused.done>0 && paused.done<paused.total);
        const saved=await streetStream.install(section,read,()=>{},new AbortController().signal);
        assert.equal(saved.done,saved.total);
        assert.equal(count,saved.total);
        const map=streetStream.create(read,()=>{});
        await map.clear();
        const state=await map.search(section.bounds,"places",()=>[0,0],[0,0,1,1],false,()=>true,()=>{});
        assert.equal(state,"");
        await streetStream.removeSection(section.id);
        assert.ok(!(await streetStream.sections()).some(s=>s.id===section.id));
    }finally{vectorMaps.PMTiles=pm;vectorMaps.decode=decode;}
});
test("Find a complete venue address and do not substitute a different ZIP or street number",()=>{
    const fields=areaDownload.venueAddresses([{freeform:"123 E 400 N",locality:"Lake City",region:"US-UT",country:"US",postcode:"84000"}]);
    const index=localMap.index({places:[["Concert Hall","Address",1,1,fields[0]]]},true);
    assert.equal(index.search("123 East 400 North, Lake City, UT 84000",[1,1]).length,1);
    assert.equal(index.search("123 E 400 N Lake City UT 84001",[1,1]).length,0);
    assert.equal(index.search("124 E 400 N Lake City UT 84000",[1,1]).length,0);
});

test("Drop pins and search for springs without starting a download outside walking coverage",async()=>{
    const field=document.getElementById("field"),get=s=>field.querySelector(s);
    get('.rail [data-act="gps"]').click();
    await window.startupFix.success({coords:{latitude:40.35,longitude:-111.905,accuracy:8}});
    await new Promise(requestAnimationFrame);
    const canvas=get("canvas"),capture=canvas.setPointerCapture;
    const event={pointerId:1,clientX:195,clientY:342};
    canvas.setPointerCapture=()=>{};
    try{canvas.onpointerdown(event);canvas.onpointerup(event);}finally{canvas.setPointerCapture=capture;}
    assert.equal(get("h2").textContent,"Dropped pin");
    assert.ok(!field.classList.contains("planning"));
    const input=get("input");
    input.value="hot springs";
    input.dispatchEvent(new Event("input"));
    const found=()=>get(".content").textContent.includes("Saratoga Hot Springs");
    if(!found())await new Promise(resolve=>{
        const watch=new MutationObserver(()=>{
            if(found()||get(".content").textContent.includes("Zoom in")||get(".content").textContent.includes("Spring index unavailable")){
                watch.disconnect();resolve();
            }
        });
        watch.observe(get(".content"),{childList:true,subtree:true});
    });
    assert.ok(found(),get(".content").textContent);
    assert.ok(!get(".content").textContent.match(/Download|Search online|Search server/));
    get('[data-act="close"]').click();
    get('[data-act="data"]').click();
    assert.equal(get('[data-act="plan-center"]').closest("details").open,false);
    const query=get("#region-query");
    query.value="Tasmania";await query.oninput();
    assert.ok(get("#region-options").textContent.includes("Australia"));
});

test("Find a business outside the visible walking map by name and city with streaming off",async()=>{
    const get=s=>document.querySelector("#field "+s);
    get('[data-act="data"]').click();
    const toggle=get('[data-act="toggle-stream"]');
    if(toggle.textContent.includes("On"))toggle.click();
    assert.equal(localStorage.getItem("map.stream"),"off");
    const input=get("input");
    const search=async(text)=>{
        input.value=text;input.dispatchEvent(new Event("input"));
        await new Promise(resolve=>{
            const watch=new MutationObserver(()=>{
                if(get("#business .item") || /No matches|No matching|Partial offline|No results/.test(get(".content").textContent)){
                    watch.disconnect();resolve();
                }
            });
            watch.observe(get(".content"),{childList:true,subtree:true,characterData:true});
        });
        return get("#business .item")?.textContent||get(".content").textContent;
    };
    const {list,read}=regionFiles;
    regionFiles.list=async()=>["[0,0,1,1]"];
    regionFiles.read=async()=>({name:"Repair shops",raw:JSON.stringify({places:[["Orem Walmart Repairs","Store",1,1]]})});
    let store;
    try{
        store=await search("Walmart orem");
        assert.ok(get("#other").textContent.includes("Repairs"));
        assert.equal(get(".content .item").textContent,store);
    }finally{Object.assign(regionFiles,{list,read});}
    assert.ok(store.includes("Walmart1355 Sandhill Rd, Orem, UT"),store);
    const other=await search("Best Buy in Columbia, MO");
    assert.ok(other.includes("2001 W Worley St, Columbia, MO"),other);
    assert.ok(!get(".content").textContent.includes("Orem"));
    get("#business .item").click();
    assert.equal(get("h2").textContent,"Best Buy");
    assert.ok(!window.requests.some(path=>/walmart|best.buy/i.test(path)));
});
test("Keep city metadata on downloaded businesses and match imported venue addresses",()=>{
    const decode=vectorMaps.decode;
    try{
        const addresses=JSON.stringify([{freeform:"15 Grand Ave",locality:"Lake City",region:"US-UT"}]);
        vectorMaps.decode=()=>({place:{length:1,feature:()=>({type:1,extent:4096,
            properties:{"@name":"Corner Books",addresses},loadGeometry:()=>[[{x:20,y:30}]]})}});
        const rows=streetStream.searchPoints(new ArrayBuffer(0),{x:1,y:1,n:2},"places",()=>[2,2],[0,0,3,3]);
        assert.deepEqual(rows[0].slice(5),["Lake City","UT","15 Grand Ave"]);
        const index=localMap.index({places:rows},true);
        assert.equal(index.search("corner books lake city ut",[0,0]).length,1);
        assert.equal(index.search("corner books other city",[0,0]).length,0);
    }finally{vectorMaps.decode=decode;}
});
test("Offer a separate path endpoint without extending the route to the pin",()=>{
    const graph=localMap.index({places:[],edges:[[0,1,3,"Footway",[[10,10],[450,10]]]]});
    const trip=graph.pathApproach([20,10],[360,90]);
    assert.equal(trip.approach,80);
    assert.deepEqual(trip.line.at(-1),[360,10]);
    assert.equal(graph.pathApproach([20,10],[360,300]),null);
});
test("Find places by partial names, alternate names, ordinals and spelling errors",()=>{
    const site=[0,0,"Third Creek Hot Springs","XX","XX",["Willow Pools"]];
    for(const text of ["third creek hot springs","3rd creek","creek third","thrd creek hot sprngs","willow pools","third cre"]){
        assert.ok(Number.isFinite(localMap.springMatcher(text)(site)),text);
    }
    const map=localMap.index({edges:[],places:[["Harbor Books","Store",1,1],["Creek Trail","Path",5,5],["First Avenue 14","Address",1,5]]});
    for(const [text,name] of [["boosk harbor","Harbor Books"],["harbr books","Harbor Books"],["creeek tral","Creek Trail"]]){
        assert.equal(map.search(text,[0,0])[0]?.name,name);
        assert.equal(map.nearby(text,[0,0],100)[0]?.name,name);
    }
    assert.equal(map.search("14 Frst Avenue",[0,0]).length,0);
});
