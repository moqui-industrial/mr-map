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
    function progress(route,point) {
        let along=0,best={gap:Infinity,at:0};
        for(let i=1;i<route.line.length;i++){
            const a=route.line[i-1], b=route.line[i],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
            if(!len)continue;
            const ratio=Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/(len*len)));
            const gap=distance(point,[a[0]+ratio*dx,a[1]+ratio*dy]);
            if(gap<best.gap)best={gap,at:along+ratio*len};
            along+=len;
        }
        return best;
    }
    function tracker(route){
        let cursor=1, warned=-1, misses=0, previous=0;
        return (point,accuracy)=>{
            if(!Number.isFinite(accuracy)||accuracy>30)return {status:"pause"};
            const {at,gap}=progress(route,point);
            if(gap>Math.max(25,accuracy*1.5))return {status:++misses>=3?"lost":"uncertain"};
            misses=0;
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
    let ctx, sounds, playing=[];
    async function enable(){
        ctx ||= new AudioContext();
        await ctx.resume();
        if(!sounds){
            const bank=await (await fetch("/shell/start/voice.json")).json();
            const pairs=await Promise.all(Object.entries(bank).map(async ([id,b64])=>{
                const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
                return [id,await ctx.decodeAudioData(bytes.buffer)];
            }));
            sounds=Object.fromEntries(pairs);
        }
    }
    function silence(){
        for(const source of playing)source.stop();
        playing=[];
    }
    function say(...keys){
        silence();
        let at=ctx.currentTime;
        for(const key of keys){
            const source=ctx.createBufferSource();
            source.buffer=sounds[key];source.connect(ctx.destination);source.start(at);
            at+=source.buffer.duration;playing.push(source);
        }
    }
    return {turn,maneuvers,progress,tracker,enable,say,silence};
})();
