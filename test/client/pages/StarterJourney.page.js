test("Follow the real path distance around corners and across repeated vertices",()=>{
    const line=journey.path([[0,0],[0,0],[60,0],[60,0],[60,80]]);
    assert.equal(line.length,140);
    assert.deepEqual(line.at(30),[30,0]);
    assert.deepEqual(line.at(75),[60,15]);
    assert.deepEqual(line.at(300),[60,80]);
    assert.equal(line.heading(40,5),Math.PI/2);
    assert.equal(line.heading(100,5),Math.PI);
});
test("Preview the offline library walk, pause, switch projection and return to unchanged directions",async()=>{
    const field=document.getElementById("field"),get=s=>field.querySelector(s);
    if(!get("canvas"))await new Promise(resolve=>{
        const watch=new MutationObserver(()=>{if(get("canvas")){watch.disconnect();resolve();}});
        watch.observe(field,{childList:true,subtree:true});
    });
    const fix={coords:{latitude:40.297975,longitude:-111.690644,accuracy:5}};
    await window.startupFix.success(fix);
    const input=get("input");
    input.value="Orem Public Library";input.dispatchEvent(new Event("input"));
    get('[data-act="pick0"]').click();get('[data-act="directions"]').click();
    window.startupFix.success(fix);
    const original=get(".content").textContent;
    const tick=()=>new Promise(requestAnimationFrame);
    get('[data-act="preview-route"]').click();
    const dialog=get("dialog"),bar=get("progress");
    assert.ok(dialog.open && dialog.textContent.includes("Orem Public Library"));
    const [pause,tilt,close]=dialog.querySelectorAll("button");
    await tick();await tick();await tick();
    assert.ok(bar.value>0);
    const canvas=get("dialog canvas"),copy=document.createElement("canvas");
    copy.width=canvas.width;copy.height=canvas.height;
    const ctx=copy.getContext("2d",{willReadFrequently:true});
    function sample(){
        ctx.drawImage(canvas,0,0);
        return ctx.getImageData(0,0,canvas.width,canvas.height).data;
    }
    const pixels=sample();
    assert.ok(pixels.some((v,i)=>i%4===0 && v>245 && pixels[i+1]<130),"Tail lamps must be visible");
    pause.click();await tick();
    const stopped=bar.value;
    tilt.click();await tick();
    assert.equal(bar.value,stopped);
    assert.equal(tilt.textContent,"3D");
    const flat=sample();
    assert.ok(flat.some((v,i)=>v!==pixels[i]));
    pause.click();await tick();await tick();
    assert.ok(bar.value>stopped);
    const closed=new Promise(resolve=>dialog.addEventListener("close",resolve,{once:true}));
    close.click();await closed;
    assert.ok(!get("dialog"));
    assert.equal(get(".content").textContent,original);
    assert.ok(window.requests.every(url=>url.startsWith("/shell/start/")));
});
