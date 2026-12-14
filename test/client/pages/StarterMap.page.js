test("Start offline, find an address and walk to a café on the real Florence street graph",async ()=>{
    const field=document.getElementById("field");
    const get=s=>field.querySelector(s);
    if(!get("canvas")) await new Promise(resolve=>{
        const observer=new MutationObserver(()=>{if(get("canvas")||get("button")){observer.disconnect();resolve();}});
        observer.observe(field,{childList:true,subtree:true});
    });
    assert.ok(get("canvas"),field.textContent);
    field.style.width="390px"; field.style.height="844px";
    window.dispatchEvent(new Event("resize"));
    await new Promise(requestAnimationFrame);
    const find=q=>{get("input").value=q;get("input").dispatchEvent(new Event("input"));};
    const click=act=>get('[data-act="'+act+'"]').click();
    assert.ok(get("canvas").width>=390);
    assert.ok(get("nav").getBoundingClientRect().right<=390);
    find("Via dei Fossi 51, Firenze");
    assert.ok(get(".item").textContent.toLowerCase().includes("via dei fossi 51"));
    click("pick0");click("start");find("Caffè Gilli");
    assert.ok(get(".item").textContent.includes("Gilli"));
    click("pick0");click("walk");
    assert.ok(get('[data-act="steps"]'),field.textContent);
    click("steps");
    assert.ok(field.querySelectorAll(".item").length>1);
    assert.deepEqual(window.requests,["/shell/start/florence.json"]);
});
test("A one-way walk cannot be reversed or extended outside coverage",()=>{
    const api=localMap.index({places:[],edges:[[0,1,1,"A",[[100,100],[200,100]]]]});
    assert.equal(api.route([100,100],[200,100]).metres,100);
    assert.equal(api.route([200,100],[100,100]),null);
    assert.equal(api.route([-5,100],[200,100]),null);
});
test("A downloaded map keeps its own projection, non-Latin search and saved file",async ()=>{
    const region={name:"東京",bounds:[139.7,35.6,139.71,35.61],scale:111320*Math.cos(35.605*Math.PI/180),credits:"Test map"};
    const pack={release:"test",region,places:[["東京駅","Station",100,100]],land:[],roads:[],
        edges:[[0,1,3,"通り",[[100,100],[300,100]]]]};
    const api=localMap.index(pack), projection=localMap.projection(region);
    const point=api.search("東京",[0,0])[0].point;
    assert.deepEqual(point,[100,100]);
    assert.equal(api.route(point,[300,100]).metres,200);
    assert.ok(projection.inside(projection.project(35.605,139.705)));
    assert.ok(!projection.inside(projection.project(43.77,11.25)));
    const file=()=>new File([JSON.stringify(pack)],"area.json");
    const id=await regionFiles.install(file());
    try{
        assert.ok((await regionFiles.list()).includes(id));
        pack.edges[0][2]=8;
        let rejected=false;
        try {await regionFiles.install(file());}catch(_){rejected=true;}
        assert.ok(rejected);
        assert.equal(JSON.parse((await regionFiles.read(id)).raw).edges[0][2],3);
    }finally{await regionFiles.remove(id);}
    assert.ok(!(await regionFiles.list()).includes(id));
});
for (const [area,road,start,end,min] of [
    ["utah","Cottonwood Lane",[1783.5,764],[1732.7,109.7],650],
    ["utah","Provo River Parkway",[2303,499.9],[1768.5,2831.3],2390],
    ["missouri","West Stewart Road",[1800.4,553.3],[609.8,413.4],1190],
    ["missouri","MKT Trail",[2294.3,176.9],[1013.9,1510.3],1840]
]) test("Walk both directions on "+road+" in "+area,async()=>{
    const raw=await (await loadAsset("/files/component/mr-map/android/offline/"+area+"-walk.json")).text();
    const file=new File([raw],area+".json",{type:"application/json"});
    const id=await regionFiles.install(file);
    try {
        const pack=JSON.parse((await regionFiles.read(id)).raw);
        const api=localMap.index(pack);
        const projection=localMap.projection(pack.region);
        assert.ok(api.search(road,start).some(p=>p.name===road));
        for(const [a,b] of [[start,end],[end,start]]){
            const trip=api.route(a,b);
            assert.ok(trip,"No path on "+road);
            assert.ok(trip.steps.some(step=>step.name===road),JSON.stringify(trip.steps));
            assert.ok(trip.line.every(projection.inside));
            assert.ok(trip.startGap<1 && trip.endGap<1,JSON.stringify([trip.startGap,trip.endGap]));
            assert.ok(trip.metres>=min && trip.metres<min*1.8, String(trip.metres));
            console.info(road,trip.metres,trip.steps.map(s=>s.name));
        }
    }finally{await regionFiles.remove(id);}
});
test("Guide a left turn once and distinguish loss of GPS from a missed turn",()=>{
    const api=localMap.index({places:[],edges:[
        [0,1,3,"One",[[100,100],[200,100]]],
        [1,2,3,"Two",[[200,100],[200,0]]]
    ]});
    const route=api.route([100,100],[200,0]);
    assert.equal(route.steps[1].cue,"left");
    assert.equal(api.route([200,0],[100,100]).steps[1].cue,"right");
    const track=walkGuide.tracker(route);
    assert.equal(track([120,100],80).status,"pause");
    assert.equal(track([150,100],4).status,"ahead");
    assert.equal(track([160,100],4).status,"on");
    assert.equal(track([195,100],4).status,"turn");
    assert.equal(track([200,98],4).status,"on");
    assert.equal(track([200,5],4).status,"end");
    const missed=walkGuide.tracker(route);
    for(const state of ["uncertain","uncertain","lost"])assert.equal(missed([100,200],5).status,state);
});
test("Decode the offline voice bank and check every cue",async()=>{
    const clips=await (await loadAsset("/files/component/mr-map/android/offline/voice.json")).json();
    const ctx=new OfflineAudioContext(1,22050,22050);
    for(const key of ["start","ahead","left","right","slightLeft","slightRight","back","straight","end","pause","lost","reroute"]){
        const audio=await ctx.decodeAudioData(Uint8Array.from(atob(clips[key]),c=>c.charCodeAt(0)).buffer);
        assert.ok(audio.duration>0.25 && audio.getChannelData(0).some(n=>Math.abs(n)>0.05),key);
    }
});
test("A used destination stays in history until cleared. Online search requires an explicit action",async()=>{
    const field=document.getElementById("field");
    const get=s=>field.querySelector(s);
    const click=key=>get('[data-act="'+key+'"]').click();
    const storageKey="map.device.pins.v1.destinations";
    const oldHost=window.moquiDesktop,oldMoqui=window.moqui,oldConfirm=window.confirm;
    try{
        click("explore");
        const clear=get('[data-act="clear"]');
        if(clear)clear.click();
        const find=q=>{get("input").value=q;get("input").dispatchEvent(new Event("input"));};
        find("Via dei Fossi 51");click("pick0");click("start");find("Caffè Gilli");click("pick0");click("walk");
        click("saved");click("history");
        assert.ok(get(".item").textContent.includes("Gilli"));
        window.confirm=()=>true;
        click("erase");
        assert.equal(localStorage.getItem(storageKey),null);
        click("close");
        let calls=0;
        window.moquiDesktop={state:async()=>({signedIn:true})};
        window.moqui={request:async(path,options)=>{
            calls++;
            assert.equal(path,"/apps/maps/Browse/search");
            assert.equal(options.params.q,"Example address");
            return {json:{results:[{kind:"geocoder",label:"Example address result",lat:43.77,lon:11.25}]}};
        }};
        const input=get("input");
        input.value="Example address";input.dispatchEvent(new Event("input"));
        assert.equal(calls,0);
        click("online");
        await new Promise(requestAnimationFrame);
        assert.equal(calls,1);
        assert.ok(get(".item").textContent.includes("Example address result"));
    }finally{
        window.moquiDesktop=oldHost;window.moqui=oldMoqui;window.confirm=oldConfirm;
    }
});
test("Find Utah and Missouri house numbers from the bundled offline data",async()=>{
    for(const [state,query,label] of [
        ["utah","3199 North Cottonwood Lane","North Cottonwood Lane 3199"],
        ["missouri","715 West Stewart Rd","West Stewart Road 715"]
    ]){
        const pack=await (await loadAsset("/files/component/mr-map/android/offline/"+state+"-walk.json")).json();
        const api=localMap.index(pack);
        const match=api.search(query,[1000,1000])[0];
        assert.equal(match.kind,"Address");
        assert.equal(match.name,label);
        assert.ok(localMap.projection(pack.region).inside(match.point));
        assert.equal(api.search("999999999 "+query,[1000,1000]).length,0);
    }
});
