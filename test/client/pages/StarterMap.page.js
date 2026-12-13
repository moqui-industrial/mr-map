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
