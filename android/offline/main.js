(() => {
    "use strict";
    const {degrees,project,distance,inside} = window.localMap;
    const field = document.createElement("main");
    field.id = "field";
    document.body.append(field);
    const icon = name => '<span class="icon" aria-hidden="true">'+name+'</span>';
    const button = (action,symbol,label,cl="",text=true) => '<button type="button" class="'+cl+'" aria-label="'+label+'" data-act="'+action+'">'+icon(symbol)+(text?label:"")+'</button>';
    const escape = s => String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
    const $ = sel => field.querySelector(sel);
    const coord = p => degrees(p).map(n=>n.toFixed(5)).join(", ");
    const metres = d => d < 1000 ? Math.round(d)+" m" : (d/1000).toFixed(2)+" km";
    const personalKey = "map.device.pins.v1";
    let pins=[];
    try { pins = JSON.parse(localStorage.getItem(personalKey)||"[]"); } catch (_) {}
    let data, api, center=[894,780], zoom=.82, picked=null, from=null, itinerary=null, gps=null, tab="explore";
    let width, height, ctx, frame=0, toastId, results=[], speech, recorder, voiceSeq=0;
    const home = () => { center=[894,780]; zoom=.82; };
    const toast = msg => { const area=$(".notice"); if(!area) return; clearTimeout(toastId); area.textContent=msg; toastId=setTimeout(()=>area.textContent="",5500); };
    const render = () => { if(!frame) frame=requestAnimationFrame(draw); };
    const pixel = p => [(p[0]-center[0])*zoom+width/2,(p[1]-center[1])*zoom+height*.44];
    const world = (x,y) => [(x-width/2)/zoom+center[0],(y-height*.44)/zoom+center[1]];
    const bound = () => {center = center.map((v,i)=>Math.max(0, Math.min(i?1666:1610,v)));};
    function line(points) {
        for(let i=0;i<points.length;i++) {
            const [x,y]=pixel(points[i]);
            if(i) ctx.lineTo(x,y); else ctx.moveTo(x,y);
        }
    }
    function stroke(points,color,size) {
        ctx.beginPath(); line(points); ctx.lineWidth=size; ctx.strokeStyle=color; ctx.stroke();
    }
    function marker(point,color,r=7) {
        if(!point) return;
        const [x,y]=pixel(point);
        ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
        ctx.lineWidth=2.5;ctx.strokeStyle="#fff";ctx.stroke();
    }
    function draw() {
        frame=0;
        const dpr=Math.min(2,window.devicePixelRatio||1);
        width=field.clientWidth;height=field.clientHeight;
        const canvas=$("canvas");
        if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){
            canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
        }
        ctx=canvas.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);
        ctx.fillStyle="#dce5e0";ctx.fillRect(0,0,width,height);
        const [x,y]=pixel([0,0]);
        ctx.save();ctx.beginPath();ctx.rect(x,y,1609.6*zoom,1666.65*zoom);ctx.clip();
        ctx.fillStyle="#f4f1e9";ctx.fillRect(0,0,width,height);
        ctx.lineJoin=ctx.lineCap="round";
        const colors={building:"#e3dfd4",land_use:"#b9deba",water:"#82cce4",square:"#efe9d9"};
        const visible = box => box[2]>=center[0]-width/2/zoom && box[0]<=center[0]+width/2/zoom &&
            box[3]>=center[1]-height*.44/zoom && box[1]<=center[1]+height*.56/zoom;
        for(const area of data.land) {
            if(!visible(area.box)) continue;
            ctx.beginPath(); for(let i=1;i<area.length;i++) line(area[i]);
            ctx.fillStyle=colors[area[0]];ctx.fill("evenodd");
        }
        const roads=data.roads.filter(r=>visible(r.box));
        for(const border of [true,false]) for(const [kind,,path] of roads){
            const small=["footway","path","steps"].includes(kind);
            if(small && zoom<.45) continue;
            stroke(path,border?"#d9d3c6":small?"#faf9f4":"white",Math.max(1.3,Math.min(23,zoom*(small?1.7:6)))+(border?1.1:0));
        }
        const labels=[], names=new Set();
        function label(s,point,color,size,angle=0) {
            if(!s || names.has(s)) return;
            const [x,y]=pixel(point);
            if(x<0 || y<0 || x>width || y>height) return;
            ctx.font="600 "+size+"px system-ui";
            const w=ctx.measureText(s).width/2+6;
            const rx=Math.abs(Math.cos(angle))*w+6, ry=Math.abs(Math.sin(angle))*w+10;
            if(labels.some(b=>Math.abs(x-b.x)<rx+b.rx && Math.abs(y-b.y)<ry+b.ry)) return;
            labels.push({x,y,rx,ry});names.add(s);
            ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.textAlign="center";ctx.textBaseline="middle";
            ctx.lineWidth=3;ctx.strokeStyle="#fffef9";ctx.strokeText(s,0,0);
            ctx.fillStyle=color;ctx.fillText(s,0,0);ctx.restore();
        }
        for(const [s,p] of landmarks) label(s,p,"#755532",13);
        for(const [,s,path] of roads){
            const a=path[0], b=path.at(-1);
            if(!s || distance(a,b)*zoom<s.length*5) continue;
            let angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
            if(Math.abs(angle)>Math.PI/2) angle+=Math.PI;
            label(s,[(a[0]+b[0])/2,(a[1]+b[1])/2],"#67736e",11,angle);
        }
        if(zoom>1.25) for (const p of api.points) {
            if(p.kind==="Address" || p.name.length>34)continue;
            label(p.name,p.point,"#306658",11);
        }
        if(itinerary) {stroke(itinerary.line,"white",9);stroke(itinerary.line,"#126bd5",5);}
        for(const p of pins) marker(p.point,"#e1942c",5);
        marker(from?.point,"#115848",8);marker(picked?.point,"#d84f3e",9);marker(gps,"#186eda",8);
        ctx.restore();
    }
    const landmarks = [
        ["Duomo",project(43.7731,11.256)],["Ponte Vecchio",project(43.768,11.2531)],
        ["Uffizi",project(43.7678,11.2553)],["Palazzo Vecchio",project(43.7693,11.256)],
        ["Santa Maria Novella",project(43.7747,11.2494)],["Palazzo Pitti",project(43.7652,11.2498)],
        ["San Lorenzo",project(43.7755,11.2539)],["Santa Croce",project(43.7687,11.2625)]
    ];
    function fit(path){
        const xs=path.map(p=>p[0]),ys=path.map(p=>p[1]),lo=Math.min(...xs),hi=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
        zoom=Math.max(.12,Math.min(3,(width-80)/Math.max(10,hi-lo),height*.34/Math.max(10,bottom-top)));
        center=[(lo+hi)/2,(top+bottom)/2+height*.06/zoom]; render();
    }
    function panel(title,subtitle,actions="",body=""){
        $(".content").innerHTML='<div class="rowline"><div><h2>'+escape(title)+'</h2><small>'+escape(subtitle)+'</small></div>'+
            (tab==="explore"&&!picked&&!from&&!body?button("data","offline_pin","Map details","",false):button("close","close","Close","",false))+
            '</div>'+(actions?'<div class="actions">'+actions+'</div>':"")+body;
        $(".content").scrollTop=0;
        field.querySelectorAll("nav button").forEach(b=>b.classList.toggle("on",b.dataset.act===tab));
    }
    function explore(){
        tab="explore";
        if(itinerary) {
            panel(metres(itinerary.metres)+" · "+Math.ceil(itinerary.metres/75)+" min walk",
                "Walking network only · "+metres(itinerary.startGap)+" to start · "+metres(itinerary.endGap)+" from end",
                button("steps","format_list_numbered","Steps","primary")+button("clear","close","End route"));
        } else if(picked) {
            panel(picked.name,picked.kind+" · "+coord(picked.point),
                (from?button("walk","directions_walk","Walk here","primary"):button("start","flag","Start here","primary"))+
                button("save","bookmark",pins.some(p=>coord(p.point)===coord(picked.point))?"Remove":"Save")+button("share","share","Share"));
        } else if(from) panel("Choose a destination","From "+from.name,button("clear","close","Cancel"));
        else panel("Florence, Italy","Central Florence · available offline");
        render();
    }
    function select(p){
        picked=p; center=p.point.slice(); zoom=Math.max(.94,zoom); itinerary=null; $("input").blur(); explore();
    }
    function list(title,items){
        results=items;
        panel(title,items.length?"Choose a point to see it on the map":"No matches in central Florence","",items.map((p,i)=>
            '<button class="item" data-act="pick'+i+'">'+icon(p.kind==="Address"?"home_pin":"location_on")+'<span>'+escape(p.name)+
            '<small>'+escape(p.kind)+" · "+coord(p.point)+'</small></span></button>').join(""));
    }
    function search(text){
        tab="explore"; $("input").value=text; list("Search results",api.search(text,center));
    }
    function locate(){
        if(!navigator.geolocation) return toast("Location unavailable. Tap the map to choose a point.");
        toast("Finding your position…");
        navigator.geolocation.getCurrentPosition(pos=>{
            const {latitude,longitude,accuracy}=pos.coords;
            const p=project(latitude,longitude);
            if(!inside(p)) return toast("Outside central Florence. Your position is "+coord(p)+".");
            gps=p; toast("Location accuracy ±"+Math.round(accuracy)+" m");select({name:"My location",kind:"GPS",point:p});
        },()=>toast("Location unavailable. Check permissions or choose a point."),{enableHighAccuracy:true,timeout:12000});
    }
    function stopVoice(){
        voiceSeq++;recorder?.stop();recorder=null;clearTimeout(speech);
        $('[data-act="mic"] .icon').textContent="mic";
    }
    async function listen(){
        if(recorder) {stopVoice();toast("Voice search stopped");return;}
        const voice=window.moqui?.speech, id=++voiceSeq;
        const local=await window.moquiDesktop?.speech?.models();
        if(!voice || !local?.models?.some(m=>m.mode==="stt"&&m.state==="present")) return toast("Download dictation in the account’s Speech settings first.");
        if(id!==voiceSeq)return;
        const handle=await voice.hear({onTurn:async samples=>{
            if(id!==voiceSeq)return;
            stopVoice();
            const seq=voiceSeq;
            try {const text=await voice.transcribeSamples(samples); if(seq===voiceSeq) search(text.trim().replace(/^(find|search for)\s+/i,""));}
            catch(_){toast("Could not recognize a place.");}
        }});
        if(id!==voiceSeq){handle.stop();return;}
        recorder=handle;speech=setTimeout(stopVoice,15000);
        $('[data-act="mic"] .icon').textContent="stop_circle";toast("Listening on this device…");
    }
    function action(key) {
        if(key!=="mic") stopVoice();
        if(key.startsWith("pick"))return select(results[+key.slice(4)]);
        if(key.startsWith("find-"))return search(key.slice(5));
        switch(key){
        case "close": case "clear": picked=from=itinerary=null; $("input").value=""; return explore();
        case "explore":return explore();
        case "saved":tab=key;return list("Saved on this device",pins);
        case "people":tab=key;return panel("People","Sign in to manage live sharing. Sharing a pin sends only a fixed point.",button("account","person","Open account","primary"));
        case "data":tab="explore";return panel("Offline maps","Central Florence · Overture "+data.release,button("account","download","More regions","primary"),
            "<p>Walking estimates use mapped paths. No traffic, live closures or driving directions. Check posted access signs.</p><small>© OpenStreetMap contributors, Overture Maps Foundation · ODbL 1.0. Italian addresses © ANNCSU via OpenAddresses · CC BY 4.0. Extracted, simplified and indexed locally.</small>"+button("credits","info","Data licenses"));
        case "credits":return fetch("/shell/start/credits.txt").then(r=>r.text()).then(s=>panel("Map credits","Central Florence","","<pre style='white-space:pre-wrap;overflow-wrap:anywhere'>"+escape(s)+"</pre>"));
        case "start":from=picked;picked=null;$("input").value="";return explore();
        case "walk":itinerary=api.route(from.point,picked.point);if(!itinerary)return toast("No connected walk found. Try a nearby entrance.");fit(itinerary.line);return explore();
        case "steps":return panel("Walking directions",metres(itinerary.metres)+" · Street segments",button("explore","map","Map","primary"),
            itinerary.steps.map((s,i)=>'<div class="item">'+(i+1)+". "+escape(s.name)+" · "+metres(s.metres)+"</div>").join(""));
        case "save":{
            const next=pins.filter(p=>coord(p.point)!==coord(picked.point));
            if(next.length===pins.length) {
                if(!confirm("Save this pin on this device? Anyone who opens this app can see it."))return;
                next.unshift({name:picked.name,kind:picked.kind,point:picked.point});
            }
            try{localStorage.setItem(personalKey,JSON.stringify(next));pins=next;explore();}catch(_){toast("Could not save on this device.");}
            return;
        }
        case "share":{
            const text=coord(picked.point);
            if(navigator.share)return navigator.share({text}).catch(err=>{if(err.name!=="AbortError")toast(text);});
            if(navigator.clipboard)return navigator.clipboard.writeText(text).then(()=>toast("Coordinates copied"),()=>toast(text));
            return toast(text);
        }
        case "account":return openAccount();
        case "mic":return listen().catch(()=>{stopVoice();toast("Voice input unavailable.");});
        case "gps":return locate();
        case "plus":case "minus":zoom=Math.min(6,Math.max(.12,zoom*(key==="plus"?1.5:1/1.5)));return render();
        case "home":home();return action("clear");
        }
    }
    function openAccount(){
        field.hidden=true;
        if(!document.getElementById("field-back")){
            const back=document.createElement("button");
            back.id="field-back";back.textContent="‹ Offline map";
            back.style.cssText="position:fixed;bottom:12px;left:12px;z-index:2000;border:0;border-radius:22px;background:#124e4a;color:white;padding:12px";
            back.onclick=()=>{field.hidden=false;render();};
            document.body.append(back);
            const js=document.createElement("script");js.src="/shell/js/shell.js";document.body.append(js);
        }
    }
    function gestures(canvas){
        const fingers=new Map();
        let tap, span;
        canvas.onpointerdown=e=>{
            canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY]);
            tap=fingers.size===1?[e.clientX,e.clientY]:null;
            if(fingers.size===2)span=distance(...fingers.values());
        };
        canvas.onpointermove=e=>{
            const old=fingers.get(e.pointerId);if(!old)return;
            const p=[e.clientX,e.clientY]; fingers.set(e.pointerId,p);
            if(tap&&distance(tap,p)>6)tap=null;
            if(fingers.size===1)center=center.map((v,i)=>v+(old[i]-p[i])/zoom);
            if(fingers.size===2){
                const [a,b]=fingers.values(), next=distance(a,b);
                const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2], before=world(...mid);
                zoom=Math.max(.12,Math.min(6,zoom*next/Math.max(span,1)));span=next;
                const after=world(...mid);center=center.map((v,i)=>v+before[i]-after[i]);
            }
            bound();render();
        };
        canvas.onpointercancel=e=>{fingers.delete(e.pointerId);tap=null;};
        canvas.onpointerup=e=>{
            fingers.delete(e.pointerId);if(!tap)return;
            const p=world(...tap);tap=null;
            if(!inside(p))return toast("Outside this region.");
            let found=null,gap=16/zoom;
            for(const point of api.points){const d=distance(p,point.point); if(d<gap){found=point;gap=d;}}
            select(found||{point:p,name:"Dropped pin",kind:"Coordinates"});
        };
    }
    async function boot(){
        field.innerHTML='<div class="loading">Opening Florence…</div>';
        const response=await fetch("/shell/start/florence.json");
        if(!response.ok)throw Error("No starter data");
        data=await response.json();
        api=window.localMap.index(data);
        for(const item of [...data.land,...data.roads]){
            const path=item[typeof item[1]==="string"?2:1];
            const xs=path.map(p=>p[0]),ys=path.map(p=>p[1]);
            item.box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
        }
        field.innerHTML='<canvas aria-label="Street map of central Florence"></canvas><div class="top"><form>'+icon("search")+
            '<input aria-label="Search Florence" type="search" placeholder="Search Florence" autocomplete="off">'+button("mic","mic","Voice search","",false)+'</form>'+
            '<div class="chips">'+button("find-Cafe","local_cafe","Cafés")+button("find-Restaurant","restaurant","Food")+button("find-Museum","museum","Museums")+button("data","offline_pin","Offline")+'</div></div>'+
            '<aside class="rail">'+button("gps","my_location","Locate","round",false)+button("plus","add","Zoom in","round",false)+button("minus","remove","Zoom out","round",false)+button("home","center_focus_strong","Reset","round",false)+'</aside>'+
            '<section class="panel"><div class="credit">© OpenStreetMap contributors · Overture · ANNCSU</div><div class="notice" role="status"></div><div class="content"></div><nav>'+
            button("explore","explore","Explore")+button("saved","bookmarks","Saved")+button("people","group","People")+'</nav></section>';
        field.onclick=e=>{const b=e.target.closest("[data-act]");if(b)action(b.dataset.act);};
        $("form").onsubmit=e=>{e.preventDefault();stopVoice();$("input").blur();search($("input").value);};
        $("input").oninput=e=>{stopVoice();if(e.target.value.trim().length>=2)list("Search results",api.search(e.target.value,center)); else explore();};
        document.addEventListener("visibilitychange",()=>{if(document.hidden)stopVoice();});
        window.addEventListener("resize",render);gestures($("canvas"));explore();
    }
    boot().catch(err=>{console.error(err);field.innerHTML='<div class="loading">Starter map unavailable. '+button("account","person","Open account","primary")+'</div>';field.onclick=openAccount;});
})();
