// Regression tests for offline search empty-result text, unreadable-map check, and hot spring water note.
const field=document.getElementById("field"),get=s=>field.querySelector(s);
const status=()=>get(".content small")?.textContent||"";
const pending=()=>/…$/.test(status());
const signals=[];
window.moquiIssueReport={postMessage:code=>signals.push(code)};
const pageFetch=window.fetch;
window.fetch=(path,options)=>{
    const url=String(path);
    if(url==="/shell/start/schools.json")return Promise.resolve(new Response("[]",{status:200}));
    return pageFetch(path,options);
};
function submit(text){get("input").value=text;get("form").requestSubmit();}
async function zeroResults(name){
    const from=signals.length;
    submit(name);
    await until(()=>signals.slice(from).some(c=>c==="U00"||c==="U01") && status() && !pending());
}

test("Open map",async()=>{
    await until(()=>get("canvas"));
    field.style.width="390px";field.style.height="844px";
    assert.ok(get("input"));
});
test("cr0u0: empty search shows Nothing found in offline maps instead of Places",async()=>{
    await zeroResults("qqzzxv wwkkn");
    assert.equal(status(),"Nothing found in offline maps. Check coverage in Maps.");
});
test("cr0pc: unreadable map shows partial-search text instead of no-match text",async()=>{
    const section=areaDownload.create("Synthetic section",-20.5,-150.5,3);
    section.pack.places.push(["Synthetic Spring","Spring",1500,1500]);
    section.pack.edges.push([0,1,3,"Synthetic Path",[[1400,1500],[1600,1500]]]);
    const id=await regionFiles.install(new File([JSON.stringify(section.pack)],"section.json"));
    const read=regionFiles.read;
    try{
        regionFiles.read=key=>key===id?Promise.reject(Error("unreadable")):read(key);
        await zeroResults("qqzzxv wwkkp");
        assert.equal(status(),"Nothing found. Some maps could not be searched.");
        assert.ok(!status().includes("Check coverage"));
    }finally{regionFiles.read=read;await regionFiles.remove(id);}
});
test("cs0hs: thermal spring card shows water treatment note",async()=>{
    const sites=await (await fetch("/shell/start/springs.json")).json();
    const [lon,lat]=sites.find(([,,name])=>name==="Saratoga Hot Springs");
    get('.rail [data-act="gps"]').click();
    await window.startupFix.success({coords:{latitude:lat,longitude:lon,accuracy:5}});
    const input=get("input");
    input.value="hot springs";input.dispatchEvent(new Event("input"));
    await until(()=>get("h2")?.textContent==="Hot springs" && get('[data-act="pick0"]'));
    const name=get('[data-act="pick0"] span').firstChild.textContent;
    get('[data-act="pick0"]').click();
    await until(()=>get("h2")?.textContent===name);
    assert.ok(get(".content").textContent.includes("Treat or filter the water before you drink it."),get(".content").textContent);
});
