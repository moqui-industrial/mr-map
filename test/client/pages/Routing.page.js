// Routing: A* gives Dijkstra's answer with fewer nodes, the trip tile choice finds a freeway far from the straight
// line, a car is not held by a truck's size rule, junctions cost time, and a path end the tiles cut short is joined.
// Synthetic roads near 0°, 0°: no real place.
const project=(lat,lon)=>[lon*111320,-lat*111110],degrees=([x,y])=>[-y/111110,x/111320],at=p=>project(...p);
const piece=(id,props,...pts)=>({props:{id,subtype:"road",...props},keys:pts.map(p=>p.join(":")),coords:pts.map(([lat,lon])=>[lon,lat])});
// A pseudo-random grid (fixed seed): 12 × 12 nodes 400 m apart with mixed road classes and some one-way streets.
function randomGrid(seed){
    let s=seed;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
    const d=0.0036,classes=["residential","tertiary","secondary","primary","residential","unclassified"],pieces=[];
    for(let i=0;i<12;i++)for(let j=0;j<11;j++){
        const one=rnd()<.15?[{access_type:"denied",when:{heading:"backward"}}]:undefined;
        pieces.push(piece("h"+i+"-"+j,{class:classes[Math.floor(rnd()*6)],"@name":"Row "+i,access_restrictions:one&&JSON.stringify(one)},[i*d,j*d],[i*d,(j+1)*d]));
        pieces.push(piece("v"+j+"-"+i,{class:classes[Math.floor(rnd()*6)],"@name":"Column "+j},[j*d,i*d],[(j+1)*d,i*d]));
    }
    return {d,graph:modeRouter.build(pieces,project)};
}
test("A* gives the same route time as Dijkstra on random grids, and visits fewer nodes",()=>{
    let fewer=0,pairs=0;
    for(const seed of [7,42,99]){
        const {d,graph}=randomGrid(seed);
        for(const [a,b] of [[[0,0],[11*d,11*d]],[[3*d,0],[8*d,11*d]],[[11*d,2*d],[0,9*d]]]){
            const fast=modeRouter.route(graph,"drive",at(a),at(b)),plain=modeRouter.route(graph,"drive",at(a),at(b),{heuristic:false});
            assert.ok(fast && plain,"route "+seed);
            assert.ok(Math.abs(fast.seconds-plain.seconds)<1e-6,seed+": A* "+fast.seconds+" s, Dijkstra "+plain.seconds+" s");
            assert.ok(fast.visited<=plain.visited,seed+": visited "+fast.visited+" > "+plain.visited);
            if(fast.visited<plain.visited)fewer++;
            pairs++;
        }
    }
    assert.ok(fewer>=pairs/2,"A* visited fewer nodes on "+fewer+" of "+pairs);
});
// A synthetic tile source for streetStream.trip: roads of horizontal and vertical segments, cut at the z14 tile edges
// with a shared "e:" key, as segmentPieces cuts the real tiles.
function tileSource(roads,log){
    const n=16384,lonOf=x=>x/n*360-180,latOf=y=>Math.atan(Math.sinh(Math.PI*(1-2*y/n)))*180/Math.PI;
    return async(tiles,keep)=>{
        const out=new Map();
        for(const t of tiles){
            log.add(t.key);
            const west=lonOf(t.x),east=lonOf(t.x+1),north=latOf(t.y),south=latOf(t.y+1),pieces=[];
            for(const r of roads){
                if(keep && !keep(r.props))continue;
                for(let i=1;i<r.points.length;i++){
                    let [la1,lo1]=r.points[i-1],[la2,lo2]=r.points[i];
                    const flip=la1===la2?lo1>lo2:la1>la2;
                    if(flip)[la1,lo1,la2,lo2]=[la2,lo2,la1,lo1];
                    const pts=[];
                    if(la1===la2){
                        if(la1<south || la1>=north || lo2<=west || lo1>=east)continue;
                        const a=Math.max(lo1,west),b=Math.min(lo2,east);
                        pts.push([la1,a,a===west && a!==lo1],[la1,b,b===east && b!==lo2]);
                    }else{
                        if(lo1<west || lo1>=east || la2<=south || la1>=north)continue;
                        const a=Math.max(la1,south),b=Math.min(la2,north);
                        pts.push([a,lo1,a===south && a!==la1],[b,lo1,b===north && b!==la2]);
                    }
                    if(flip)pts.reverse();
                    const key=([la,lo,edge])=>(edge?"e:"+r.props.id+":":"")+la.toFixed(7)+":"+lo.toFixed(7);
                    pieces.push({props:r.props,keys:pts.map(key),coords:pts.map(([la,lo])=>[lo,la])});
                }
            }
            out.set(t.key,{tile:t,pieces,read:true});
        }
        return out;
    };
}
test("A drive takes a freeway 8 km from the straight line, which a straight band of tiles leaves out, and reads few tiles",async()=>{
    // From (0, 0) to (0, 0.45°), 50 km east. A trunk road on the straight line has a main road crossing every 450 m
    // (a signal each); a motorway 0.07° (7.8 km) north has no junctions; primary roads join both at the ends.
    const roads=[],lat=0.07,cross=0.004;
    const trunk=[[0,0]];
    for(let lo=cross;lo<0.45;lo+=cross){trunk.push([0,lo]);roads.push({props:{id:"x"+roads.length,class:"primary","@name":"Cross "+roads.length},points:[[-0.002,lo],[0,lo],[0.002,lo]]});}
    trunk.push([0,0.45]);
    roads.push({props:{id:"trunk",class:"trunk","@name":"Old Highway"},points:trunk});
    roads.push({props:{id:"m",class:"motorway","@name":"Freeway 1"},points:[[lat,0],[lat,0.45]]});
    roads.push({props:{id:"west",class:"primary","@name":"West Road"},points:[[0,0],[lat,0]]});
    roads.push({props:{id:"east",class:"primary","@name":"East Road"},points:[[lat,0.45],[0,0.45]]});
    const read=new Set(),a=[0,0.0001],b=[0,0.4499];
    const built=await streetStream.trip([a,b],{project,degrees,source:tileSource(roads,read)});
    const graph=modeRouter.build(built.pieces,project),r=modeRouter.route(graph,"drive",at(a),at(b));
    assert.ok(r,"route");
    assert.equal(r.via,"Freeway 1",JSON.stringify(r.parts.map(p=>p.name)));
    // Without the freeway the trunk road is slower: its 112 signals cost about 15 min.
    const slow=modeRouter.build(built.pieces.filter(p=>p.props.id!=="m"),project),s=modeRouter.route(slow,"drive",at(a),at(b));
    assert.ok(s && s.seconds>r.seconds*1.1,"trunk "+s?.seconds+" s, freeway "+r.seconds+" s");
    // The 0.1.46 tile choice: a band of at most 6 km around the straight line, which leaves the freeway out.
    const band=streetStream.corridorTiles(a,b,Math.min(80,50+4),6000),n=16384,row=Math.floor((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*n);
    assert.ok(band.every(t=>t.y!==row),"the old band holds the freeway row");
    assert.ok(read.size<200,"tiles read "+read.size);
});
test("A truck's size rule (a low bridge) does not close a road to cars; a rule a car meets does",()=>{
    const low={access_restrictions:JSON.stringify([{access_type:"denied",when:{vehicle:[{dimension:"height",comparison:"greater_than",value:16,unit:"ft"}]}}])};
    const tiny={access_restrictions:JSON.stringify([{access_type:"denied",when:{vehicle:[{dimension:"height",comparison:"greater_than",value:1,unit:"ft"}]}}])};
    const heavy={access_restrictions:JSON.stringify([{access_type:"denied",when:{vehicle:[{dimension:"weight",comparison:"greater_than",value:3.5,unit:"t"}]}}])};
    const permit={access_restrictions:JSON.stringify([{access_type:"denied",when:{recognized:["as_employee"]}}])};
    assert.equal(modeRouter.access({class:"trunk",...low},"drive").mask,3);
    assert.equal(modeRouter.access({class:"trunk",...heavy},"drive").mask,3);
    assert.equal(modeRouter.access({class:"trunk",...permit},"drive").mask,3);
    assert.equal(modeRouter.access({class:"trunk",...tiny},"drive").mask,0);
    // A walker is no vehicle.
    assert.equal(areaDownload.directions({class:"secondary",access_restrictions:JSON.parse(tiny.access_restrictions)}),3);
});
test("Junctions cost time: two main roads that cross wait about 8 s, a main road past a minor street none",()=>{
    const d=0.0045,pieces=[
        piece("a",{class:"primary","@name":"Main"},[0,0],[0,d]),piece("b",{class:"primary","@name":"Main"},[0,d],[0,2*d]),
        piece("c",{class:"secondary","@name":"Cross"},[-d,d],[0,d]),piece("c2",{class:"secondary","@name":"Cross"},[0,d],[d,d]),
        piece("e",{class:"primary","@name":"Other"},[2*d,0],[2*d,d]),piece("f",{class:"primary","@name":"Other"},[2*d,d],[2*d,2*d]),
        piece("g",{class:"residential","@name":"Lane"},[2*d,d],[3*d,d])];
    const graph=modeRouter.build(pieces,project);
    const signal=modeRouter.route(graph,"drive",at([0,0]),at([0,2*d])),quiet=modeRouter.route(graph,"drive",at([2*d,0]),at([2*d,2*d]));
    assert.ok(Math.abs(signal.seconds-quiet.seconds-8)<.01,"signal "+signal.seconds+" s, quiet "+quiet.seconds+" s");
});
test("A path that the tiles cut 3 m short of a road, or that ends on the middle of a road line, joins it",()=>{
    // Tile-pixel keys as segmentPieces makes them: "x:y".
    const road={props:{id:"r",class:"residential"},keys:["1000:1000","1200:1000"],coords:[[0,0],[0.001,0]]};
    const near={props:{id:"p",class:"footway"},keys:["1203:1002","1203:1100"],coords:[[0.001,-0.00001],[0.001,-0.0005]]};
    const middle={props:{id:"q",class:"footway"},keys:["1100:1003","1100:1200"],coords:[[0.0005,-0.00001],[0.0005,-0.001]]};
    const pieces=[road,near,middle];
    streetStream.joinEnds(pieces);
    assert.equal(near.keys[0],"1200:1000");
    assert.ok(road.keys.includes("1100:1003"),JSON.stringify(road.keys));
    const graph=modeRouter.build(pieces,project);
    assert.ok(graph.edges.length>=4,"edges "+graph.edges.length);
});
test("A fork at a small angle is said: leaving a motorway at a split is an exit, going on past a ramp is nothing",()=>{
    // A motorway east; at 3 km a second unnamed motorway splits off 10° to the north; a ramp leaves at 1.5 km.
    const k=0.009,pieces=[
        piece("m1",{class:"motorway","@name":"Interstate 1"},[0,0],[0,k*1.5]),
        piece("m2",{class:"motorway","@name":"Interstate 1"},[0,k*1.5],[0,k*3]),
        piece("ramp",{class:"motorway",subclass:"link"},[0,k*1.5],[0.002,k*2]),
        piece("m3",{class:"motorway","@name":"Interstate 1"},[0,k*3],[0,k*6]),
        piece("split",{class:"motorway"},[0,k*3],[k*0.5,k*6])];
    const graph=modeRouter.build(pieces,project);
    const r=modeRouter.route(graph,"drive",at([0,0]),at([k*0.5,k*6]));
    const exits=r.steps.filter(s=>s.exit);
    assert.equal(exits.length,1,JSON.stringify(r.steps.map(s=>[Math.round(s.offset),s.cue,s.label])));
    assert.ok(Math.abs(exits[0].offset-3*k*111320)<50,"exit at "+exits[0].offset);
    const cues=driveGuide.planner(r,at([k*0.5,k*6])).steps.map(s=>driveGuide.texts(s,null,800).first);
    assert.ok(cues.some(t=>/^In 800 meters, take the exit/.test(t)),JSON.stringify(cues));
    // Going on along Interstate 1: no step at the ramp or the split.
    const on=modeRouter.route(graph,"drive",at([0,0]),at([0,k*6]));
    assert.ok(!on.steps.slice(1).some(s=>s.exit || s.fork),JSON.stringify(on.steps.map(s=>[Math.round(s.offset),s.cue,s.label])));
});
test("Signs: an exit is said with its number and where it goes, a merge with the road number and its direction",()=>{
    // I-1 east; at 1.5 km a ramp (sign: exit 12, "US 9 North", "Sample Town") to US-9 going north, which a ramp
    // joins from the west at 3 km. Overture `routes` give the numbers, `destinations` the sign at the split.
    const k=0.009,routes=(ref,network)=>JSON.stringify([{ref,network}]);
    const sign=to=>JSON.stringify([{from_connector_id:"c",to_segment_id:to,when:{heading:"forward"},
        labels:[{type:"route_ref",value:"US 9 North"},{type:"unknown",value:"Sample Town"},{type:"exit",value:"12"}]}]);
    const pieces=[
        piece("i1",{class:"motorway",routes:routes("1","US:I"),destinations:sign("ramp")},[0,0],[0,k*1.5]),
        piece("i1b",{class:"motorway",routes:routes("1","US:I")},[0,k*1.5],[0,k*4]),
        piece("ramp",{class:"motorway",subclass:"link"},[0,k*1.5],[k*0.2,k*1.8]),
        piece("us9",{class:"trunk",routes:routes("9","US:US")},[k*0.2,k*1.8],[k*3,k*1.8])];
    const graph=modeRouter.build(pieces,project);
    const r=modeRouter.route(graph,"drive",at([0,0]),at([k*3,k*1.8]));
    const exit=r.steps.find(s=>s.exit);
    assert.ok(exit,JSON.stringify(r.steps.map(s=>[Math.round(s.offset),s.cue,s.label])));
    assert.equal(driveGuide.action(exit),"take exit 12 toward US-9 North, Sample Town");
    assert.equal(driveGuide.signText(exit),"Exit 12 · Toward US-9 North, Sample Town");
    // With no exit number in the sign: "take the exit toward …".
    assert.equal(driveGuide.action({...exit,exitNo:"",label:"Take the exit"}),"take the exit toward US-9 North, Sample Town");
    // A merge onto a numbered road: its number and its direction (odd US numbers run north or south).
    const merge={cue:"straight",merge:true,ref:"I-15 North",name:"Veterans Memorial Highway"};
    assert.equal(driveGuide.action(merge),"merge onto I-15 North");
    const cues=driveGuide.cueList(r,at([k*3,k*1.8]));
    assert.ok(cues.some(c=>c.act==="take exit 12 toward US-9 North, Sample Town"),JSON.stringify(cues.map(c=>c.act)));
});
test("Bike: a footway signed for bikes is ridden like a cycleway, busy roads cost more than their time, and a name change is no cue",()=>{
    const k=0.0045,signed=JSON.stringify([{access_type:"designated",when:{mode:["bicycle"]}}]),pieces=[
        // A primary road straight east, and a signed footway that runs beside it with a small jog.
        piece("p1",{class:"primary","@name":"Main Road"},[0,0],[0,k*2]),
        piece("f1",{class:"footway",access_restrictions:signed,"@name":"Park Path"},[0,0],[k*0.05,k*0.2]),
        piece("f2",{class:"footway",access_restrictions:signed,"@name":"Park Path"},[k*0.05,k*0.2],[k*0.05,k*1.8]),
        piece("f3",{class:"footway",access_restrictions:signed,"@name":"River Path"},[k*0.05,k*1.8],[0,k*2])];
    const graph=modeRouter.build(pieces,project);
    assert.equal(graph.edges.find(e=>e.seg==="f2").speeds.bike,18);
    const r=modeRouter.route(graph,"bike",at([0,0]),at([0,k*2]));
    assert.ok(r.parts.some(p=>p.seg==="f2"),"the signed path, not the main road: "+r.parts.map(p=>p.seg).join());
    // The time is the riding time (18 km/h), not the cost.
    assert.ok(Math.abs(r.seconds-r.metres/(18/3.6))<15,r.seconds+" s for "+Math.round(r.metres)+" m");
    assert.ok(!r.steps.slice(1).some(s=>s.cue==="straight"),JSON.stringify(r.steps.map(s=>[s.cue,s.name])));
    // A bike gets one warning (100 m) and the turn.
    assert.equal(walkGuide.tracker({mode:"bike",metres:300,line:[[0,0],[300,0]],steps:[{offset:0},{offset:200,cue:"left"}]})([0,0],5).status,"on");
});

test("A walk: a trail that ends 12 m from the street it meets gets a link; one 40 m away, and a tunnel, do not",()=>{
    const m=1/111320,piece=(id,cls,points,flags)=>({props:{id,class:cls,subtype:"road",...(flags?{road_flags:flags}:{})},keys:points.map((p,i)=>id+":"+i),coords:points.map(([x,y])=>[20.5+x*m,y*m])});
    const pieces=[piece("street","residential",[[0,0],[200,0]]),piece("trail","path",[[100,12],[100,400]]),piece("far","path",[[30,40],[30,300]]),
        piece("under","path",[[150,8],[150,300]],'[{"values":["is_tunnel"]}]')];
    assert.equal(streetStream.stitch(pieces),1);
    const link=pieces.at(-1);
    assert.ok(Math.abs(link.coords[1][1])<1e-9 && Math.abs(link.coords[1][0]-(20.5+100*m))<1e-7,JSON.stringify(link.coords));
    assert.ok(pieces[0].keys.includes(link.keys[1]),"the street has a point at the link");
    const {project}=localMap.projection({bounds:[20.49,-.01,20.52,.01],scale:111320}),graph=modeRouter.build(pieces,project);
    const walk=modeRouter.route(graph,"walk",project(0,20.5),project(400*m,20.5+100*m));
    assert.ok(walk && Math.abs(walk.metres-500)<8,JSON.stringify(walk?.metres));
});
