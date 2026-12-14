// Synthetic map near 0°, 0°. No real place or position.
const field=document.getElementById("field"),get=s=>field.querySelector(s);
const click=act=>{const b=get('[data-act="'+act+'"]');assert.ok(b,"No "+act+" in "+field.textContent.slice(0,200));b.click();};
const scale=111320*Math.cos(0.005*Math.PI/180);
const synthetic={region:{name:"Synthetic hills",bounds:[0,0,0.01,0.01],scale,credits:"Test"},release:"test",
    places:[["Hill Trail","Path",300,400]],land:[],roads:[["path","Hill Trail",[[100,100],[300,100],[300,400],[556,556],[800,700]]]],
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
    if(!get("canvas"))await new Promise(resolve=>{
        const observer=new MutationObserver(()=>{if(get("canvas")){observer.disconnect();resolve();}});
        observer.observe(field,{childList:true,subtree:true});
    });
    window.startupFix?.error?.({code:1});
    const id=await regionFiles.install(new File([JSON.stringify(synthetic)],"hills.json"));
    try{
        click("data");
        await new Promise(resolve=>{
            const look=()=>{const row=[...field.querySelectorAll('[data-act^="region-"]')].find(b=>b.textContent.includes("Synthetic hills"));
                if(row){row.click();resolve();}else setTimeout(look,20);};
            look();
        });
        await new Promise(resolve=>{const look=()=>get("canvas")?.getAttribute("aria-label")?.includes("Synthetic hills")?resolve():setTimeout(look,20);look();});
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
