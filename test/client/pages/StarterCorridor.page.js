// Directions from street tiles along the trip. A synthetic street grid near 0.5°S 20.5°E, no real place.
const field=document.getElementById("field"),get=s=>field.querySelector(s);
const tick=()=>new Promise(requestAnimationFrame);
function waitFor(check,ms=4000){
    if(check())return Promise.resolve();
    return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{watch.disconnect();reject(Error("Still waiting: "+get(".content")?.textContent));},ms);
        const watch=new MutationObserver(()=>{if(check()){clearTimeout(timer);watch.disconnect();resolve();}});
        watch.observe(field,{childList:true,subtree:true,characterData:true});
    });
}
const n=16384,tileY=v=>(1-Math.asinh(Math.tan(v*Math.PI/180))/Math.PI)*n/2,tileX=v=>(v+180)*n/360;
const LAT=-0.5,LON1=20.5,LON2=20.53;
// One long east–west street (one segment ID across tiles, no vertex near the tile edges) and north–south side streets.
function syntheticTiles(){
    const reads=[];
    const PM=class{async getZxy(z,x,y){reads.push([x,y]);return {data:new Uint32Array([x,y]).buffer};}};
    const decode=bytes=>{
        const [x,y]=new Uint32Array(bytes),e=4096,features=[];
        const local=(lat,lon)=>({x:Math.round((tileX(lon)-x)*e),y:Math.round((tileY(lat)-y)*e)});
        const line=(id,name,cls,points)=>features.push({type:2,extent:e,properties:{id,"@name":name,class:cls,subtype:"road"},
            loadGeometry:()=>[points.map(([la,lo])=>local(la,lo))]});
        line("main","Synthetic Avenue","residential",[[LAT,20.49],[LAT,20.54]]);
        for(let k=0;k<5;k++){const lo=20.495+k*.01;line("side"+k,"Side Street "+k,"residential",[[LAT-.01,lo],[LAT,lo],[LAT+.01,lo]]);}
        return {segment:{length:features.length,feature:i=>features[i]}};
    };
    return {reads,PM,decode};
}
test("Build a routing map from the street tiles along a trip, joined across tile edges",async()=>{
    await waitFor(()=>get("canvas"));
    const pm=vectorMaps.PMTiles,decode=vectorMaps.decode,fake=syntheticTiles();
    try{
        vectorMaps.PMTiles=fake.PM;vectorMaps.decode=fake.decode;
        const start=[LAT,LON1],end=[LAT,LON2];
        const tiles=streetStream.corridorTiles(start,end,6);
        const all=(()=>{const w=20.515-3000/111320,e=20.515+3000/111320;return Math.floor(tileX(e))-Math.floor(tileX(w))+1;})();
        assert.ok(tiles.length>=2 && tiles.length<all*all,"corridor "+tiles.length);
        const built=await streetStream.corridor(start,end,{km:6,read:()=>{throw Error("no network");},online:true});
        assert.equal(built.missing,0);
        const pack=built.area.pack;
        pack.places.push(["Start","Route point",10,10]);
        const {project}=localMap.projection(pack.region),api=localMap.index(pack);
        const route=api.route(project(...start),project(...end));
        assert.ok(route && !route.incomplete,"no route across tile edges");
        assert.ok(Math.abs(route.metres-3340)<120,"metres "+route.metres);
        // A second build reads the saved tiles, not the network.
        const before=fake.reads.length;
        await streetStream.corridor(start,end,{km:6,read:()=>{throw Error("no network");},online:false});
        assert.equal(fake.reads.length,before);
    }finally{vectorMaps.PMTiles=pm;vectorMaps.decode=decode;}
});
test("Directions come back without asking to save streets, and a stalled read ends with Retry",async()=>{
    const pm=vectorMaps.PMTiles,decode=vectorMaps.decode,fake=syntheticTiles();
    const geo=Object.getOwnPropertyDescriptor(navigator,"geolocation"),old=window.moquiDesktop;
    const input=get("input");
    const to=(lat=LAT)=>{input.value=lat+", "+LON2;input.dispatchEvent(new Event("input"));get('[data-act="pick0"]').click();get('[data-act="directions"]').click();};
    try{
        vectorMaps.PMTiles=fake.PM;vectorMaps.decode=fake.decode;
        window.moquiDesktop={packages:{overture:()=>{throw Error("not used");}}};
        let from=LAT;
        Object.defineProperty(navigator,"geolocation",{configurable:true,value:{getCurrentPosition(ok){ok({coords:{latitude:from,longitude:LON1,accuracy:5}});}}});
        to();
        await waitFor(()=>get('[data-act="guide"]') || /Could not/.test(get("h2")?.textContent||""));
        assert.ok(!get(".content").textContent.includes("100 MB"));
        assert.ok(get('[data-act="guide"]'),get(".content").textContent);
        // A read that never answers stops at the limit with Retry.
        get('[data-act="clear"]')?.click();
        await streetStream.create(null,()=>{}).clear();
        await regionFiles.list().then(ids=>Promise.all(ids.map(id=>regionFiles.remove(id))));
        localStorage.removeItem("map.active");
        fake.PM.prototype.getZxy=()=>new Promise(()=>{});
        window.mapRouteLimit=300;
        from=-0.7;to(-0.7);
        await waitFor(()=>get("h2")?.textContent==="Could not get directions");
        assert.ok(get('[data-act="retry-walk"]'));
        assert.ok(get(".content").textContent.includes("too long"));
    }finally{
        vectorMaps.PMTiles=pm;vectorMaps.decode=decode;window.moquiDesktop=old;delete window.mapRouteLimit;
        if(geo)Object.defineProperty(navigator,"geolocation",geo);
    }
});
