// A synthetic day near 0.5°S 20.5°E: 20 min at A, a 2 km drive, 10 min at B, a 300 m walk.
const T=new Date(2026,2,4,9,0,0).getTime(),A=[-.5,20.5],B=[-.5,20.518];
test("Off keeps nothing; on keeps good points only",()=>{
    localStorage.clear();mapTimeline.clear();
    assert.equal(mapTimeline.add(...A,{at:T}),false);
    mapTimeline.turn(true);
    assert.equal(mapTimeline.add(...A,{at:T,accuracy:900}),false);
    assert.equal(mapTimeline.add(...A,{at:T}),true);
    assert.equal(mapTimeline.add(...A,{at:T+10000}),false,"the same place 10 s later");
});
test("A day has its stops, its moves with the kind and the totals",()=>{
    for(let m=2;m<=20;m+=2)mapTimeline.add(...A,{at:T+m*60000});
    for(let i=1;i<=20;i++)mapTimeline.add(-.5,20.5+.018*i/20,{at:T+20*60000+i*10000,mode:"drive"});
    for(let m=2;m<=10;m+=2)mapTimeline.add(...B,{at:T+24*60000+m*60000});
    for(let i=1;i<=10;i++)mapTimeline.add(-.5-.0027*i/10,20.518,{at:T+35*60000+i*24000});
    const d=mapTimeline.day(T);
    assert.deepEqual(d.items.map(x=>x.type),["stop","move","stop","move"],JSON.stringify(d.items));
    assert.deepEqual(d.items.filter(x=>x.type==="move").map(x=>x.mode),["drive","walk"]);
    assert.ok(Math.abs(d.totals.drive.metres-2000)<150,String(d.totals.drive.metres));
    assert.equal(d.stops,2);
    assert.equal(mapTimeline.days().length,1);
});
test("Another day is empty; a deleted day is gone from the phone",()=>{
    assert.equal(mapTimeline.day(T-86400000).items.length,0);
    mapTimeline.erase(T);
    assert.equal(mapTimeline.day(T).items.length,0);
    assert.equal(JSON.parse(localStorage.getItem("map.timeline.v1")).length,0);
});
