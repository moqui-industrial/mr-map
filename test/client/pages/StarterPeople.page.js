test("People stays over the map and shares only after review and native consent",async()=>{
    const field=document.createElement("main");
    field.id="field";
    field.innerHTML='<canvas></canvas><div id="people-pins"></div><div class="panel"><div class="content"></div><span id="people-status"></span></div>';
    document.body.append(field);
    const get=s=>field.querySelector(s),map=get("canvas"),calls=[],writes=[],routed=[];
    let signedIn=false,consent=false,own=null,payload;
    const peer={role:"viewer",shareId:"viewer",ownerName:"Friend",ongoing:true,latest:{latitude:0,longitude:0,ageSeconds:30}};
    const people=window.mapPeople({field,escape:String,render(){},focus(){},directions(...args){routed.push(args);},
        panel(title,subtitle,actions,body){get(".content").innerHTML=title+" "+subtitle+actions+body;},
        button(id,icon,label,style){return '<button class="'+style+'" data-act="'+id+'" aria-label="'+label+'">'+label+'</button>';},
        host:{state:async()=>({signedIn,current:signedIn?"test":null,deviceMode:"choose"})},
        invoke:async cmd=>{
            calls.push(cmd);
            if(cmd==="location_allow")return true;
            if(cmd==="location_share_start")return consent?"started":"declined";
            return [];
        },
        request:async(url,options)=>{
            const key=url.split("/").pop().split("?")[0];
            if(options.method==="POST")writes.push(key);
            const reply=data=>new Response(JSON.stringify(data));
            if(key==="locationShares")return reply({locationShares:[peer,{...peer,ongoing:false,thruDate:1},...(own?[own]:[])]});
            if(key==="shareTargets")return reply({rooms:[{value:"circle",label:'Circle "A"'}],maxShareHours:1});
            if(key==="createShare"){
                payload=Object.fromEntries(options.body);
                own={shareId:"mine",role:"owner",audience:[{name:"Circle"}],thruDate:Number(payload.thruDate),approximate:true};
                return reply({applied:true,shareId:"mine"});
            }
            if(key==="stopShare"){own=null;return reply({applied:true});}
            throw Error("Unexpected request");
        }});
    await people.open();
    assert.ok(get("#people-login"));
    assert.equal(calls.length,0);
    signedIn=true;await people.open();
    assert.ok(field.textContent.includes("Location private"));
    people.draw(()=>[30,30]);
    assert.equal(field.querySelectorAll(".friend-pin").length,1);
    await people.handle("view-0");await people.handle("directions");
    assert.deepEqual(routed,[[0,0,"Friend"]]);
    const review=async()=>{
        await people.handle("choose");
        assert.equal(get('[data-act="person-room-0"]').getAttribute("aria-label"),'Circle "A"');
        await people.handle("room-0");
        assert.ok(!get('[data-act="person-min-480"]'));
        await people.handle("min-15");
        get(".approx input").click();
        await people.handle("review");
        assert.ok(field.textContent.includes("Approximate"));
    };
    await review();
    assert.deepEqual(writes,[]);
    assert.ok(!calls.includes("location_allow"));
    await people.handle("confirm");
    assert.deepEqual(writes,["createShare","stopShare"]);
    assert.equal(payload.precisionEnumId,"LspApproximate");
    assert.equal(payload.keepTrail,"false");
    assert.equal(payload.ongoing,"false");
    assert.ok(Math.abs(Number(payload.thruDate)-Date.now()-900000)<5000);
    assert.deepEqual(JSON.parse(payload.audience),[{audienceTypeEnumId:"LsaChatRoom",chatRoomId:"circle"}]);
    consent=true;await review();await people.handle("confirm");
    people.draw(()=>[30,30]);
    assert.ok(get("#people-status").textContent.includes("Sharing"));
    assert.ok(get(".stop-share").getBoundingClientRect().height>=44);
    await people.handle("stop-0");
    assert.deepEqual(writes,["createShare","stopShare","createShare","stopShare"]);
    assert.ok(field.textContent.includes("Location private"));
    people.leave();
    assert.ok(!get(".friend-pin"));
    assert.ok(map===get("canvas"));
    field.remove();
});

test("The map tab opens sign-in in place and closing returns to the same canvas",async()=>{
    window.moquiDesktop={state:async()=>({signedIn:false,deviceMode:"choose"})};
    const script=document.createElement("script");
    script.src="/files/component/mr-map/android/offline/main.js";
    const ready=new Promise((resolve,reject)=>{script.onload=resolve;script.onerror=reject;});
    document.head.append(script);
    await ready;
    const field=document.getElementById("field"),get=s=>field.querySelector(s);
    if(!get("canvas"))await new Promise(resolve=>{
        const observer=new MutationObserver(()=>{if(get("canvas")||get("button")){observer.disconnect();resolve();}});
        observer.observe(field,{childList:true,subtree:true});
    });
    const canvas=get("canvas");
    assert.ok(canvas);
    get('[data-act="people"]').click();
    await new Promise(requestAnimationFrame);
    assert.ok(get("#people-login"),field.textContent);
    assert.ok(!field.hidden);
    assert.ok(!document.querySelector('script[src="/shell/js/shell.js"]'));
    get('[data-act="close"]').click();
    assert.ok(!get("#people-login"));
    assert.ok(get("canvas")===canvas);
    assert.ok(!field.classList.contains("people-open"));
});

test("Find shows the search's own error, ranks a circle member and invites by guest link when nobody matches",async()=>{
    const field=document.createElement("main");
    field.id="field";
    field.innerHTML='<canvas></canvas><div id="people-pins"></div><div class="panel"><div class="content"></div><span id="people-status"></span></div>';
    document.body.append(field);
    const get=s=>field.querySelector(s),asked=[];
    let answer,payload;
    const people=window.mapPeople({field,escape:s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]),
        render(){},focus(){},directions(){},
        panel(title,subtitle,actions,body){get(".content").innerHTML=title+" "+subtitle+actions+body;},
        button(id,icon,label,style){return '<button class="'+style+'" data-act="'+id+'" aria-label="'+label+'">'+label+'</button>';},
        host:{state:async()=>({signedIn:true,current:"test",deviceMode:"choose"})},
        invoke:async cmd=>cmd==="location_allow"?true:cmd==="location_share_start"?"started":[],
        request:async(url,options)=>{
            const key=url.split("/").pop().split("?")[0];
            if(key==="sharePeople"){
                asked.push(new URL(url,"https://app.invalid").searchParams.get("term"));
                return new Response(typeof answer.body==="string"?answer.body:JSON.stringify(answer.body),{status:answer.status});
            }
            if(key==="locationShares")return new Response(JSON.stringify({locationShares:[]}));
            if(key==="shareTargets")return new Response(JSON.stringify({rooms:[],maxShareHours:24}));
            if(key==="createShare"){
                payload=Object.fromEntries(options.body);
                return new Response(JSON.stringify({applied:true,shareId:"link",linkUrl:"https://example.invalid/location/abc#secret"}));
            }
            throw Error("Unexpected request "+key);
        }});
    await people.open();
    const find=async(term,reply)=>{
        answer=reply;
        get("#person-search input").value=term;
        get("#person-search").requestSubmit();
        for(let i=0;i<50 && /^(|Finding people…)$/.test(get("#person-results").textContent);i++)await new Promise(requestAnimationFrame);
        return get("#person-results");
    };
    await people.handle("choose");
    let out=await find("tes",{status:401,body:{error:{code:"notSignedIn",message:"Sign in to find people."}}});
    assert.ok(out.textContent.includes("Sign in to find people."),out.textContent);
    assert.ok(!out.textContent.includes("No account matches"));
    assert.ok(out.querySelector('[data-act="person-account"]'));
    out=await find("tes",{status:500,body:"<html>failed</html>"});
    assert.ok(out.textContent.includes("Could not find people. Try again."),out.textContent);
    out=await find("tes",{status:200,body:{people:[{value:"u1",label:"Test Friend",note:"In your circle"}]}});
    assert.equal(get('[data-act="person-user-0"]').getAttribute("aria-label"),"Test Friend · In your circle");
    await people.handle("user-0");
    assert.ok(field.textContent.includes("2 of 3 · Test Friend"),field.textContent);
    await people.handle("choose");
    out=await find("zzqxv",{status:200,body:{people:[],reasonCode:"noMatch",invite:{guestLink:true}}});
    assert.ok(out.textContent.includes("No account matches"),out.textContent);
    assert.deepEqual(asked,["tes","tes","tes","zzqxv"]);
    await people.handle("invite");
    await people.handle("review");
    assert.ok(field.textContent.includes("Anyone with the link"));
    await people.handle("confirm");
    assert.deepEqual(JSON.parse(payload.audience),[{audienceTypeEnumId:"LsaLink"}]);
    assert.ok(field.textContent.includes("Send the invitation"),field.textContent);
    assert.equal(get(".people-sheet input").value,"https://example.invalid/location/abc#secret");
    assert.ok(get('a[href^="mailto:"]').getAttribute("href").includes(encodeURIComponent("https://example.invalid/location/abc#secret")));
    assert.ok(get('a[href^="sms:"]'));
    people.leave();
    field.remove();
});
