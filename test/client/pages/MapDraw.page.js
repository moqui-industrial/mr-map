// Synthetic shapes only. Tile 14/9122/8236 is near 0.99°S 20.4°E.
const Z=14,X=9122,Y=8236;
const read=bytes=>vectorMaps.decode(bytes);
const feature=(type,properties,points)=>({type,extent:4096,properties,loadGeometry:()=>[points.map(([x,y])=>({x,y}))]});
const layer=list=>({length:list.length,feature:i=>list[i]});
test("A written tile reads back: names, classes, numbers, lines and closed areas",()=>{
    const bytes=mapTiles.encode({transportation:[{type:2,rings:[[[0,0],[100,50],[4096,60]]],properties:{class:"primary",ramp:0,name:"Rue Été"}}],
        water:[{type:3,rings:[[[10,10],[500,10],[500,500],[10,500]]],properties:{class:"lake",depth:2.5}}]});
    const layers=read(bytes),road=layers.transportation.feature(0),lake=layers.water.feature(0);
    assert.deepEqual([road.type,road.properties.class,road.properties.ramp,road.properties.name],[2,"primary",0,"Rue Été"]);
    assert.deepEqual(road.loadGeometry()[0].map(p=>[p.x,p.y]),[[0,0],[100,50],[4096,60]]);
    assert.equal(lake.properties.depth,2.5);
    assert.equal(lake.loadGeometry()[0].length,5,"the ring is closed");
});
test("Downloaded tiles draw with the same classes: roads with their number and one-way, parks, water, ranked places",async()=>{
    const decode=vectorMaps.decode,tiles={
        transportation:{segment:layer([feature(2,{class:"motorway","@name":"Coast Freeway",routes:'[{"ref":"15","network":"US:I"}]',access_restrictions:'[{"access_type":"denied","when":{"heading":"backward"}}]'},[[0,100],[4096,100]]),
            feature(2,{class:"footway",subtype:"road"},[[0,200],[900,200]]),feature(2,{subtype:"rail",class:"standard_gauge"},[[0,300],[4096,300]])])},
        base:{land_use:layer([feature(3,{class:"park"},[[0,0],[4096,0],[4096,4096],[0,4096],[0,0]])]),water:layer([feature(3,{class:"lake"},[[0,0],[800,0],[800,800],[0,800],[0,0]])])},
        places:{place:layer([feature(1,{"@name":"Good Cafe",basic_category:"cafe",confidence:.95},[[50,50]]),feature(1,{"@name":"Gone Cafe",basic_category:"cafe",confidence:.95,operating_status:"permanently_closed"},[[60,60]]),
            feature(1,{"@name":"Doubtful Cafe",basic_category:"cafe",confidence:.3},[[70,70]])])}};
    let out;
    try{
        vectorMaps.decode=b=>tiles[new TextDecoder().decode(b)];
        out=await mapTiles.overture(Z,X,Y,async theme=>new TextEncoder().encode(theme));
    }finally{vectorMaps.decode=decode;}
    const layers=read(out),roads=[...Array(layers.transportation.length).keys()].map(i=>layers.transportation.feature(i).properties);
    assert.deepEqual(roads.map(r=>r.class),["motorway","path","rail"]);
    assert.equal(roads[0].oneway,1);
    const name=layers.transportation_name.feature(0).properties;
    assert.deepEqual([name.name,name.ref,name.network],["Coast Freeway","15","us-interstate"]);
    assert.equal(layers.poi.length,1);
    assert.deepEqual([layers.poi.feature(0).properties.name,layers.poi.feature(0).properties.class,layers.poi.feature(0).properties.rank],["Good Cafe","cafe",1]);
    assert.ok(layers.water && layers.park);
});
test("The tile order: the device, then the network when allowed, then the downloaded tiles; an empty answer is marked missing",async()=>{
    const stored=streetStream.stored,save=streetStream.save,kept=new Map(),asked=[];
    let online=true;
    localStorage.setItem("map.tiles.version",JSON.stringify({path:"planet/test",at:Date.now()}));
    const network=mapTiles.encode({water:[{type:3,rings:[[[0,0],[90,0],[90,90]]],properties:{class:"lake"}}]});
    try{
        streetStream.stored=async key=>kept.has(key)?{bytes:kept.get(key)}:undefined;
        streetStream.save=async(key,bytes)=>{kept.set(key,bytes);};
        const tiles=mapTiles.create({read:async url=>{asked.push(url);return {status:200,bytes:network};},online:()=>online,pack:()=>null,degrees:()=>p=>p});
        const first=read(await tiles.load(Z,X,Y));
        assert.ok(first.water && first.earth,"the ground is under the network tile");
        assert.deepEqual(asked,["https://tiles.openfreemap.org/planet/test/14/9122/8236.pbf"]);
        await tiles.load(Z,X,Y);
        assert.equal(asked.length,1,"the second read comes from the device");
        online=false;
        assert.equal((await tiles.load(Z,X+1,Y)).byteLength,0);
        assert.equal(asked.length,1,"no read with Stream map off");
        assert.ok(tiles.missing.has(Z+"/"+(X+1)+"/"+Y));
    }finally{streetStream.stored=stored;streetStream.save=save;localStorage.removeItem("map.tiles.version");}
});
test("Shapes are cut at the tile edge and lines come back in parts",()=>{
    assert.deepEqual(mapTiles.clipLine([[-1000,10],[2000,10],[9000,10]])[0].map(p=>p[0]),[-128,2000,4224]);
    assert.equal(mapTiles.clipLine([[-1000,-1000],[-900,-900]]).length,0);
    assert.ok(mapTiles.clipRing([[-500,-500],[9000,-500],[9000,9000],[-500,9000]]).every(([x,y])=>x>=-128 && x<=4224 && y>=-128 && y<=4224));
});
test("Every look has roads, names and the route above the ground; satellite and terrain add their own layer",()=>{
    for(const look of [{},{dark:true},{type:"satellite"},{type:"terrain"},{details:{traffic:true,cycling:true,"3d":true}}]){
        const style=mapGl.style(look),ids=style.layers.map(l=>l.id);
        assert.equal(new Set(ids).size,ids.length,"layer ids");
        for(const l of style.layers)if(l.source)assert.ok(style.sources[l.source],l.id+" has no source");
        assert.ok(ids.indexOf("route")>ids.indexOf("motorway") && ids.indexOf("name-main")>ids.indexOf("route"),ids.join());
        assert.equal(ids.includes("photo"),look.type==="satellite");assert.equal(ids.includes("hills"),look.type==="terrain");
        assert.equal(ids.includes("traffic"),!!look.details?.traffic);
    }
    assert.notEqual(mapGl.style({}).layers[0].paint["background-color"],mapGl.style({dark:true}).layers[0].paint["background-color"]);
    const icon=mapGl.image("shield|us-interstate|215");
    assert.ok(icon.width>=44 && icon.data.some(v=>v));
});
