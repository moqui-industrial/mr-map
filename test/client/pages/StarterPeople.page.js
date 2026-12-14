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
