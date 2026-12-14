test("Open the phone map for StarterNearby",async()=>{
    const field=document.getElementById("field");
    if(!field.querySelector("canvas"))await new Promise(resolve=>{
        const observer=new MutationObserver(()=>{
            if(field.querySelector("canvas")){observer.disconnect();resolve();}
        });
        observer.observe(field,{childList:true,subtree:true});
    });
    field.style.width="390px";field.style.height="844px";
    await window.startupFix.success({coords:{latitude:43.77,longitude:11.25,accuracy:5}});
    window.dispatchEvent(new Event("resize"));
    await new Promise(requestAnimationFrame);
    assert.ok(field.querySelector("canvas").width>=390);
});

test("Filter places before limiting, match category aliases and keep boundary results",()=>{
    const points=Array.from({length:30},(_,i)=>["Far Coffee "+i,"Cafe",1500+i,0]);
    points.push(["Roast","coffee_shop",300,400],["Roast","coffee_shop",300,400],
        ["Bar","Café",30,40],["Coffee Street","Road",0,1],["Coffee House","Address",0,2],
        ["Bistro","Italian restaurant",0,125],["Burger","Fast food restaurant",0,42]);
    const local=localMap.index({places:points,edges:[]});
    for(const term of ["cafés","coffee shop","coffee near me"]){
        assert.deepEqual(local.nearby(term,[0,0],500).map(p=>[p.name,p.gap]),[["Bar",50],["Roast",500]]);
    }
    assert.deepEqual(local.nearby("restaurants",[0,0],500).map(p=>p.name),["Burger","Bistro"]);
    assert.deepEqual(local.nearby("roast",[0,0],499),[]);
    assert.equal(local.nearby("coffee",[0,0],2000).length,24);
});

test("Find nearby coffee offline, change radius, pan and open directions from an area result",async()=>{
    const field=document.getElementById("field"),get=s=>field.querySelector(s);
    const click=key=>get('[data-act="'+key+'"]').click();
    const before=window.requests.length;
    click("find-Coffee");
    assert.ok(field.classList.contains("nearby"));
    click("radius-500");
    assert.equal(get('[data-act="radius-500"]').getAttribute("aria-pressed"),"true");
    click("near-gps");
    assert.ok(get(".content small").textContent.includes("My location"));
    const canvas=get("canvas"),capture=canvas.setPointerCapture;
    try{
        canvas.setPointerCapture=()=>{};
        for(const [type,x,y] of [["pointerdown",180,180],["pointermove",240,280],["pointerup",240,280]])
            canvas.dispatchEvent(new PointerEvent(type,{pointerId:1,clientX:x,clientY:y}));
    }finally{canvas.setPointerCapture=capture;}
    click("near-center");
    assert.ok(get(".content small").textContent.includes("Map center"));
    click("radius-2000");
    assert.ok(get(".content small").textContent.includes("Partial map coverage"));
    assert.ok(get(".item strong"),get(".content").textContent);
    assert.ok(get(".area-refresh").getBoundingClientRect().right<=390);
    const name=get(".item span").firstChild.textContent;
    click("pick0");
    assert.equal(get("h2").textContent,name);
    assert.ok(get('[data-act="directions"]'));
    assert.equal(window.requests.length,before);
    const input=get("input");
    input.value="restaurants";input.dispatchEvent(new Event("input"));
    assert.equal(get("h2").textContent,"Restaurants");
    assert.ok(get(".item strong"));
    input.value="Gilli";input.dispatchEvent(new Event("input"));
    click("near-name");
    assert.ok(get(".item").textContent.includes("Gilli"));
    assert.equal(window.requests.length,before);
});
