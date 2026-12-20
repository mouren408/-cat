import { wingStimulus } from '../../temper.js';
import { clamp, mix, ease } from '../../motion.js';
import { consider, percentages, settleChoice } from './choices.js';
import { planMove, reachOf } from './hunt-motion.js';

const faces=['不肯认输','小心翼翼','容易没兴趣','爱凑热闹'];
const still = new Set(['ignore','ear','peep','look','tip','pause','tilt','wait','rest']);
const noMemory = {familiar:0,caught:0,missed:0};
export function openingChoices(values,memory=noMemory) {
    const delta=wingStimulus(memory.familiar);
    const atFirstSight={...values};
    for (const k in delta) atFirstSight[k]=clamp(values[k]+delta[k],0,100);
    return percentages(consider(atFirstSight,memory,{}));
}

// 蝶先选好自己的航线。悬停、探路和突然折返都不询问猫的决定。
// 实验室固定的是这条自由飞行的航线。只有真的碰到掌心才会短暂离开它。
export function flight(fixed,draw) {
    const path = [
        [0,-78,-172],[.83,98,-192],[1.23,140,-150],[1.69,115,-176],
        [2.22,127,-172],[2.93,157,-56],[3.27,108,-31],[3.94,119,-38],
        [4.66,231,-82],[5.04,206,-103],[5.29,223,-92],[5.91,59,-102],
        [6.28,107,-171],[6.86,145,-180],[7.49,193,-63],[8.04,129,-34],
        [8.57,112,-39],[9.12,142,-87],[9.67,86,-191],[10.22,178,-222],
    ];
    if (!fixed) {
        const hesitant=draw()<.52;
        const tempo=.85+draw()*.3;
        for (const p of path) {
            p[0]=p[0]*tempo+(hesitant && p[0]>=2.22?.42:0);
            p[1]+=(draw()-.5)*39;
            p[2]+=(draw()-.5)*24;
        }
    }
    const end=path.at(-1)[0];
    function at(time,{room,rear,height}) {
        const t=clamp(time,0,end);
        const i=path.findIndex((p,j)=>j && p[0]>=t);
        const [a,x,y]=path[i-1], [b,u,v]=path[i];
        const k=ease((t-a)/(b-a));
        return {
            x:clamp(mix(x,u,k)+3.5*Math.sin(t*13),16-rear,room-16),
            y:clamp(mix(y,v,k)+4.6*Math.sin(t*11),16-height,-13),
        };
    }
    return {at,end};
}

// 在掌心的相对坐标里扫过两帧之间的线段。翅尖擦过收回的爪子不算抓到。
export function sweepDistance(a,b) {
    const dx=b.x-a.x, dy=b.y-a.y;
    const k=clamp(-(a.x*dx+a.y*dy)/(dx*dx+dy*dy||1));
    return Math.hypot(a.x+k*dx,a.y+k*dy);
}
const relative = (a,b) => ({x:a.x-b.x,y:a.y-b.y});
const blend = (a,b,k) => ({x:mix(a.x,b.x,k),y:mix(a.y,b.y,k)});
export function createHunt(temper,config={}) {
    const {random=Math.random,fixed=false,mirror=false,onChoice,base='sit',entry=base}=config;
    const bounds={room:config.room??310,rear:config.rear??220,height:config.height??276};
    const personality=faces[Math.floor(random()*faces.length)];
    const route=flight(fixed,random);
    let startMemory;
    const s={base,entry,personality,ragdoll:config.ragdoll,seen:new Set(),stage:'open'};
    // 一轮只有一次意外的机会，留给冲过头的落地，或追到一半突然鼻痒。
    let accident=random()<.05;
    const surpriseAt=accident ? 3.2+random()*3.1 : Infinity;
    let f={pose:entry,mirror:false,x:0,y:0,rot:0,inFlight:false,strike:false},time=0,started=0,id,move,finished=false,gone=false;
    let caught,escape,trail,atNose=-1,turned=-1,heading,lastSpot,attention=0;
    const sign=mirror?-1:1;
    const freeAt=t=>route.at(t,bounds);
    const departure=()=>Math.max(route.end,escape?escape.time+.91:0);
    function focus(t) {
        const point=freeAt(t);
        if (caught) {
            const a=reachOf(f,caught.hand);
            const grip=blend(a,reachOf(f,1-caught.hand),.5*ease((t-caught.time)/.25));
            const k=1-ease((t-caught.time)/.09);
            return {x:grip.x+k*caught.dx,y:grip.y+k*caught.dy};
        }
        if (!escape) return point;
        const dt=t-escape.time;
        const pos=blend(escape,point,ease(dt/.84));
        pos.y=Math.max(16-bounds.height,pos.y-37*Math.sin(Math.PI*clamp(dt/.84)));
        return pos;
    }
    function observe(t) {
        const {room,rear,height}=bounds;
        const p=focus(t);
        const q=focus(t-.065);
        const vx=(p.x-q.x)/.065,vy=(p.y-q.y)/.065;
        if (!caught && t<route.end) {
            if (Math.abs(vx)>96) {
                if (heading && Math.sign(vx)!==heading) turned=t;
                heading=Math.sign(vx);
            }
            if (Math.hypot(p.x-f.x-(f.mirror?-65:65),p.y+100)<39 && Math.abs(vx)>128) atNose=t;
        }
        const dx=p.x-f.x;
        Object.assign(s,{
            target:{...p,vx,vy},dx:Math.abs(dx),y:p.y,
            nearNose:t-atNose<.38,turning:t-turned<.46 || (dx*(f.mirror?-1:1)<-32),
            hover:Math.hypot(vx,vy)<86,hit:!!caught,flown:t>=departure(),
            surprise:accident && t>=surpriseAt,accident,
            room:(dx<0?rear+f.x:room-f.x)-116,height,
        });
        return p;
    }
    function candidates() {
        return consider(temper.read(),s.prev?temper.memory():startMemory,s);
    }
    function decide(t) {
        observe(t);
        const options=candidates();
        let ticket=random()*options.reduce((n,row)=>n+row.weight,0);
        const pick=options.find(row=>(ticket-=row.weight)<0)||options.at(-1);
        id=pick.id;
        started=t;
        move=planMove(id,f,{...s,...bounds},temper.read(),random);
        if (id==='free') {
            escape={...focus(t),time:t};
            caught=null;
        }
        if (!still.has(id)) s.stood=true;
        if (move.attack || ['run','sneak','coil'].includes(id)) s.tracked=true;
        if (id==='surprise' || id==='skid') accident=false;
        if (['rest','ignore','quit','wash'].includes(id)) s.stage='end';
        if (id==='duck') atNose=-1;
        if (id==='bank') turned=-1;
        onChoice?.({id,label:pick.label,why:pick.why,options:percentages(options),personality,time:t});
    }
    function complete() {
        settleChoice(temper,id);
        s.miss=move.leap && !caught;
        if (move.attack) temper.result(!!caught);
        s.charged=id==='coil'||id==='wiggle';
        s.before=s.prev;
        s.prev=id;
        s.seen.add(id);
        if (id==='rest') finished=true;
        move=null;
    }
    function advance(t) {
        if (finished) return;
        const dt=t-time;
        time=t;
        f=move.sample(t-started);
        let p=observe(t);
        if (f.strike && !caught && t<route.end-.08) {
            const offsets=[0,1].map(i=>relative(p,reachOf(f,i)));
            for (let hand=0;hand<(move.leap?2:1);hand++) {
                const d=offsets[hand];
                if (sweepDistance(trail?.[hand]||d,d)>15.4) continue;
                caught={hand,time:t,dx:d.x,dy:d.y};
                escape=null;
                break;
            }
            trail=offsets;
        } else trail=null;
        if (!caught && t<departure()) lastSpot=p;
        if (id==='rest'||id==='ignore'||(id==='wash'&&!['sitBack','sitUp'].includes(f.pose))) attention=Math.max(0,attention-dt*4);
        else attention=Math.min(1,attention+dt*14);
        if (t-started+1e-8>=move.length) {
            complete();
            if (!finished) decide(t);
        }
    }
    function preview() {
        if (finished || id==='rest') return [];
        // 只读推演。看概率不提前抽取下一步，也不重复结算状态。
        if (!move) return openingChoices(temper.read(),temper.memory());
        const next={...s,before:s.prev,prev:id,hit:!!caught,miss:move.leap&&!caught,charged:id==='coil'||id==='wiggle',
            seen:new Set([...s.seen,id])};
        const v=temper.read();
        settleChoice({add(d){for (const k in d) v[k]=clamp(v[k]+(d[k]||0),0,100);}},id);
        return percentages(consider(v,temper.memory(),next));
    }
    function step(t,space) {
        if (space) for (const key in bounds) if (Number.isFinite(space[key])) bounds[key]=space[key];
        if (!move && !finished) {
            startMemory=temper.memory();
            temper.wings();
            decide(0);
        }
        while (!finished && time<t-1e-8) advance(Math.min(t,time+1/120,started+move.length));
        gone=t>=departure();
        const p=focus(t);
        const side=f.mirror?-1:1;
        const k=ease((t-.04)/.26)*(caught?1:1-ease((t-departure()+.27)/.27));
        const gaze=t>=departure() && lastSpot?lastSpot:p;
        const hold=caught?ease((t-caught.time)/.14):escape?1-ease((t-escape.time)/.15):0;
        return {...f,choreographed:true,w:1,h:1,x:sign*f.x,rot:sign*f.rot,mirror:mirror!==f.mirror,
            gaze:attention*clamp(((gaze.x-f.x)*side-58)/66,-1,1),
            gazeY:attention*clamp((gaze.y-f.y+96)/74,-1,1),
            moth:k>0?{kind:'butterfly',x:sign*p.x,y:p.y,k:k*(1-.34*hold),
                angle:sign*18*Math.sin(9*t),wing:.65+.35*Math.sin(36*t)*(1-.73*hold)}:null};
    }
    return {base,entry,step,preview,get done(){return finished && gone;},
        get personality(){return personality;}};
}
