// The simple map (plans/ui-simple.md), as in Google Maps: the existing elements do the work. A search bar with a menu,
// search chips, Locate (and SOS) on the side; long-press for a pin; From and To as fields; an ETA bar that opens for
// add stop, share and steps. Synthetic streets near 0.5°S 20.5°E (no real place), fake z14 tiles, synthetic GPS.
const field=document.getElementById("field"),get=s=>field.querySelector(s);
function waitFor(check,ms=6000){
    if(check())return Promise.resolve();
    return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{watch.disconnect();clearInterval(poll);reject(Error("Still waiting: "+get(".content")?.textContent));},ms);
        const done=()=>{if(check()){clearTimeout(timer);watch.disconnect();clearInterval(poll);resolve();}};
        const watch=new MutationObserver(done);
        const poll=setInterval(done,100);
        watch.observe(field,{childList:true,subtree:true,characterData:true});
    });
}
const n=16384,tileY=v=>(1-Math.asinh(Math.tan(v*Math.PI/180))/Math.PI)*n/2,tileX=v=>(v+180)*n/360;
const LAT=-0.5,LON=20.5,D=0.0045;
// A 6 × 6 grid of 500 m blocks: east–west streets, north–south avenues, one faster primary road on the south edge.
function gridTiles(){
    const decode=bytes=>{
        const [x,y]=new Uint32Array(bytes),e=4096,features=[];
        const local=(lat,lon)=>({x:Math.round((tileX(lon)-x)*e),y:Math.round((tileY(lat)-y)*e)});
        const line=(id,name,cls,points)=>features.push({type:2,extent:e,properties:{id,"@name":name,class:cls,subtype:"road"},
            loadGeometry:()=>[points.map(([la,lo])=>local(la,lo))]});
        for(let i=0;i<=5;i++){
            // A vertex at every crossing: streets meet there, as Overture connectors do.
            line("st"+i,"Street "+i,i===0?"primary":"residential",[0,1,2,3,4,5].map(j=>[LAT-i*D,LON+j*D]));
            line("av"+i,"Avenue "+i,"residential",[0,1,2,3,4,5].map(j=>[LAT-j*D,LON+i*D]));
        }
        // One place, a fuel station at the far corner of the grid.
        const pt=local(LAT-4*D,LON+4*D),places=[{type:1,extent:e,properties:{"@name":"Synthetic Fuel","basic_category":"gas_station"},loadGeometry:()=>[[pt]]}];
        const inTile=pt.x>=0 && pt.y>=0 && pt.x<=e && pt.y<=e;
        return {segment:{length:features.length,feature:i=>features[i]},place:{length:inTile?1:0,feature:i=>places[i]}};
    };
    const PM=class{async getZxy(z,x,y){return {data:new Uint32Array([x,y]).buffer};}};
    return {PM,decode};
}
let fixes=null;
const geo={getCurrentPosition(ok){ok({coords:{latitude:LAT,longitude:LON,accuracy:5}});},
    watchPosition(ok){fixes=ok;return 7;},clearWatch(){fixes=null;}};
const fix=(lat,lon,speed,heading,t)=>fixes?.({coords:{latitude:lat,longitude:lon,accuracy:5,speed,heading},timestamp:t});

// checkVisibility: also false inside a closed <details> (its content is hidden, not removed).
const visible=el=>!!el && (el.checkVisibility?el.checkVisibility():el.getClientRects().length>0);
const shown=sel=>[...field.querySelectorAll(sel)].filter(visible);
test("The map: one search bar with a menu, chips that only search, and only Locate (and SOS) on the side",async()=>{
    await waitFor(()=>get("canvas"));
    const fake=gridTiles();
    vectorMaps.PMTiles=fake.PM;vectorMaps.decode=fake.decode;
    window.moquiDesktop={packages:{overture:()=>{throw Error("not used");}}};
    Object.defineProperty(navigator,"geolocation",{configurable:true,value:geo});
    get('[data-act="close"]')?.click();
    const rail=[...field.querySelectorAll(".rail [data-act]")].map(b=>b.dataset.act);
    assert.ok(rail.length<=3 && rail.includes("gps") && rail.every(a=>["gps","go","sos-open"].includes(a)),rail.join());
    for(const b of field.querySelectorAll(".chips [data-act]"))assert.ok(b.dataset.act.startsWith("find-"),b.dataset.act);
    // The menu is closed: none of its tools show, and every tool is in it.
    const menu=get(".app-menu");
    assert.ok(!menu.open,"menu open");assert.ok(!visible(menu.querySelector(".menu-items")),"menu items show");
    for(const act of ["data","settings","hike","track","compass","account"])assert.ok(menu.querySelector('[data-act="'+act+'"]'),act);
    menu.open=true;
    assert.ok(visible(menu.querySelector('[data-act="settings"]')),"settings hidden in the open menu");
    // A menu item opens its sheet and closes the menu.
    menu.querySelector('[data-act="settings"]').click();
    assert.equal(get("h2").textContent,"Settings");
    assert.ok(!menu.open,"menu stays open");
    // The idle sheet has no buttons of its own.
    get('[data-act="close"]')?.click();
    assert.equal(shown(".content .actions button").length,0,get(".content").textContent);
});
test("Settings take a typed endpoint in the sheet: no prompt(), which does nothing on Android",async()=>{
    const real=window.prompt;
    window.prompt=()=>{throw Error("prompt() must not be used");};
    try{
        get('.app-menu [data-act="settings"]').click();
        // Settings has a short list of groups; the endpoints are in one of them.
        assert.ok(shown(".content [data-act]").length<=8,shown(".content [data-act]").length);
        get('[data-act="set-services"]').click();
        get('[data-act="speed-provider"]').click();
        assert.equal(get("h2").textContent,"Traffic endpoint");
        const input=get("#provider-url");
        input.value="http://insecure.example";get('[data-act="provider-save"]').click();
        assert.equal(localStorage.getItem("map.speedProvider"),null,"no plain http");
        input.value="https://traffic.example/v1";get('[data-act="provider-save"]').click();
        assert.equal(localStorage.getItem("map.speedProvider"),"https://traffic.example/v1");
        assert.equal(get("h2").textContent,"Search and traffic services");
        assert.ok(get('[data-act="speed-provider"]').textContent.includes("Configured"));
        get('[data-act="speed-provider"]').click();
        get("#provider-url").value="";get('[data-act="provider-save"]').click();
        assert.equal(localStorage.getItem("map.speedProvider"),null);
    }finally{window.prompt=real;}
});
test("A long press drops a pin; a tap on the empty map closes the card",async()=>{
    get('[data-act="close"]')?.click();
    const canvas=get("canvas"),capture=canvas.setPointerCapture;
    canvas.setPointerCapture=()=>{};
    try{
        const x=canvas.clientWidth*.3,y=canvas.clientHeight*.3;
        canvas.dispatchEvent(new MouseEvent("contextmenu",{clientX:x,clientY:y,cancelable:true,bubbles:true}));
        assert.equal(get("h2").textContent,"Dropped pin");
        assert.ok(get('[data-act="directions"]'));
        assert.ok(!get('[data-act="route-from"]'),"From is chosen in the directions sheet");
        // One primary action on the card, as in Google Maps: Directions (Start is in the directions sheet).
        assert.ok(!get('[data-act="drive-start"]'),"the card has a second Start");
        for(const type of ["pointerdown","pointerup"])canvas.dispatchEvent(new PointerEvent(type,{pointerId:3,clientX:x+40,clientY:y+60}));
        assert.notEqual(get("h2").textContent,"Dropped pin");
        // The map's own sheet has a plain title, never "Route map + 1 joined".
        assert.equal(get("h2").textContent,"Explore");
        assert.ok(!/joined|\+ \d/.test(get(".content small").textContent),get(".content small").textContent);
    }finally{canvas.setPointerCapture=capture;}
});
test("Directions: From and To are the fields, Add stop sits under them, avoid options fold away; Start and Steps only",async()=>{
    get('[data-act="close"]')?.click();
    const input=get("input");
    input.value=(LAT-5*D)+", "+(LON+5*D);input.dispatchEvent(new Event("input"));
    get('[data-act="pick0"]').click();
    get('[data-act="directions"]').click();
    await waitFor(()=>get('[data-act="guide"]'));
    assert.deepEqual(shown(".content .actions button").map(b=>b.dataset.act),["guide","trip-stop","steps","step-view"]);
    for(const act of ["trip-from","trip-to","trip-stop","trip-swap"])assert.ok(visible(get('[data-act="'+act+'"]')),act);
    assert.ok(visible(get('[data-act="avoid-tolls"]')),"the options are chips under the modes");
    // Tap From: the destination stays and the sheet asks for a start.
    get('[data-act="trip-from"]').click();
    assert.equal(get("h2").textContent,"Choose a starting point",get(".content").textContent);
    get('[data-act="route-gps"]').click();
    await waitFor(()=>get('[data-act="guide"]'));
});
test("Drive: the bar shows the time and Exit; tap it for add stop, steps and the overview; arrival names the place, not numbers",async()=>{
    get('[data-act="close"]')?.click();
    const input=get("input");
    // The destination is given as coordinates at the fuel station.
    input.value=(LAT-4*D)+", "+(LON+4*D);input.dispatchEvent(new Event("input"));
    get('[data-act="pick0"]').click();
    get('[data-act="directions"]').click();
    await waitFor(()=>get('[data-act="guide"]'));
    get('[data-act="guide"]').click();
    await waitFor(()=>fixes && get(".nav-banner.drive"));
    fix(LAT,LON,12,90,Date.now());
    await waitFor(()=>get(".eta-row"));
    assert.deepEqual(shown(".panel button[data-act]").map(b=>b.dataset.act),["overview","stop-guide"],"the route overview and Exit beside the time");
    assert.ok(!get('.content .rowline [data-act="close"]'),"no second close button");
    const rail=[...field.querySelectorAll(".drive-rail [data-act]")].map(b=>b.dataset.act);
    assert.ok(rail.includes("along") && rail.includes("mute") && !rail.includes("overview"),rail.join());
    get(".eta-row").click();
    for(const act of ["along","steps","drive-settings"])assert.ok(visible(get('.eta-more [data-act="'+act+'"]')),act);
    get(".eta-row").click();
    assert.ok(!visible(get('.eta-more [data-act="steps"]')));
    // Drive to the end: east along Street 0, then south on Avenue 4.
    const t0=Date.now(),east=4*D*111320,south=4*D*111110;
    let t=1;
    for(;t*15<=east;t++)fix(LAT,LON+15*t/111320,15,90,t0+t*1000);
    for(let s=0;s<=south+30;s+=15,t++)fix(LAT-Math.min(south,s)/111110,LON+4*D,15,180,t0+t*1000);
    await waitFor(()=>get("h2")?.textContent==="You have arrived");
    await waitFor(()=>get(".content small").textContent.startsWith("Synthetic Fuel"));
    assert.ok(!/\d+\.\d+, /.test(get(".content small").textContent),get(".content small").textContent);
    assert.deepEqual(shown(".content .actions button").map(b=>b.dataset.act),["arrive-parking","clear"]);
});
test("A drive that starts off the road (a parking lot) says Head to the route, not Rerouting",async()=>{
    get('[data-act="close"]')?.click();
    const input=get("input");
    input.value=(LAT-2*D)+", "+(LON+3*D);input.dispatchEvent(new Event("input"));
    get('[data-act="pick0"]').click();
    get('[data-act="directions"]').click();
    await waitFor(()=>get('[data-act="guide"]'));
    const logs=[],observer=window.onDriveEvent;
    window.onDriveEvent=e=>logs.push(e);
    try{
        get('[data-act="guide"]').click();
        await waitFor(()=>fixes && get(".nav-banner.drive"));
        // 60 m north of the street, then onto it.
        const t0=Date.now();
        for(let i=0;i<4;i++)fix(LAT+60/111110,LON+i*2/111320,1,90,t0+i*1000);
        assert.ok(!logs.some(e=>e.type==="reroute"),"no reroute before the car reaches the route");
        assert.ok(!get(".notice").textContent.includes("Rerouting"),get(".notice").textContent);
        for(let i=0;i<6;i++)fix(LAT,LON+(10+i*15)/111320,15,90,t0+(5+i)*1000);
        assert.ok(!logs.some(e=>e.type==="reroute"));
    }finally{window.onDriveEvent=observer;get('[data-act="stop-guide"]')?.click();}
});
