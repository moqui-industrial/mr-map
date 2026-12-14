// Offline route playback. Positions are metres along the walking graph, never GPS fixes.
window.journey=(()=>{
    function path(line){
        const points=[line[0]],offsets=[0];
        for(const p of line.slice(1)){
            const span=localMap.distance(points.at(-1),p);
            if(span){points.push(p);offsets.push(offsets.at(-1)+span);}
        }
        const length=offsets.at(-1);
        function at(d){
            if(d<=0)return points[0];
            if(d>=length)return points.at(-1);
            let lo=0,hi=offsets.length-1;
            while(hi-lo>1){
                const mid=(lo+hi)>>1;
                if(offsets[mid]<=d)lo=mid;else hi=mid;
            }
            const t=(d-offsets[lo])/(offsets[hi]-offsets[lo]);
            return points[lo].map((v,i)=>v+(points[hi][i]-v)*t);
        }
        function heading(d,span){
            const a=at(d-span),b=at(d+span);
            return Math.atan2(b[0]-a[0],a[1]-b[1]);
        }
        return {length,at,heading};
    }
    function preview(field,data,route,name){
        const track=path(route.line);
        if(!track.length)return;
        const view=document.createElement("dialog");
        view.className="journey";
        view.innerHTML='<canvas aria-label="Animated walking route"></canvas><header><small>Walking route preview · Simulation</small><strong></strong></header>'+
            '<footer><small></small><progress aria-label="Route progress"></progress><div><button class="primary">Pause</button><button>2D</button><button>Close</button></div></footer>';
        field.append(view);
        view.querySelector("strong").textContent=name;
        const canvas=view.querySelector("canvas"),ctx=canvas.getContext("2d");
        const [pause,tilt,close]=view.querySelectorAll("button");
        const bar=view.querySelector("progress"),label=view.querySelector("footer small");
        bar.max=track.length;
        let d=0,angle=track.heading(0,14),flat=false,frame=0,last=0,paused=false;
        // Cache the local ground texture. A perspective camera projects it in horizontal strips.
        const ground=document.createElement("canvas"),g=ground.getContext("2d");
        ground.width=ground.height=2048;
        let anchor;
        function paint(pos){
            anchor=pos;
            const [x,y]=pos;
            g.setTransform(2,0,0,2,1024-x*2,1024-y*2);
            g.fillStyle="#172b36";g.fillRect(x-512,y-512,1024,1024);
            const box=item=>item.box[2]>=x-512 && item.box[0]<=x+512 && item.box[3]>=y-512 && item.box[1]<=y+512;
            function line(points){
                g.beginPath();
                for(const [u,v] of points)g.lineTo(u,v);
            }
            for(const item of data.land){
                if(!box(item))continue;
                line(item[1]);g.fillStyle=({water:"#12516c",land_use:"#1d4642",building:"#324451"})[item[0]]||"#263e47";g.fill();
            }
            g.lineJoin=g.lineCap="round";
            for(const item of data.roads){
                if(!box(item))continue;
                const small=["footway","path","steps","cycleway"].includes(item[0]);
                line(item[2]);g.lineWidth=small?1.5:6;g.strokeStyle=small?"#527079":"#3c5765";g.stroke();
            }
            line(route.line);g.lineWidth=8;g.strokeStyle="#102d39";g.stroke();
            g.lineWidth=5;g.strokeStyle="#33e4cc";g.stroke();
            g.lineWidth=1;g.strokeStyle="#d2fff1";g.stroke();
            g.beginPath();g.arc(...track.at(track.length),6,0,Math.PI*2);g.fillStyle="#ff965a";g.fill();
        }
        // Rotate the ground once per frame. The vehicle uses a separate 3D mesh.
        const tile=document.createElement("canvas"),t=tile.getContext("2d");
        tile.width=tile.height=1024;
        function draw(now){
            frame=0;
            if(!view.open)return;
            const dt=last?Math.min(80,now-last)/1000:0;last=now;
            if(!paused)d=Math.min(track.length,d+dt*Math.min(48,track.length/12));
            const pos=track.at(d),target=track.heading(d,14);
            angle+=Math.atan2(Math.sin(target-angle),Math.cos(target-angle))*(1-Math.exp(-dt*9));
            if(!anchor || localMap.distance(anchor,pos)>125)paint(pos);
            const w=view.clientWidth,h=view.clientHeight,r=Math.min(1.5,devicePixelRatio||1);
            if(canvas.width!==Math.round(w*r)||canvas.height!==Math.round(h*r)){
                canvas.width=Math.round(w*r);canvas.height=Math.round(h*r);
            }
            ctx.setTransform(r,0,0,r,0,0);
            ctx.fillStyle="#172b36";ctx.fillRect(0,0,w,h);
            const yaw=flat?0:angle,cx=w/2,cy=h*.54;
            t.setTransform(1,0,0,1,512,512);t.rotate(-yaw);
            t.drawImage(ground,2*(anchor[0]-pos[0])-1024,2*(anchor[1]-pos[1])-1024);
            const scale=Math.max(w/485,h/560,2.4),pitch=flat?0:Math.PI*.31;
            const cos=Math.cos(pitch),sin=Math.sin(pitch),f=h*.72;
            const depth=y=>y/(scale*(cos+y*sin/f));
            if(flat)ctx.drawImage(tile,cx-256*scale,cy-256*scale,512*scale,512*scale);
            else{
                for(let y=0;y<h;y+=2){
                    const v=depth(cy-y),u=depth(cy-y-2);
                    if(v>255 || u< -255)continue;
                    const width=512*scale/(1+v*scale*sin/f);
                    ctx.drawImage(tile,0,512-2*v,1024,2*(v-u),cx-width/2,y,width,2.5);
                }
                const fog=ctx.createLinearGradient(0,0,0,cy*.72);
                fog.addColorStop(0,"#092133");fog.addColorStop(.35,"#173749ed");fog.addColorStop(1,"#17374900");
                ctx.fillStyle=fog;ctx.fillRect(0,0,w,cy*.72);
            }
            vehicle(ctx,cx,cy,track.heading(d,5)-yaw,cos,sin,now);
            bar.value=d;
            const text=Math.round(d)+" / "+Math.round(track.length)+" m · © OpenStreetMap · Overture";
            if(label.textContent!==text)label.textContent=text;
            if(d>=track.length){paused=true;pause.textContent="Replay";}
            if(!paused)frame=requestAnimationFrame(draw);
        }
        function redraw(){if(!frame)frame=requestAnimationFrame(draw);}
        pause.onclick=()=>{
            if(d>=track.length){d=0;angle=track.heading(0,14);}
            paused=!paused;last=0;pause.textContent=paused?"Resume":"Pause";redraw();
        };
        tilt.onclick=()=>{flat=!flat;tilt.textContent=flat?"3D":"2D";redraw();};
        close.onclick=()=>view.close();
        const hide=()=>{if(document.hidden && !paused)pause.click();};
        document.addEventListener("visibilitychange",hide);
        window.addEventListener("resize",redraw);
        view.onclose=()=>{
            cancelAnimationFrame(frame);view.remove();ground.width=tile.width=0;
            window.removeEventListener("resize",redraw);document.removeEventListener("visibilitychange",hide);
        };
        view.showModal();redraw();
    }
    function vehicle(ctx,cx,cy,yaw,cos,sin,time){
        ctx.save();ctx.translate(cx,cy);
        const c=Math.cos(yaw),s=Math.sin(yaw);
        function project([x,y,z=0]){return [x*c-y*s,(x*s+y*c)*cos-z*sin];}
        function face(color,...points){
            ctx.beginPath();for(const p of points)ctx.lineTo(...project(p));
            ctx.closePath();ctx.fillStyle=color;ctx.fill();
            ctx.lineWidth=.8;ctx.strokeStyle="#061018";ctx.stroke();
        }
        ctx.fillStyle="#06131fc9";ctx.beginPath();ctx.ellipse(0,4,23,34*cos,yaw,0,Math.PI*2);ctx.fill();
        face("#0b101a",[-10,-36],[10,-36],[21,3],[19,29],[-19,29],[-21,3]);
        for(const k of [-1,1]){
            face("#212d3c",[0,-35,4],[13*k,-31,5],[21*k,24,5],[0,26,7]);
            face("#0a1019",[12*k,-23,5],[19*k,-19,5],[21*k,25,6],[11*k,20,7]);
            face("#435363",[12*k,-20,5],[16*k,12,7],[23*k,32,18],[18*k,28,6]);
            face("#ffca66",[5*k,-32,5],[13*k,-30,6],[14*k,-27,6],[6*k,-29,5]);
        }
        face("#74a5b7",[-7,-19,7],[7,-19,7],[10,-3,15],[-10,-3,15]);
        face("#101a26",[-10,-3,15],[10,-3,15],[8,10,14],[-8,10,14]);
        face("#385467",[-8,10,14],[8,10,14],[11,20,7],[-11,20,7]);
        face("#111721",[-20,26,7],[20,26,7],[18,30],[-18,30]);
        for(const k of [-1,1])face("#ff513b",[6*k,27,6],[18*k,27,6],[17*k,29,3],[7*k,29,3]);
        const [x,y]=project([0,30,3]);
        ctx.shadowColor="#ff731d";ctx.shadowBlur=12;
        ctx.fillStyle="#ffba52";ctx.beginPath();ctx.arc(x,y,3+.6*Math.sin(time*.013),0,2*Math.PI);ctx.fill();ctx.restore();
    }
    return {path,preview};
})();
