(() => {
    "use strict";
    const {projection,distance} = window.localMap;
    let {degrees,project,inside,size} = projection();
    let regionName,activeId,regionIds=[];
    const field = document.createElement("main");
    field.id = "field";
    document.body.append(field);
    const icon = name => '<span class="icon" aria-hidden="true">'+name+'</span>';
    const button = (action,symbol,label,cl="",text=true) => '<button type="button" class="'+cl+'" aria-label="'+label+'" data-act="'+action+'">'+icon(symbol)+(text?label:"")+'</button>';
    const escape = s => String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
    const $ = sel => field.querySelector(sel);
    const coord = p => degrees(p).map(n=>n.toFixed(5)).join(", ");
    const metres = d => d < 1000 ? Math.round(d)+" m" : (d/1000).toFixed(2)+" km";
    let personalKey;
    let pins=[];

    let destination=null, locationRequest=0, outside=null;
    let data, api, center=size.map(v=>v/2), zoom=.82, picked=null, from=null, itinerary=null, gps=null, tab="explore";
    let width, height, ctx, frame=0, toastId, results=[], speech, recorder, voiceSeq=0;
    const home = () => { center=size.map(v=>v/2); zoom=.82; };
    const toast = msg => { const area=$(".notice"); if(!area) return; clearTimeout(toastId); area.textContent=msg; toastId=setTimeout(()=>area.textContent="",5500); };
    const render = () => { if(!frame) frame=requestAnimationFrame(draw); };
    const pixel = p => [(p[0]-center[0])*zoom+width/2,(p[1]-center[1])*zoom+height*.44];
    const world = (x,y) => [(x-width/2)/zoom+center[0],(y-height*.44)/zoom+center[1]];
    let overview=false,near=null,fixTime=0;
    let moved=false,atlasLoad,planning=false;
    let streaming=localStorage.getItem("map.stream")!=="off";
    const stream=window.streetStream?.create(window.moquiDesktop?.packages?.overture,render);
    function bound(){
        const [lat,lon]=degrees(center);
        center=project(Math.max(-85,Math.min(85,lat)),Math.max(-180,Math.min(180,lon)));
    }
    function backdrop(){
        const [lat,lon]=degrees(center);
        const [north,west]=degrees(world(0,0)),[south,east]=degrees(world(width,height));
        const bounds=[west,south,east,north];
        if(moved || outside)atlasLoad??=locationOverview.load().then(render).catch(()=>{atlasLoad=null;});
        const drawTiles=()=>stream?.draw(ctx,bounds,width,(y,x)=>pixel(project(y,x)),streaming && moved);
        if(!atlasLoad){ctx.fillStyle="#e9efdf";ctx.fillRect(0,0,width,height);drawTiles();}
        else locationOverview.draw(ctx,width,height,{latitude:lat,longitude:lon,scale:zoom*111110,dx:width/(east-west),background:true},drawTiles);
    }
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
        bound();
        const canvas=$("canvas");
        if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){
            canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
        }
        ctx=canvas.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);
        const [x,y]=pixel([0,0]);
        const beyond=outside || x>0 || y>0 || x+size[0]*zoom<width || y+size[1]*zoom<height;
        if(beyond)backdrop();else stream?.stop();
        const state=$(".tile-state");
        state.textContent=beyond && stream && moved?stream.status():"";
        state.hidden=!state.textContent;
        const detail=!outside && zoom>.035 && x<width && y<height && x+size[0]*zoom>0 && y+size[1]*zoom>0;
        if(detail){
            ctx.save();ctx.beginPath();ctx.rect(x,y,size[0]*zoom,size[1]*zoom);ctx.clip();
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
            for(const [s,p] of data.region ? [] : landmarks) label(s,p,"#755532",13);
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
            ctx.restore();
        }
        if(!detail && !outside && zoom>.001 && x<width && y<height && x+size[0]*zoom>0 && y+size[1]*zoom>0){
            for(const [kind,,path] of data.roads){
                if(["motorway","primary","secondary","trunk","tertiary"].includes(kind))stroke(path,"#e3bc78",1.4);
            }
        }
        if(itinerary) {stroke(itinerary.line,"white",9);stroke(itinerary.line,"#126bd5",5);}
        for(const p of pins) marker(p.point,"#e1942c",5);
        if(near){
            const [x,y]=pixel(near.origin);
            ctx.beginPath();ctx.arc(x,y,near.radius*zoom,0,Math.PI*2);
            ctx.strokeStyle="#167568";ctx.lineWidth=1.5;ctx.stroke();
            ctx.fillStyle="#1675680d";ctx.fill();
            if(!near.gps)marker(near.origin,"#405d64",5);
            if(distance(near.origin,center)*zoom>10){
                const [u,v]=pixel(center);
                ctx.beginPath();ctx.moveTo(u-9,v);ctx.lineTo(u+9,v);ctx.moveTo(u,v-9);ctx.lineTo(u,v+9);
                ctx.strokeStyle="#124e4a";ctx.lineWidth=2;ctx.stroke();
            }
            ctx.font="bold 12px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
            for(let i=results.length-1;i>=0;i--){
                const p=results[i].point;
                marker(p,"#ab3f25",12);
                ctx.fillStyle="white";ctx.fillText(String(i+1),...pixel(p));
            }
        }
        marker(from?.point,"#115848",8);marker((picked||destination)?.point,"#d84f3e",9);marker(outside?project(outside.latitude,outside.longitude):gps,"#186eda",8);
        if(planning){
            const radius=candidate.km*500*zoom;
            const [u,v]=pixel(center);
            ctx.save();ctx.fillStyle="#155b551c";ctx.strokeStyle="#124e4a";ctx.lineWidth=2;
            ctx.fillRect(u-radius,v-radius,2*radius,2*radius);
            ctx.strokeRect(u-radius,v-radius,2*radius,2*radius);ctx.restore();
        }
        const scale=Math.max(1,10**Math.floor(Math.log10(94/zoom)));
        const step=scale*([5,2,1].find(n=>scale*n*zoom<=94)||1);
        const ruler=$(".ruler");
        ruler.style.width=Math.max(28,step*zoom)+"px";ruler.textContent=metres(step);
        $(".credit").textContent=beyond?"© OpenStreetMap · Overture · Natural Earth":data.region?"© OpenStreetMap contributors · Overture · Maps":"© OpenStreetMap contributors · Overture · ANNCSU";
    }
    const landmarks = [
        ["Duomo",project(43.7731,11.256)],["Ponte Vecchio",project(43.768,11.2531)],
        ["Uffizi",project(43.7678,11.2553)],["Palazzo Vecchio",project(43.7693,11.256)],
        ["Santa Maria Novella",project(43.7747,11.2494)],["Palazzo Pitti",project(43.7652,11.2498)],
        ["San Lorenzo",project(43.7755,11.2539)],["Santa Croce",project(43.7687,11.2625)]
    ];
    function fit(path){
        overview=true;
        const xs=path.map(p=>p[0]),ys=path.map(p=>p[1]),lo=Math.min(...xs),hi=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
        zoom=Math.max(.12,Math.min(3,(width-80)/Math.max(10,hi-lo),height*.34/Math.max(10,bottom-top)));
        center=[(lo+hi)/2,(top+bottom)/2+height*.06/zoom]; render();
    }
    function panel(title,subtitle,actions="",body="",keepNearby=false){
        if(planning){planning=false;field.classList.remove("planning");render();}
        if(near && !keepNearby){near=null;render();}
        field.classList.toggle("nearby",keepNearby);
        field.classList.toggle("locating",title==="Finding your location…" && !itinerary);
        field.classList.toggle("searching",title==="Search results");
        $(".content").innerHTML='<div class="rowline"><div><h2>'+escape(title)+'</h2><small>'+escape(subtitle)+'</small></div>'+
            (title===regionName&&!picked&&!from&&!body?button("data","offline_pin","Map details","",false):button("close","close","Close","",false))+
            '</div>'+(actions?'<div class="actions">'+actions+'</div>':"")+body;
        $(".content").scrollTop=0;
        field.querySelectorAll("nav button").forEach(b=>b.classList.toggle("on",b.dataset.act===tab));
    }
    function explore(){
        tab="explore";
        if(outside){
            panel("My location",outside.label+" · No street map here.",
                button("nearby","download","Download here","primary")+button("data","map","Maps")+button("share","share","Share pin"));
        }else if(destination){
            panel("Choose a starting point","To "+destination.name+" · Search or tap the map",
                button("route-gps","my_location","My location","primary")+button("cancel-start","close","Cancel"));
        }else if(itinerary) {
            panel(cueText || metres(itinerary.metres)+" · "+Math.ceil(itinerary.metres/75)+" min walk",
                from.name+" → "+picked.name+" · "+metres(itinerary.startGap)+" to start · Route ends "+metres(itinerary.endGap)+" from pin",
                (tracking?button("stop-guide","pause","Stop GPS")+button("mute","volume_up",muted?"Unmute":"Mute"):button("guide","navigation","Start voice","primary"))+
                (tracking?"":button("preview-route","directions_car","3D preview"))+button("steps","format_list_numbered","Steps")+button("clear","close","End route"));
        } else if(picked) {
            panel(picked.name,(picked.postal?.locality||picked.kind)+" · "+coord(picked.point),
                (from?button("walk","directions_walk","Walk here","primary"):(button("directions","directions_walk","Directions","primary")+button("start","flag","Start here")))+
                button("save","bookmark",pins.some(p=>coord(p.point)===coord(picked.point))?"Remove":"Save")+button("share","share","Share"));
        } else if(from) panel("Choose a destination","From "+from.name,button("clear","close","Cancel"));
        else panel(regionName,"Available offline · "+metres(size[0])+" × "+metres(size[1]),
            button("gps","my_location","My location","primary")+button("data","map","Offline maps"));
        render();
    }
    function routeFrom(p){
        locationRequest++;$(".notice").textContent="";
        const route=api.route(p.point,destination.point);
        if(!route){explore();return toast("No connected walk here. Choose another starting point.");}
        from=p;picked=destination;destination=null;itinerary=route;
        $("input").blur();$("input").value="";
        remember(picked);fit(route.line);explore();
    }
    function routeGPS(){
        const request=++locationRequest;
        const valid=()=>request===locationRequest && destination;
        const fallback=message=>{if(valid()){explore();toast(message);}};
        if(!navigator.geolocation)return fallback("GPS unavailable. Search or tap a start.");
        toast("Finding your location…");
        navigator.geolocation.getCurrentPosition(pos=>{
            if(!valid())return;
            const {latitude,longitude,accuracy}=pos.coords;
            const point=project(latitude,longitude);
            if(!inside(point))return fallback("Your location is outside this map. Choose a start inside it.");
            if(!(accuracy<=50))return fallback("GPS is imprecise. Choose a start or retry.");
            $(".notice").textContent="";
            gps=point;fixTime=Date.now();routeFrom({point,name:"My location",kind:"GPS"});
        },()=>fallback("Could not get your location. Search or tap a start."),{enableHighAccuracy:true,timeout:10000});
    }
    function select(p){
        leaveOverview();
        if(destination && inside(p.point))return routeFrom(p);
        if(!inside(p.point)){
            if(!p.usedAt)remember(p);
            return panel(p.name,"Outside this area · "+coord(p.point)+" · recorded in destination history",
                button("data","download","Offline maps"));
        }
        stopGuide();
        picked=p; center=p.point.slice(); zoom=Math.max(.94,zoom); itinerary=null; $("input").blur(); explore();
    }
    function list(title,items){
        results=items;
        const controls=title==="Saved on this device"?button("history","history","Destinations"):
            title==="Destination history"?button("erase","delete","Clear history"):"";
        panel(title,title==="Destination history"?"On this device · "+regionName:items.length?"Choose a point to see it on the map":"No matches in "+regionName,controls,items.map((p,i)=>
            '<button class="item" data-act="pick'+i+'">'+icon(p.kind==="Address"?"home_pin":"location_on")+'<span>'+escape(p.name)+
            '<small>'+escape(p.kind)+" · "+coord(p.point)+(p.usedAt?" · "+new Date(p.usedAt).toLocaleString():"")+'</small></span></button>').join(""));
    }
    const bundled=[
        {id:"",name:"Central Florence",bounds:[11.245,43.765,11.265,43.78],aliases:["florence","firenze","central florence","italy","italia"]},
        {id:"utah",name:"Provo River Parkway, Utah",bounds:[-111.685,40.253,-111.651,40.282],aliases:["utah","ut","provo"]},
        {id:"orem",name:"Orem, Utah",bounds:[-111.712,40.2835,-111.676,40.3105],aliases:["orem","orem ut"]},
        {id:"missouri",name:"Columbia MKT Trail, Missouri",bounds:[-92.36,38.929,-92.327,38.952],aliases:["missouri","mo","columbia"]}
    ];
    let areas=[],others=[],searchTimer,opening=0;
    const searchIndexes=new Map();
    function localQuery(text,area){
        if(!area || (area.id && /\d/.test(text)) || /^[-+]?\d+(?:[.]\d+)?\s*,/.test(text.trim()))return text;
        let q=window.localMap.fold(text);
        for(let i=0;i<3;i++){
            const suffix=area.aliases.find(a=>q.endsWith(" "+a));
            if(!suffix)break;
            q=q.slice(0,-suffix.length-1);
        }
        return q;
    }
    function areaRow(a,i){
        return '<button class="item area" data-act="area-'+i+'">'+icon("map")+
            '<span>'+escape(a.name)+'<small>'+(a.id===activeId?"Recenter":"Open offline map")+
            (a.id && !a.id.startsWith("[")?" · Limited area":"")+'</small></span></button>';
    }
    function nearbyPlaces(text,origin=center,radius=1000,useGPS=false){
        clearTimeout(searchTimer);
        tab="explore";
        if(outside)return explore();
        if(useGPS && (!gps || (!near?.gps && Date.now()-fixTime>60000)))return locate(false,{text,radius});
        const title=localMap.category(text)?.title||text.trim();
        near={text,origin:origin.slice(),radius,gps:useGPS};
        results=api.nearby(text,near.origin,radius);
        const clipped=origin.some((v,i)=>v<radius || size[i]-v<radius);
        const scope=useGPS?"My location":"Map center";
        const filters=[500,1000,2000].map(r=>'<button data-act="radius-'+r+'" aria-pressed="'+(radius===r)+'">'+
            (r===500?"500 m":(r/1000)+" km")+'</button>').join("");
        const rows=results.map((p,i)=>'<button class="item" data-act="pick'+i+'"><b>'+(i+1)+'</b><span>'+escape(p.name)+
            '<small>'+escape(p.kind)+'</small></span><strong>'+metres(p.gap)+'</strong></button>').join("");
        panel(title,scope+" · Straight line"+(clipped?" · Partial map coverage":""),"",
            '<div class="radii">'+filters+'<button data-act="near-gps" aria-pressed="'+useGPS+'">Near me</button></div>'+
            (title==="Trails" && rows?"<p>Paths show the closest mapped point. Search for trailheads to find marked entrances.</p>":"")+
            (clipped?button("plan-center","download","Download this area"):"")+
            (rows||'<p>No matching places here. Widen the radius or move the map.</p>'+button("data","map","Offline maps")),true);
        render();
    }
    function search(text,submitted=true,spoken=false){
        clearTimeout(searchTimer);locationRequest++;$(".notice").textContent="";
        tab="explore"; if($("input").value!==text)$("input").value=text;
        const q=window.localMap.fold(text);
        if(window.localMap.category(text) || (submitted && q.endsWith(" near me"))){
            const useGPS=q.endsWith(" near me") || (gps && distance(gps,center)<10 && Date.now()-fixTime<=60000);
            return nearbyPlaces(text,useGPS&&gps?gps:center,1000,useGPS);
        }
        const matches=a=>q && (window.localMap.fold(a.name).includes(q)||a.aliases.includes(q));
        areas=bundled.filter(matches);others=[];
        const active=bundled.find(a=>a.id===activeId);
        const query=localQuery(text,active);
        results=api.search(query,center,spoken);
        const local=results.map((p,i)=>'<button class="item" data-act="pick'+i+'">'+icon(p.kind==="Address"?"home_pin":"location_on")+
            '<span>'+escape(p.name)+'<small>'+escape(p.postal?.locality||p.kind)+' · '+escape(regionName)+'</small></span></button>').join("");
        panel("Search results",areas.length?"Offline maps":results.length?regionName:"Searching offline maps…","",
            (!outside && !areas.length && q && !/\d/.test(q)?button("near-name","travel_explore","Search this area","near-name"):"")+
            '<div id="areas">'+areas.map(areaRow).join("")+'</div>'+local+'<div id="other"></div>'+
            '<div class="actions">'+button("data","map","Maps")+button("online","travel_explore","Search online")+'</div>');
        const target=$("#other");
        if(!q){
            if(!results.length)$(".content small").textContent="Enter a place or address";
            return;
        }
        // A new panel detaches the old target. Do not replace newer results after an asynchronous read.
        searchTimer=setTimeout(async()=>{
            if(!target.isConnected)return;
            // Imported map IDs encode their validated bounds. Read one file at a time.
            let incomplete=false,ids=[];
            try{ids=await regionFiles.list();}catch(_){incomplete=true;}
            for(const area of [...bundled,...ids.map(id=>({id,aliases:[]}))]){
                if(!target.isConnected)return;
                try{
                    let entry;
                    if(!area.name){
                        entry=await regionFiles.read(area.id);
                        if(!target.isConnected)return;
                        if(!entry)continue;
                        area.name=entry.name;
                        if(matches(area))$("#areas").insertAdjacentHTML("beforeend",areaRow(area,areas.push(area)-1));
                    }
                    if(area.id===activeId)continue;
                    let index=searchIndexes.get(area.id);
                    if(!index){
                        const pack=entry?JSON.parse(entry.raw):await loadRegion(area.id);
                        if(!target.isConnected)return;
                        index=window.localMap.index(pack,true);
                        if(!area.id.startsWith("["))searchIndexes.set(area.id,index);
                    }
                    const hits=index.search(localQuery(text,area),[0,0],spoken);
                    for(const hit of hits.slice(0,5)){
                        const i=others.push({area,hit})-1;
                        target.insertAdjacentHTML("beforeend",'<button class="item" data-act="other-'+i+'">'+icon("location_on")+
                            '<span>'+escape(hit.name)+'<small>'+escape(hit.postal?.locality||hit.kind)+' · '+escape(area.name)+'</small></span></button>');
                    }
                }catch(_){incomplete=true;}
            }
            if(target.isConnected && !areas.length && !results.length && !others.length && q.length>=3){
                try{
                    await locationOverview.load();
                    if(!target.isConnected)return;
                    for(const city of locationOverview.cities(text).slice(0,4)){
                        const row=document.createElement("button");row.className="item";
                        row.innerHTML=icon("download")+"<span>"+escape(city.name)+"<small>Download neighborhood · 3 × 3 km</small></span>";
                        row.onclick=()=>offer(city);
                        target.append(row);
                    }
                    if(target.childElementCount){$(".content small").textContent="Available to download";return;}
                }catch(_){incomplete=true;}
            }
            if(target.isConnected && !results.length)$(".content small").textContent=areas.length||others.length?"Available offline":
                incomplete?"Some maps could not be searched":"No matches in offline maps. Check coverage in Maps.";
        },160);
    }
    async function chooseArea(id,hit){
        if(id!==activeId && (tracking||from||itinerary||destination) && !confirm("Switch maps and end this route?"))return;
        if(id===activeId){leaveOverview();home();$("input").value="";return explore();}
        const query=$("input").value;
        try{
            if(!await openRegion(id))return;
            if(hit){$("input").value=query;select(hit);}
        }
        catch(_){toast("Could not open this offline map.");}
    }
    function leaveOverview(){
        if(!outside)return;
        outside=null;home();
        field.classList.remove("overview");
        $("canvas").setAttribute("aria-label","Street map of "+regionName);
        $(".credit").textContent=data.region?"© OpenStreetMap contributors · Overture · Maps":"© OpenStreetMap contributors · Overture · ANNCSU";
        render();
    }
    function locate(startup=false,nearRequest=null){
        if(tracking){if(gps){center=gps.slice();render();}return;}
        moved=false;
        const request=++locationRequest;
        const current=()=>request===locationRequest;
        const failed=error=>{
            if(!current())return;
            $(".notice").textContent="";
            panel(error?.code===1?"Location permission needed":"Location unavailable",
                error?.code===1?"Allow Location while using MR Map in Android settings, or choose an offline map.":
                    "Turn on device location and retry, or choose an offline map.",
                button("gps","my_location","Retry","primary")+button("data","map","Offline maps"));
        };
        if(!navigator.geolocation)return failed();
        if(startup)panel("Finding your location…","Using this device’s GPS. Your position stays on this device.",
            button("data","map","Choose an offline map"));
        else toast("Finding your position…");
        navigator.geolocation.getCurrentPosition(async pos=>{
            if(!current())return;
            const {latitude,longitude,accuracy}=pos.coords;
            if(![latitude,longitude,accuracy].every(Number.isFinite)||Math.abs(latitude)>90||Math.abs(longitude)>180||accuracy<0)return failed();
            const label=latitude.toFixed(5)+", "+longitude.toFixed(5)+" · ±"+metres(accuracy);
            $(".notice").textContent="";
            const covers=([w,s,e,n])=>longitude>=w&&longitude<=e&&latitude>=s&&latitude<=n;
            const local=inside(project(latitude,longitude));
            let match;
            if(!local || (startup && !activeId.startsWith("["))){
                try{
                    const area=id=>{const [w,s,e,n]=JSON.parse(id);return (e-w)*(n-s);};
                    match=(await regionFiles.list()).filter(id=>covers(JSON.parse(id))).sort((a,b)=>area(b)-area(a))[0];
                }catch(_){}
                if(!current())return;
            }
            if(!local || match!==undefined){
                match??=bundled.find(a=>covers(a.bounds))?.id;
                if(!current())return;
                if((from||itinerary) && !confirm("Switch maps and end this route?"))return;
                if(match===undefined){
                    stopGuide();gps=picked=from=itinerary=null;
                    outside={latitude,longitude,accuracy,label};center=project(latitude,longitude);zoom=.003;moved=false;
                    field.classList.add("overview");
                    $("canvas").setAttribute("aria-label","Offline overview centered on my location");
                    $(".credit").textContent="Natural Earth · Regional overview";
                    explore();
                    try{await locationOverview.load();render();}
                    catch(_){if(current())toast("Overview unavailable. Your coordinates are below.");}
                    return;
                }
                try{if(!await openRegion(match,request))return;}
                catch(_){return failed();}
            }
            leaveOverview();
            gps=project(latitude,longitude);fixTime=Date.now();center=gps.slice();zoom=Math.max(1.25,zoom);
            if(nearRequest){
                $("input").value=nearRequest.text;
                return nearbyPlaces(nearRequest.text,gps,nearRequest.radius,true);
            }
            if(startup){
                picked={name:"My location",kind:"GPS ±"+metres(accuracy),point:gps};
                explore();
                panel("My location",regionName+" · "+label,
                    button("start","flag","Start here","primary")+button("share","share","Share pin"));
            }else select({name:"My location",kind:"GPS ±"+metres(accuracy),point:gps});
        },failed,{enableHighAccuracy:true,timeout:15000,maximumAge:0});
    }
    function stopVoice(){
        voiceSeq++;if(!recorder)return;recorder.stop();recorder=null;clearTimeout(speech);
        $('[data-act="mic"] .icon').textContent="mic";
        $('[data-act="mic"]').setAttribute("aria-label","Voice search");
    }
    async function listen(){
        if(recorder) {stopVoice();toast("Voice search stopped");return;}
        const bridge=window.localVoice, id=++voiceSeq;
        if(!bridge) return toast("Voice search requires Android WebView. Type a place instead.");
        recorder={stop(){bridge.onmessage=null;bridge.postMessage("cancel:"+id);}};
        bridge.onmessage=event=>{
            const {id:request,state,text}=JSON.parse(event.data);
            if(id!==voiceSeq || request!==id)return;
            if(state==="listening")return toast("Listening offline… Pause to search.");
            if(state==="partial")return toast(text);
            stopVoice();
            if(state==="cancelled")return;
            if(state==="denied")return toast("Allow microphone access in Android app settings to search by voice.");
            if(state==="busy" || state==="microphone")return toast("Microphone unavailable. Try again.");
            const query=(text||"").trim().replace(/^(find|search for)\s+/i,"").replace(/[.?!]+$/,"").trim();
            if(state!=="done" || !query)return toast("Could not recognize a place. Try again or type it.");
            search(query,true,true);
        };
        speech=setTimeout(()=>{stopVoice();toast("Voice search timed out. Try again.");},45000);
        $('[data-act="mic"] .icon').textContent="stop_circle";
        $('[data-act="mic"]').setAttribute("aria-label","Cancel voice search");
        toast("Starting offline voice search…");
        bridge.postMessage("start:"+id);
    }
    let watch=null,guideId=0,tracking=false,cueText="",muted=false;
    function stopGuide(){
        guideId++;
        if(watch!==null)navigator.geolocation.clearWatch(watch);
        watch=null;tracking=false;cueText="";walkGuide.reset();
    }
    async function startGuide(){
        if(!itinerary)return;
        if(!navigator.geolocation?.watchPosition)return toast("GPS unavailable on this device.");
        stopGuide();
        const id=guideId;
        try{await walkGuide.enable();}catch(_){return toast("Could not start offline voice. Use Steps.");}
        if(id!==guideId)return;
        muted=false;tracking=true;
        let track=walkGuide.tracker(itinerary),lastStatus="";
        cueText="Finding your location…";explore();walkGuide.prepare(itinerary.steps);walkGuide.say("start",itinerary.steps[0]);
        watch=navigator.geolocation.watchPosition(pos=>{
            if(id!==guideId)return;
            const {latitude,longitude,accuracy}=pos.coords;
            const p=project(latitude,longitude);
            if(accuracy<=30 && !inside(p)){stopGuide();explore();return toast("Outside this map. Guidance stopped.");}
            const result=track(p,accuracy);
            const say=(...cues)=>{if(!muted)walkGuide.say(...cues);};
            if(result.status==="pause"||result.status==="uncertain"){
                cueText="Waiting for a reliable position";
                if(result.status==="pause" && lastStatus!=="pause")say("pause");
            }else if(result.status==="lost"){
                const updated=api.route(p,picked.point);
                if(updated && updated.startGap<35){
                    itinerary=updated;track=walkGuide.tracker(updated);walkGuide.prepare(updated.steps);say("reroute",updated.steps[0]);cueText="Route updated";
                }else{
                    if(lastStatus!=="lost")say("lost");
                    cueText="Off route · no connected path nearby";
                }
            }else if(result.status==="end"){
                stopGuide();say("end");explore();return toast("End of mapped route. Check the destination pin.");
            }else{
                gps=p;fixTime=Date.now();center=p.slice();zoom=Math.max(zoom,1.6);
                const step=result.step;
                cueText=metres(Math.max(0,result.remaining))+" · "+(step?step.label+" · "+step.name:"End of mapped route");
                if(result.status==="ahead")say("ahead",step,result.remaining);
                if(result.status==="turn")say("turn",step);
            }
            lastStatus=result.status;
            if(tab==="explore" && $('[data-act="stop-guide"]'))explore();else render();
        },()=>{if(id===guideId){stopGuide();explore();toast("Guidance stopped. Check GPS permission and signal.");}},
        {enableHighAccuracy:true,maximumAge:0,timeout:20000});
    }
    function history(){
        return JSON.parse(localStorage.getItem(personalKey+".destinations")||"[]");
    }
    function remember(p){
        try{
            const saved=history();
            saved.unshift({name:p.name,kind:p.kind,point:p.point,usedAt:Date.now()});
            localStorage.setItem(personalKey+".destinations",JSON.stringify(saved));
        }catch(_){toast("Device storage is full or unavailable. Destination not saved.");}
    }
    async function online(){
        const q=$("input").value.trim();
        if(q.length<2)return toast("Enter an address first.");
        const area=data;
        try{
            const state=await window.moquiDesktop?.state?.();
            if(data!==area || $("input").value.trim()!==q)return;
            if(!state?.signedIn)return panel("Online address search","Sign in to use your server’s geocoder.",button("account","person","Sign in"));
            const result=await window.moqui.request("/apps/maps/Browse/search",{method:"GET",params:{q}});
            if(data!==area || $("input").value.trim()!==q)return;
            const body=result.json;
            if(!body || body.errors)throw Error();
            const items=(body.results||[]).filter(p=>["geocoder","overture"].includes(p.kind) &&
                p.lat!=null && p.lon!=null && Number.isFinite(+p.lat) && Number.isFinite(+p.lon))
                .map(p=>({name:p.label,kind:[p.precisionText,p.sourceText].filter(Boolean).join(" · ")||"Online",point:project(+p.lat,+p.lon)}));
            if(!items.length)return toast(body.geocoder?.reason||"No address found. Check server coverage.");
            list("Online results",items);
        }catch(_){toast("Online search unavailable. Offline search still works.");}
    }

    function action(key) {
        if(key!=="mic") stopVoice();
        if(key!=="route-gps")locationRequest++;
        if(outside && ["start","saved","people","account"].includes(key))leaveOverview();
        if(key==="near-name" || key==="near-center"){
            $("input").blur();
            if(!inside(center))return planCenter(center);
            return nearbyPlaces(near?.text||$("input").value,center,near?.radius||1000);
        }
        if(near && key.startsWith("radius-")){
            $("input").blur();return nearbyPlaces(near.text,near.origin,+key.slice(7),near.gps);
        }
        if(near && key==="near-gps"){
            $("input").blur();
            if(!gps || Date.now()-fixTime>60000)return locate(false,near);
            center=gps.slice();return nearbyPlaces(near.text,gps,near.radius,true);
        }
        if(near && key==="close"){$("input").value="";$("input").blur();return explore();}
        if(key.startsWith("play-")){
            const cue=itinerary?.steps[Number(key.slice(5))];
            if(cue)return walkGuide.enable().then(()=>walkGuide.say("preview",cue)).catch(()=>toast("Audio unavailable."));
        }
        if(key.startsWith("area-"))return chooseArea(areas[Number(key.slice(5))].id);
        if(key.startsWith("other-")){
            const {area,hit}=others[Number(key.slice(6))];
            return chooseArea(area.id,hit);
        }
        if(key.startsWith("region-"))return chooseArea(regionIds[Number(key.slice(7))]);
        if(key.startsWith("pick"))return select(results[+key.slice(4)]);
        if(key.startsWith("find-"))return search(key.slice(5));
        switch(key){
        case "stop-guide":stopGuide();return explore();
        case "guide":return startGuide();
        case "preview-route":if(itinerary && !tracking)journey.preview(field,data,itinerary,picked.name);return;
        case "mute":muted=!muted;if(muted)walkGuide.silence();return explore();
        case "online":return online();
        case "history":return list("Destination history",history());
        case "erase":if(confirm("Clear destination history for this map on this device?"))localStorage.removeItem(personalKey+".destinations");return action("saved");
        case "directions":
            destination=picked;picked=null;$("input").value="";explore();return routeGPS();
        case "route-gps":return routeGPS();
        case "cancel-start":locationRequest++;picked=destination;destination=null;$(".notice").textContent="";return explore();
        case "close":
            if(outside && !field.classList.contains("searching") && $(".content h2").textContent==="My location")return regions();
            if(field.classList.contains("searching")){
                $("input").blur();$("input").value="";return explore();
            }
        case "clear": stopGuide();locationRequest++;destination=picked=from=itinerary=null; $("input").value=""; return explore();
        case "explore":return explore();
        case "saved":tab=key;return list("Saved on this device",pins);
        case "people":tab=key;return panel("People","Sign in to manage live sharing. Sharing a pin sends only a fixed point.",button("account","person","Open account","primary"));
        case "voice-model":return voiceModel();
        case "voice-install":return voiceModel(true);
        case "nearby":return nearby();
        case "browse":return browse();
        case "resize-section":return confirmDownload(candidate);
        case "plan-center":return planCenter(center);
        case "clear-stream":
            if(stream)stream.clear().then(()=>toast("Browsing cache cleared. Downloads kept."),()=>toast("Could not clear browsing cache."));
            return;
        case "toggle-stream":
            streaming=!streaming;moved=streaming;
            localStorage.setItem("map.stream",streaming?"on":"off");render();return regions();
        case "size-3":case "size-6":case "size-12":case "size-24":
            return confirmDownload({...candidate,km:Number(key.slice(5))});
        case "get-area":return startDownload();
        case "cancel-download":job?.abort();return regions();
        case "data":return regions().catch(()=>toast("Could not access device storage."));
        case "import":return $("#map-file").click();
        case "starter":return chooseArea("");
        case "utah":case "orem":case "missouri":return chooseArea(key);
        case "remove-region":return removeCurrent().catch(()=>toast("Could not remove the map."));
        case "credits":return (data.region ? Promise.resolve(data.region.credits) : fetch("/shell/start/credits.txt").then(r=>r.text()))
            .then(s=>panel("Map credits",regionName,"","<pre style='white-space:pre-wrap;overflow-wrap:anywhere'>"+escape(s)+"</pre>"));
        case "start":from=picked;picked=null;$("input").value="";return explore();
        case "walk":itinerary=api.route(from.point,picked.point);if(!itinerary)return toast("No connected walk found. Try a nearby entrance.");remember(picked);fit(itinerary.line);return explore();
        case "steps":return panel("Walking directions",metres(itinerary.metres)+" · Tap a step to hear it",button("explore","map","Map","primary"),
            itinerary.steps.map((s,i)=>'<button class="item" data-act="play-'+i+'">'+icon("volume_up")+(i+1)+". "+escape(s.label+" · "+s.name)+" · "+metres(s.metres)+"</button>").join(""));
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
            const text=outside?outside.latitude.toFixed(5)+", "+outside.longitude.toFixed(5):coord(picked.point);
            if(navigator.share)return navigator.share({text}).catch(err=>{if(err.name!=="AbortError")toast(text);});
            if(navigator.clipboard)return navigator.clipboard.writeText(text).then(()=>toast("Coordinates copied"),()=>toast(text));
            return toast(text);
        }
        case "account":return openAccount();
        case "mic":return listen().catch(()=>{stopVoice();toast("Voice input unavailable.");});
        case "gps":return destination?routeGPS():locate();
        case "plus":case "minus":
            moved=true;
            overview=false;zoom=Math.min(6,Math.max(.000035,zoom*(key==="plus"?1.5:1/1.5)));return render();
        case "home":if(outside){center=project(outside.latitude,outside.longitude);zoom=.003;return render();}home();return action("clear");
        }
    }
    function openAccount(){
        stopGuide();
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
            locationRequest++;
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
                zoom=Math.max(.000035,Math.min(6,zoom*next/Math.max(span,1)));span=next;
                const after=world(...mid);center=center.map((v,i)=>v+before[i]-after[i]);
            }
            moved=true;overview=false;bound();render();
        };
        canvas.onpointercancel=e=>{fingers.delete(e.pointerId);tap=null;};
        canvas.onpointerup=e=>{
            fingers.delete(e.pointerId);if(!tap){if(planning)updateSelection();return;}
            const p=world(...tap);tap=null;
            if(planning){center=p;bound();return updateSelection();}
            if(outside || !inside(p))return planCenter(p);
            if(near){
                const hit=results.find(poi=>distance(poi.point,p)<=17/zoom);
                if(hit)select(hit);
                return;
            }
            let found=null,gap=16/zoom;
            for(const point of api.points){const d=distance(p,point.point); if(d<gap){found=point;gap=d;}}
            select(found||{point:p,name:"Dropped pin",kind:"Coordinates"});
        };
    }
    async function voiceModel(download=false){
        const speech=window.moquiDesktop?.speech;
        try{
            const catalog=await speech.models();
            const model=catalog.models.find(m=>m.mode==="tts");
            if(!model || !catalog.built)throw Error();
            if(download && model.state!=="present"){
                await speech.download(model.id,true);
                return voiceModel();
            }
            const status=model.state==="present"?"Ready for offline street names":model.state;
            panel("Offline voice",model.id+" · "+status,button("voice-model","refresh","Refresh"),
                "<p>One download for all maps. Allow about 2.5 GB on Wi-Fi. Short spoken cues work without the model.</p>"+
                (model.state==="present"?"":button("voice-install","download","Download on Wi-Fi","primary")));
        }catch(_){toast("Model unavailable. The bundled direction clips still work.");}
    }
    let candidate,job,transfer="";
    function nearby(){
        if(job)return downloadStatus();
        const point=outside?[outside.latitude,outside.longitude]:gps?degrees(gps):null;
        const here=([lat,lon])=>offer({lat,lon,name:"Near "+lat.toFixed(3)+", "+lon.toFixed(3)});
        if(point)return here(point);
        if(!navigator.geolocation)return toast("Location unavailable. Search for a city instead.");
        const request=++locationRequest;
        toast("Finding your position…");
        navigator.geolocation.getCurrentPosition(pos=>{
            if(request===locationRequest)here([pos.coords.latitude,pos.coords.longitude]);
        },()=>{if(request===locationRequest)toast("Location unavailable. Search for a city instead.");},
            {enableHighAccuracy:true,timeout:15000,maximumAge:0});
    }
    async function browse(){
        if(job)return downloadStatus();
        panel("Download a map","Search offline for a city or enter latitude, longitude.","",
            '<input id="city" type="search" placeholder="City or coordinates" aria-label="City or coordinates">'+
            '<div id="towns"></div>'+button("nearby","my_location","Use my location"));
        const input=$("#city"),target=$("#towns");
        input.focus();
        try{await locationOverview.load();}catch(_){target.textContent="City list unavailable. Enter coordinates.";}
        if(!input.isConnected)return;
        input.oninput=()=>{
            const q=input.value.trim();
            target.replaceChildren();
            if(q.length<2)return;
            const pair=/^([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)$/.exec(q);
            const choices=pair?[{name:q,lat:+pair[1],lon:+pair[2]}]:locationOverview.cities(q);
            for(const choice of choices){
                const row=document.createElement("button");
                row.className="item";row.textContent=choice.name;
                row.onclick=()=>offer(choice);
                target.append(row);
            }
            if(!choices.length)target.textContent="City not listed. Try coordinates or use your location.";
        };
        input.oninput();
    }
    async function offer(place){
        $(".notice").textContent="";
        if(job)return downloadStatus();
        try{areaDownload.create(place.name,place.lat,place.lon);}
        catch(err){return toast(err.message);}
        const ticket=locationRequest;
        let saved=[];
        try{saved=await regionFiles.list();}catch(_){return toast("Device storage unavailable.");}
        if(ticket!==locationRequest||job)return;
        const existing=saved.find(key=>{
            const [w,s,e,n]=JSON.parse(key);
            return place.lon>=w && place.lon<=e && place.lat>=s && place.lat<=n;
        });

        candidate=place;
        if(existing){
            panel("Already covered","An installed map includes this location.",
                button("reuse","map","Open map","primary")+button("new-center","download","Download new area"));
            $('[data-act="reuse"]').onclick=()=>chooseArea(existing);
            $('[data-act="new-center"]').onclick=()=>confirmDownload(place);
            return;
        }
        confirmDownload(place);
    }
    function planCenter(p){
        if(job)return downloadStatus();
        const [lat,lon]=degrees(p);
        return confirmDownload({lat,lon,name:"Map section",km:zoom<.012?24:zoom<.03?12:zoom<.08?6:3});
    }
    function updateSelection(){
        const [lat,lon]=degrees(center);
        if(Math.abs(lat-candidate.lat)>.00001 || Math.abs(lon-candidate.lon)>.00001){
            candidate={...candidate,name:"Map section",lat,lon};
            $(".content h2").textContent=candidate.name;
        }
        $(".content small").textContent=candidate.km+" × "+candidate.km+" km · "+lat.toFixed(4)+", "+lon.toFixed(4);
        render();
    }
    function confirmDownload(place){
        candidate={km:3,...place};
        panel(place.name,"",button("get-area","download","Download","primary")+button("browse","search","Change area"),
            '<div class="radii">'+[3,6,12,24].map(k=>'<button data-act="size-'+k+'" aria-pressed="'+(k===candidate.km)+'">'+k+' km</button>').join("")+'</div>'+
            "<p>Pan to position the square. Save streets, walking routes, places and addresses where available.</p>"+
            "<p>Keep open on Wi-Fi. Transfers can exceed 100 MB. Overture and AWS receive map file requests for this area.</p>");
        planning=true;field.classList.add("planning");moved=true;center=project(place.lat,place.lon);
        zoom=Math.max(.001,Math.min(width*.72,height*.31)/(candidate.km*1000));
        updateSelection();
    }
    function downloadStatus(){
        panel("Downloading map",candidate.name,button("cancel-download","close","Cancel download"),
            '<progress aria-label="Download in progress"></progress><p id="transfer">'+escape(transfer)+'</p>');
    }
    async function startDownload(){
        if(job)return downloadStatus();
        const controller=new AbortController();
        job=controller;transfer="Connecting to Overture…";downloadStatus();
        try{
            const bounds=areaDownload.create(candidate.name,candidate.lat,candidate.lon,candidate.km).pack.region.bounds;
            const savedId=JSON.stringify(bounds);
            if(await regionFiles.read(savedId)){
                if(!controller.signal.aborted)await openRegion(savedId);
                return;
            }
            if(controller.signal.aborted)return;
            const sectionName=candidate.name==="Map section" ? candidate.lat.toFixed(3)+", "+candidate.lon.toFixed(3) : candidate.name;
            const pack=await areaDownload.download({...candidate,name:sectionName.slice(0,66)+" · "+candidate.km+" km",signal:controller.signal,progress:(stage,count)=>{
                transfer=stage+" · "+(count/1048576).toFixed(1)+" MB received";
                if($("#transfer"))$("#transfer").textContent=transfer;
            }});
            if(controller.signal.aborted)return;
            const file=new File([JSON.stringify(pack)],"area.json");
            if(file.size>32*1024*1024)throw Error("This section exceeds 32 MB. Choose a smaller square.");
            const id=await regionFiles.install(file);
            if(!regionIds.includes(id))regionIds.push(id);
            if($("#transfer") && !controller.signal.aborted){
                const here=outside?[outside.latitude,outside.longitude]:gps?degrees(gps):null;
                if(!await openRegion(id))return;
                if(here && inside(project(...here))){
                    gps=project(...here);center=gps.slice();render();
                }
                toast("Available offline · "+pack.places.length+" searchable places and addresses");
            }else toast("Map saved. Open it in Maps.");
        }catch(error){
            if(!controller.signal.aborted){
                if($("#transfer"))panel("Download failed",String(error.message||error).slice(0,200),
                    button("get-area","refresh","Retry","primary")+button("resize-section","crop_free","Resize section")+button("data","map","Offline maps"));
                else toast("Map download failed. Your previous maps are unchanged.");
            }
        }finally{job=null;}
    }
    async function regions(){
        tab="explore";
        panel("Offline maps",job?transfer:"Stored on this device · Overture "+data.release,
            button("browse","download",job?"View download":"Download map","primary")+
            button("nearby","my_location","Near me"),
            button("plan-center","crop_free","Download map section")+
            button("toggle-stream","cloud","Stream map · "+(streaming?"On":"Off"))+
            '<small>Browsing saves recent tiles on this device. Streaming sends visible map areas to Overture on AWS.</small>'+
            '<input id="map-file" type="file" accept=".json,application/json" hidden>'+
            '<div class="eyebrow">On this device</div><div id="installed"></div>'+
            (activeId.startsWith("[")?button("remove-region","delete","Remove current map"):"")+
            button("voice-model","volume_up","Offline voice")+button("credits","info","Data licenses")+
            button("clear-stream","delete_sweep","Clear browsing cache")+button("import","file_open","Import file")+button("account","person","Account maps"));
        const target=$("#installed");
        $("#map-file").onchange=async e=>{
            const file=e.target.files[0];
            if(!file)return;
            try {await switchRegion(await regionFiles.install(file));}
            catch(_){toast("Map not installed. Check the file, size and available storage.");}
        };
        target.innerHTML=bundled.map(a=>button(a.id||"starter",a.id===activeId&&!outside?"check_circle":"map",a.name,"item")).join("");
        regionIds=await regionFiles.list();
        for(const [i,id] of regionIds.entries()){
            const record=await regionFiles.read(id);
            if(!record)continue;
            const row=document.createElement("button");
            row.dataset.act="region-"+i;row.className="item";
            row.innerHTML=icon(id===activeId&&!outside?"check_circle":"offline_pin")+"<span>"+escape(record.name)+
                "<small>"+(new Blob([record.raw]).size/1048576).toFixed(1)+" MB · On device</small></span>";
            target.prepend(row);
        }
    }
    async function removeCurrent(){
        if(!activeId || !confirm("Remove this map? Saved pins will stay on this device."))return;
        const old=activeId;
        await openRegion("");
        await regionFiles.remove(old);
    }
    async function switchRegion(id){
        try { await openRegion(id); }
        catch(_){toast("Could not open the selected map.");}
    }
    async function loadRegion(id){
        let next;
        if(id && bundled.some(a=>a.id===id)){
            next=await (await fetch("/shell/start/"+id+"-walk.json")).json();
            regionFiles.validate(next);
        }else if(id){
            const entry=await regionFiles.read(id);
            next=JSON.parse(entry.raw);
            if(regionFiles.validate(next)!==id)throw Error("Wrong map");
        }else{
            const response=await fetch("/shell/start/florence.json");
            if(!response.ok)throw Error("No starter data");
            next=await response.json();
        }
        return next;
    }
    async function openRegion(id,request){
        const ticket=++opening;
        const next=await loadRegion(id);
        if(ticket!==opening || (request!==undefined && request!==locationRequest))return false;
        leaveOverview();
        stopGuide();moved=false;planning=false;field.classList.remove("planning");data=next;activeId=id;
        regionName=data.region?.name || "Central Florence";
        ({degrees,project,inside,size}=projection(data.region));
        personalKey="map.device.pins.v1"+id;
        pins=[];
        try {
            localStorage.setItem("map.active",id);
            pins=JSON.parse(localStorage.getItem(personalKey)||"[]");
        }catch(_){}
        locationRequest++;destination=picked=from=itinerary=gps=null;results=[];home();
        api=window.localMap.index(data);
        for(const item of [...data.land,...data.roads]){
            const path=item[typeof item[1]==="string"?2:1];
            const xs=path.map(p=>p[0]),ys=path.map(p=>p[1]);
            item.box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
        }
        field.innerHTML='<canvas aria-label="Street map of central Florence"></canvas><div class="top"><form>'+icon("search")+
            '<input aria-label="Search Florence" type="search" placeholder="Search Florence" autocomplete="off">'+button("mic","mic","Voice search","",false)+'</form>'+
            '<div class="chips">'+button("data","offline_pin","Maps")+button("find-Trails","hiking","Trails")+button("find-Coffee","local_cafe","Coffee")+button("find-Restaurant","restaurant","Restaurants")+button("find-Museum","museum","Museums")+'</div></div>'+
            button("near-center","refresh","Search this area","area-refresh")+
            '<aside class="rail">'+button("gps","my_location","Locate","round",false)+button("plus","add","Zoom in","round",false)+button("minus","remove","Zoom out","round",false)+button("home","center_focus_strong","Reset","round",false)+'</aside>'+
            '<section class="panel"><div class="ruler"></div><span class="tile-state" hidden></span><div class="credit">© OpenStreetMap contributors · Overture · ANNCSU</div><div class="notice" role="status"></div><div class="content"></div><nav>'+
            button("explore","explore","Explore")+button("saved","bookmarks","Saved")+button("people","group","People")+'</nav></section>';
        $("canvas").setAttribute("aria-label","Street map of "+regionName);
        $("input").placeholder="Search places, addresses or maps";
        $("input").setAttribute("aria-label","Search places, addresses or maps");
        if(data.region)$(".credit").textContent="© OpenStreetMap contributors · Overture · Maps";
        field.onclick=e=>{const b=e.target.closest("[data-act]");if(b)action(b.dataset.act);};
        $("form").onsubmit=e=>{e.preventDefault();stopVoice();$("input").blur();search($("input").value);};
        $("input").oninput=e=>{locationRequest++;stopVoice();if(e.target.value.trim().length>=2)search(e.target.value,false); else explore();};
        gestures($("canvas"));explore();return true;
    }
    async function boot(){
        field.innerHTML='<div class="loading">Opening offline map…</div>';
        let id;
        try {id=localStorage.getItem("map.active");}catch(_){}
        if(id) {
            try {await openRegion(id);}
            catch(_){await openRegion("");toast("Could not restore the selected map.");}
        } else await openRegion("");
        locate(true);
        document.addEventListener("visibilitychange",()=>{if(document.hidden){stopVoice();if(tracking){stopGuide();explore();toast("Guidance stopped. Keep the map open.");}else walkGuide.silence();}});
        window.addEventListener("resize",render);
    }
    boot().catch(err=>{console.error(err);field.innerHTML='<div class="loading">Starter map unavailable. '+button("account","person","Open account","primary")+'</div>';field.onclick=openAccount;});
})();
