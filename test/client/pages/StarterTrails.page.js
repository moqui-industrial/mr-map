test("Find a crossing path within the radius and keep marked trailheads separate",()=>{
    const api=localMap.index({
        places:[["Long Trail","Path",20,50],["Long Trail","Path",80,50],["Long Trail","Recreational trail or path",20,50],
            ["Long Trail","Trailhead",80,50],["Long Trail","Trailhead",20,50],["Happy Trails","Education",50,50]],
        roads:[["footway","Long Trail",[[20,50],[80,50]]],["residential","Trail Drive",[[40,40],[60,40]]]],
        edges:[]
    });
    for(const q of ["trails near me","hiking trails","hikes","walking paths"]){
        const matches=api.nearby(q,[50,40],10);
        assert.deepEqual(matches.map(p=>[p.name,p.point,p.gap]),[["Long Trail",[50,50],10]]);
    }
    assert.equal(api.nearby("trails",[50,40],9).length,0);
    assert.equal(api.nearby("trailheads near me",[50,40],50).length,2);
});

test("Find nearby trails in Provo with GPS and open directions without a network request",async()=>{
    const field=document.getElementById("field"),get=s=>field.querySelector(s);
    if(!get("canvas"))await new Promise(resolve=>{
        const observer=new MutationObserver(()=>{
            if(get("canvas")){observer.disconnect();resolve();}
        });
        observer.observe(field,{childList:true,subtree:true});
    });
    const fix={coords:{latitude:40.263542,longitude:-111.673060,accuracy:5}};
    await window.startupFix.success(fix);
    await new Promise(requestAnimationFrame);
    const before=window.requests.length;
    for(let i=0;i<4;i++)get('[data-act="minus"]').click();
    await new Promise(requestAnimationFrame);
    get('[data-act="find-Trails"]').click();
    assert.equal(get("h2").textContent,"Trails");
    assert.ok(get(".content small").textContent.includes("My location"));
    assert.ok(get(".content").textContent.includes("Provo River Parkway"));
    const input=get("input");
    input.value="trails near me";input.dispatchEvent(new Event("input"));
    const rows=[...field.querySelectorAll(".item")];
    const parkway=rows.filter(row=>row.textContent.includes("Provo River Parkway"));
    assert.equal(parkway.length,1);
    assert.ok(!get(".content").textContent.includes("Blazing New Trails"));
    parkway[0].click();
    assert.equal(get("h2").textContent,"Provo River Parkway");
    get('[data-act="directions"]').click();
    window.startupFix.success(fix);
    assert.ok(get('[data-act="steps"]'),get(".panel").textContent);
    assert.ok(window.requests.slice(before).every(path=>path.startsWith("/shell/start/")));
});

test("Combine Missouri MKT Trail path segments and the matching place",async()=>{
    const map=await (await fetch("/shell/start/missouri-walk.json")).json();
    const hits=localMap.index(map).nearby("trails near me",[1400,1400],2000);
    assert.equal(hits.filter(p=>p.name==="MKT Trail").length,1);
    assert.ok(hits.some(p=>p.name==="MU Recreation Trail"));
    assert.ok(hits.every((p,i)=>!i || p.gap>=hits[i-1].gap));
});

test("Search named paths without a place label and keep explicit entrances distinct",()=>{
    const pack={
        places:[["Sample Ridge Trailhead","Trailhead",20,50],["Sample Ridge Trail Head","Trail head",80,50],
            ["Other Trailhead","Trailhead",51,50],["Sample Ridge","Road",20,50]],
        roads:[["path","Sample Ridge",[[20,50],[60,50]]],["steps","Sample Ridge",[[60,50],[80,50]]],
            ["residential","Sample Ridge",[[0,0],[20,50]]]],edges:[]
    };
    const index=localMap.index(pack),center=[52,40],box=[47,45,58,55];
    const found=index.search("sample rigde trail",center,false,box);
    assert.deepEqual(found.map(p=>[p.name,p.kind,p.point]),[["Sample Ridge","Path",[52,50]]]);
    assert.equal(index.trailLines(found[0]).length,2);
    assert.deepEqual(index.trailheads(found[0]).map(p=>p.point),[[80,50],[20,50]]);
    assert.equal(index.trailheads({name:"Sample Ridge",kind:"Road"}).length,0);
    assert.equal(index.nearby("sample ridge near me",center,16,box).length,1);
    assert.equal(index.nearby("trails",[76,46],6)[0].kind,"Path");
    assert.equal(index.search("sample ridge",center,false,[100,100,150,150]).length,0);
    assert.deepEqual(localMap.index(pack,true).search("sample ridge",center,false,box)[0].point,[52,50]);
    assert.ok(!index.route(center,found[0].point),"A drawn line is not a permitted route");
});
