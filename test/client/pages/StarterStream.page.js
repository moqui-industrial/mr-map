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
