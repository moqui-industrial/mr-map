// Synthetic map near 0°, 0°. No real place or position.
const field=document.getElementById("field"),get=s=>field.querySelector(s);
const click=act=>{const b=get('[data-act="'+act+'"]');assert.ok(b,"No "+act+" in "+field.textContent.slice(0,200));b.click();};
const scale=111320*Math.cos(0.005*Math.PI/180);
const synthetic={region:{name:"Synthetic hills",bounds:[0,0,0.01,0.01],scale,credits:"Test"},release:"test",
    places:[["Hill Trail","Path",300,400],["Spring","spring",320,420],["Clear Lake","lake",700,300]],
    waterways:[["seasonal stream","",[[0,500],[1000,500]]]],land:[["water",[[650,250],[750,250],[750,350],[650,350]]]],roads:[["path","Hill Trail",[[100,100],[300,100],[300,400],[556,556],[800,700]]]],
    edges:[[0,1,3,"Low Trail",[[100,100],[300,100]],["path","",""]],[1,2,3,"Hill Trail",[[300,100],[300,400]],["path","","dirt"]],
        [2,3,3,"Ridge Trail",[[300,400],[556,556]],["track","",""]],[3,4,3,"Ridge Trail",[[556,556],[800,700]],["track","",""]]]};
const {degrees}=localMap.projection(synthetic.region);
function tap(points){
    const canvas=get("canvas"),capture=canvas.setPointerCapture;
    try{
        canvas.setPointerCapture=()=>{};
        for(const [type,x,y] of points)canvas.dispatchEvent(new PointerEvent(type,{pointerId:1,clientX:x,clientY:y}));
    }finally{canvas.setPointerCapture=capture;}
}
const saved=()=>JSON.parse(localStorage.getItem("map.plan.v1")).points;
async function openSynthetic(){
    if(!get("canvas"))await new Promise(resolve=>{
        const observer=new MutationObserver(()=>{if(get("canvas")){observer.disconnect();resolve();}});
        observer.observe(field,{childList:true,subtree:true});
    });
    window.startupFix?.error?.({code:1});
    const id=await regionFiles.install(new File([JSON.stringify(synthetic)],"hills.json"));
    click("data");
    await new Promise(resolve=>{
        const look=()=>{const row=[...field.querySelectorAll('[data-act^="region-"]')].find(b=>b.textContent.includes("Synthetic hills"));
            if(row){row.click();resolve();}else setTimeout(look,20);};
        look();
    });
    await new Promise(resolve=>{const look=()=>get("canvas")?.getAttribute("aria-label")?.includes("Synthetic hills")?resolve():setTimeout(look,20);look();});
    return id;
}

test("Time and climb follow Tobler with heights and Naismith on flat ground",()=>{
    const line=[[0,0],[1000,0]];
    const flat=hikePlan.metrics(line,null);
    assert.equal(Math.round(flat.metres),1000);
    assert.equal(Math.round(flat.seconds),720);
    assert.equal(flat.ascent,null);
    // 100 m of steady climb over 1 km: Tobler gives about 3.4 km/h.
    const up=hikePlan.metrics(line,p=>p[0]/10);
    assert.ok(Math.abs(up.ascent-100)<=5,String(up.ascent));
    assert.equal(up.descent,0);
    assert.ok(up.seconds>1000 && up.seconds<1100,String(up.seconds));
    assert.equal(Math.round(up.naismith),720+600);
    // Noise under 5 m does not count as climbing.
    const noisy=hikePlan.metrics(line,p=>Math.round(p[0]/25)%2*3);
    assert.equal(noisy.ascent,0);
    assert.equal(hikePlan.duration(4000),"1 h 07 min");
});

test("Plan a hike with via points, move a point, keep the plan after a restart and use it as a route",async()=>{
    const id=await openSynthetic();
    try{
        // A plan saved before a restart.
        localStorage.setItem("map.plan.v1",JSON.stringify({points:[degrees([100,100]),degrees([300,100])]}));
        click("hike");
        assert.equal(get("h2").textContent,"Plan a hike");
        assert.ok(/^200 m · 2 min · Climb unknown$/.test(get(".content small").textContent),get(".content small").textContent);
        assert.ok(get('[data-act="hike-start"]'));
        // The plan is fitted to the view: Low Trail runs 6% of the height above the map centre. Tap it to add a point.
        await new Promise(requestAnimationFrame);
        const x=field.clientWidth/2,y=field.clientHeight*.38;
        tap([["pointerdown",x,y],["pointerup",x,y]]);
        assert.equal(saved().length,3);
        assert.ok(get(".content small").textContent.startsWith("300 m"),get(".content small").textContent);
        // Drag the new point east along the trail.
        await new Promise(requestAnimationFrame);
        const before=saved()[2];
        tap([["pointerdown",x,y],["pointermove",x+40,y+20],["pointerup",x+40,y+20]]);
        assert.equal(saved().length,3);
        assert.ok(saved()[2][1]>before[1],"Point did not move east");
        click("hike-undo");
        assert.equal(saved().length,2);
        click("hike-reverse");
        assert.ok(Math.abs(saved()[0][1]-degrees([300,100])[1])<1e-6);
        click("hike-start");
        assert.ok(get('[data-act="guide"]'),get(".panel").textContent);
        assert.ok(get(".content").textContent.includes("Planned hike"));
    }finally{
        localStorage.removeItem("map.plan.v1");
        await regionFiles.remove(id);
    }
});

test("Search water by category with spelling errors and find the nearest point of a stream",()=>{
    const api=localMap.index(synthetic);
    const names=q=>api.nearby(q,[300,400],Number.MAX_VALUE).map(p=>p.name+"|"+p.kind);
    for(const q of ["water","watr","water near me","nearest water"]){
        const hits=names(q);
        assert.ok(hits.includes("Spring|spring") && hits.includes("Clear Lake|lake") && hits.includes("Seasonal stream|Seasonal stream"),q+": "+hits);
    }
    assert.deepEqual(names("sprng"),["Spring|spring"]);
    assert.deepEqual(names("springs"),["Spring|spring"]);
    assert.deepEqual(names("lakes"),["Clear Lake|lake"]);
    const stream=api.nearby("streem",[300,400],Number.MAX_VALUE);
    assert.equal(stream.length,1);
    assert.deepEqual(stream[0].point,[300,500]);
    assert.equal(Math.round(stream[0].gap),100);
    assert.equal(api.nearby("drinking watr",[300,400],Number.MAX_VALUE).length,0);
    assert.equal(localMap.category("drinkng water").title,"Drinking water");
    assert.equal(localMap.category("hot springs").title,"Hot springs");
});

test("The Water chip lists springs and streams and the place card says what is not known",async()=>{
    const id=await openSynthetic();
    try{
        click("find-Water");
        assert.equal(get("h2").textContent,"Water");
        const rows=[...field.querySelectorAll(".item")].map(r=>r.textContent);
        assert.ok(rows.some(r=>r.includes("Spring")) && rows.some(r=>r.includes("Seasonal stream")),rows.join(" / "));
        [...field.querySelectorAll(".item")].find(r=>r.textContent.includes("Seasonal stream")).click();
        const text=get(".content").textContent;
        assert.ok(text.includes("Seasonal: it can be dry.") && text.includes("Treat or filter"),text);
        click("close");
    }finally{await regionFiles.remove(id);}
});

test("A downloaded section keeps springs, drinking water, streams and clipped lakes and drops the ocean",()=>{
    const area=areaDownload.create("Water",40,-111);
    const [w,s,e,n]=area.pack.region.bounds;
    const row=(type,coordinates,extra)=>{
        const flat=type==="Point"?[coordinates]:type==="LineString"?coordinates:coordinates.flat();
        return {geometry:{type,coordinates},bbox:{xmin:Math.min(...flat.map(c=>c[0])),xmax:Math.max(...flat.map(c=>c[0])),
            ymin:Math.min(...flat.map(c=>c[1])),ymax:Math.max(...flat.map(c=>c[1]))},...extra};
    };
    area.accept("transportation/segment",{class:"path",subtype:"road",names:{primary:"Lake Trail"},geometry:{type:"LineString",
        coordinates:[[-111.003,40],[-111.002,40]]},bbox:{xmin:-111.003,xmax:-111.002,ymin:40,ymax:40},
        connectors:[{connector_id:"a",at:0},{connector_id:"b",at:1}]});
    area.accept("base/water",row("Point",[-111.001,40.001],{subtype:"spring",class:"spring",names:null}));
    area.accept("base/infrastructure",row("Point",[-111.002,40.001],{subtype:"water",class:"drinking_water",names:null}));
    area.accept("base/infrastructure",row("Point",[-111.002,40.002],{subtype:"pedestrian",class:"bench",names:null}));
    area.accept("base/water",row("LineString",[[w-.01,40.003],[w+.002,40.003],[w+.004,40.003]],{subtype:"stream",class:"stream",is_intermittent:true,names:{primary:"Dry Creek"}}));
    area.accept("base/water",row("Polygon",[[[e-.002,s+.002],[e+.05,s+.002],[e+.05,s+.004],[e-.002,s+.004],[e-.002,s+.002]]],{subtype:"lake",class:"lake",names:{primary:"Long Lake"}}));
    area.accept("base/water",row("Polygon",[[[w-1,s-1],[e+1,s-1],[e+1,s+.001],[w-1,s+.001],[w-1,s-1]]],{subtype:"ocean",class:"ocean",names:{primary:"Ocean"}}));
    const pack=area.finish();
    const kinds=pack.places.map(p=>p[0]+"|"+p[1]);
    for(const k of ["Spring|spring","Drinking water|drinking water","Dry Creek|seasonal stream","Long Lake|lake"])assert.ok(kinds.includes(k),k+" in "+kinds);
    assert.ok(!kinds.some(k=>k.startsWith("Ocean") || k.includes("bench")));
    assert.equal(pack.waterways.length,1);
    assert.equal(pack.waterways[0][0],"seasonal stream");
    const lake=pack.land.find(l=>l[0]==="water");
    const {size}=localMap.projection(pack.region);
    assert.ok(lake[1].every(([x])=>x<=size[0]+.1),"Lake not clipped");
    assert.equal(pack.land.filter(l=>l[0]==="water").length,1);
    regionFiles.validate(pack);
});
