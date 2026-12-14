// The local grid has east-positive x and south-positive y.
window.walkGuide = (() => {
    const {distance} = window.localMap;
    const labels = {left:"Turn left", right:"Turn right", straight:"Continue straight",
        slightLeft:"Bear left", slightRight:"Bear right", back:"Make a U-turn", start:"Start walking", end:"End of mapped route"};
    function turn(previous,point,next) {
        const a=Math.atan2(point[1]-previous[1],point[0]-previous[0]);
        const b=Math.atan2(next[1]-point[1],next[0]-point[0]);
        const delta=Math.atan2(Math.sin(b-a),Math.cos(b-a))*180/Math.PI;
        if(Math.abs(delta)>155)return "back";
        if(Math.abs(delta)>50)return delta>0?"right":"left";
        if(Math.abs(delta)>25)return delta>0?"slightRight":"slightLeft";
        return "straight";
    }
    function maneuvers(edges) {
        const steps=[];
        let offset=0, lastShape, prefix=0;
        // Short junction connectors affect route length, but do not merit a spoken turn.
        for(const edge of edges){
            if(edge.cost<6 && (steps.length || edge!==edges.at(-1))){
                if(steps.length)steps.at(-1).metres+=edge.cost;
                else prefix+=edge.cost;
                offset+=edge.cost;
                continue;
            }
            const shape=edge.shape,point=shape[0],last=steps.at(-1);
            const before=lastShape?.slice().reverse().find(p=>distance(p,point)>4) || lastShape?.[0];
            const after=shape.find(p=>distance(p,point)>4) || shape.at(-1);
            const approach=before && [point[0]+before[0]-lastShape.at(-1)[0],point[1]+before[1]-lastShape.at(-1)[1]];
            const cue=approach?turn(approach,point,after):"start";
            if(last && last.name===edge.name && cue==="straight")last.metres+=edge.cost;
            else steps.push({point,name:edge.name,metres:edge.cost+prefix,offset:offset-prefix,cue,label:labels[cue]});
            prefix=0;
            offset+=edge.cost;
            lastShape=shape;
        }
        return steps;
    }
    function progress(route,point,previous=0) {
        let along=0,best={gap:Infinity,at:0};
        for(let i=1;i<route.line.length;i++){
            const a=route.line[i-1], b=route.line[i],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
            if(!len)continue;
            const ratio=Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/(len*len)));
            const gap=distance(point,[a[0]+ratio*dx,a[1]+ratio*dy]);
            const at=along+ratio*len;
            // A loop shares its start and finish. Keep the fix on the current leg.
            if((!route.trail || (at>=previous-30 && at<=previous+Math.min(80,route.metres*.4))) && gap<best.gap)best={gap,at};
            along+=len;
        }
        return best;
    }
    function tracker(route){
        let cursor=1, warned=-1, misses=0, previous=0, jump=null;
        return (point,accuracy)=>{
            if(!Number.isFinite(accuracy)||accuracy>30)return {status:"pause"};
            const {at,gap}=progress(route,point,previous);
            if(gap>Math.max(25,accuracy*1.5))return {status:++misses>=3?"lost":"uncertain"};
            misses=0;
            if(at>previous+100 && (jump===null || Math.abs(at-jump)>25)){
                jump=at;return {status:"uncertain"};
            }
            jump=null;
            const pos=Math.max(previous,at);
            previous=pos;
            if(route.metres-pos<10 && distance(point,route.line.at(-1))<18)return {status:"end"};
            while(route.steps[cursor]?.offset < pos-15)cursor++;
            const step=route.steps[cursor];
            if(!step)return {status:"on",remaining:route.metres-pos};
            const remaining=step.offset-pos;
            if(remaining<=10){cursor++;return {status:"turn",step,remaining:0};}
            if(remaining>=40 && remaining<=55 && warned!==cursor){warned=cursor;return {status:"ahead",step,remaining};}
            return {status:"on",step,remaining};
        };
    }
    let ctx, sounds, playing=[], device=null;
    let epoch=0, playback=0, steps=[], busy=false;
    const generated=new Map();
    const waiting=new Map();

    function meters(n){
        const value=Math.max(1,Math.round(n));
        return value+(value===1?" meter":" meters");
    }
    function instruction(kind,step,remaining){
        if(!step || !Object.hasOwn(labels,step.cue))return "";
        const name=String(step.name || "").replace(/[<>\x00-\x1F]/g," ").replace(/\s+/g," ").trim().slice(0,100);
        const street=/^(footway|path|pedestrian|residential|unclassified|tertiary|secondary|primary|trunk|cycleway|track|bridleway|service|living_street|unknown)$/i.test(name)
            ? "" : name.toLowerCase()==="steps" ? "the steps" : name;
        const onto=step.cue==="straight" || step.cue==="start" ? " on " : " onto ";
        const action=labels[step.cue]+(street?onto+street:"");
        if(kind==="ahead")return "In "+meters(remaining)+", "+action[0].toLowerCase()+action.slice(1)+".";
        return action+"."+(step.metres>=10?" Continue for "+meters(step.metres)+".":"");
    }
    function decode(b64){
        const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
        return ctx.decodeAudioData(bytes.buffer);
    }
    // The pronunciation dictionary accepts words, including numbered streets and metric distances.
    function numberWords(n){
        const small="zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
        if(n<20)return small[n];
        if(n>=1000000)return String(n).split("").map(v=>small[+v]).join(" ");
        const unit=n>=1000?1000:n>=100?100:10;
        const label=unit===10?["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"][Math.floor(n/10)]:
            numberWords(Math.floor(n/unit))+(unit===100?" hundred":" thousand");
        return label+(n%unit?" "+numberWords(n%unit):"");
    }
    let utterance=0;
    const embedded={
        speak(text){
            const bridge=window.localDirections;
            const id=String(++utterance);
            const words=text.normalize("NFD").replace(/[\u0300-\u036f]/g,"")
                .replace(/\d+/g,digits=>digits.length>6?digits.split("").map(d=>numberWords(+d)).join(" "):numberWords(+digits));
            return new Promise(resolve=>{
                function finish(audio){
                    clearTimeout(timer);
                    bridge.onmessage=null;
                    resolve({audio});
                }
                const timer=setTimeout(()=>finish(""),20000);
                bridge.onmessage=event=>{
                    if(event.data.startsWith(id+":"))finish(event.data.slice(id.length+1));
                };
                try{bridge.postMessage(id+":"+words);}catch(_){finish("");}
            });
        }
    };
    async function enable(){
        ctx ||= new AudioContext();
        await ctx.resume();
        if(!sounds){
            const bank=await (await fetch("/shell/start/voice.json")).json();
            sounds=Object.fromEntries(await Promise.all(Object.entries(bank).map(async ([id,b64])=>[id,await decode(b64)])));
        }
        // The general speech picker can choose a server. Keep navigation on the device bridge.
        const host=window.moquiDesktop?.speech;
        let next=window.localDirections?embedded:null;
        if(!next)try{
            const list=await host?.models();
            if(list?.built && list.models.some(m=>m.mode==="tts" && m.state==="present") && host.speak)next=host;
        }catch(_){ /* The packaged voice remains available. */ }
        if(next!==device){reset();device=next;}
    }
    function silence(){
        playback++;
        for(const source of playing)source.stop();
        playing=[];
    }
    function reset(){
        silence();
        epoch++;
        generated.clear();
        for(const pending of waiting.values())pending.resolve(null);
        waiting.clear();
        steps=[];
    }
    function play(buffers){
        let at=ctx.currentTime;
        for(const buffer of buffers){
            const source=ctx.createBufferSource();
            source.buffer=buffer;source.connect(ctx.destination);source.start(at);
            at+=buffer.duration;playing.push(source);
        }
    }
    // The Android bridge delivers a complete WAV per request. Limit CPU and memory use to one
    // outstanding inference and a small in-memory cache. Never play a result after route replacement.
    async function runQueue(){
        if(busy)return;
        busy=true;
        while(waiting.size){
            const [text,pending]=waiting.entries().next().value;
            const generation=epoch;
            let audio=null;
            try{
                const response=await device.speak(text,null);
                if(response?.audio && generation===epoch)audio=await decode(response.audio);
            }catch(_){ /* Missing weights, low memory or a backgrounded app. */ }
            if(generation!==epoch)continue;
            waiting.delete(text);
            if(audio){
                generated.set(text,audio);
                if(generated.size>8)generated.delete(generated.keys().next().value);
            }
            pending.resolve(audio);
        }
        busy=false;
    }
    function request(text){
        if(!device || !text)return Promise.resolve(null);
        if(generated.has(text))return Promise.resolve(generated.get(text));
        if(waiting.has(text))return waiting.get(text).promise;
        if(waiting.size>=5)return Promise.resolve(null);
        let resolve;
        const promise=new Promise(done=>{resolve=done;});
        waiting.set(text,{resolve,promise});
        runQueue();
        return promise;
    }
    function aheadOf(index){
        if(!device)return;
        for(const step of steps.slice(index,index+2)){
            request(instruction("turn",step));
            request(instruction("ahead",step,50));
        }
    }
    function prepare(routeSteps){
        reset();
        steps=routeSteps;
        aheadOf(1);
    }
    async function say(kind,step,remaining){
        silence();
        const current=playback;
        const text=instruction(kind,step,remaining);
        if(!text){play([sounds[kind]]);return;}
        if(kind==="preview"){
            const audio=await request(text);
            if(current!==playback)return;
            play([audio || sounds[step.cue]]);
            return audio?"generated":"clip";
        }
        const turn=generated.get(instruction("turn",step));
        if(kind==="ahead"){
            // Prefetch for the nominal 50 m warning. Only use its distance if it still rounds to 50 m.
            const audio=generated.get(text) || (Math.round(remaining/10)===5 && generated.get(instruction(kind,step,50)));
            play(audio?[audio]:[sounds.ahead,turn || sounds[step.cue]]);
        }else if(kind==="turn"){
            play([turn || sounds[step.cue]]);
            const i=steps.indexOf(step);
            if(i>=0)aheadOf(i+1);
        }else{
            play([sounds[kind]]);
        }
    }
    return {turn,maneuvers,progress,tracker,enable,say,silence,reset,prepare,instruction};
})();
