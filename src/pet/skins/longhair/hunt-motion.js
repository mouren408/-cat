import { clamp, ease, arc, mix } from '../../motion.js';
import { waypoints, trials, sittingFrames, sittingPage } from './paths.js';
import { transitions } from './between.js';
import { palms } from './palms.js';
import { contactPoints } from './redrawn.js';

// 坐标系与画稿相同，原点是脚底。先在向右的局部场景排好动作，最后整场镜像。
export function reachOf(f,i) {
    const a = f.ink, r = f.rot*Math.PI/180;
    // 与 pages.js 取同一张补间纸稿，避免稀疏补间的手掌领先或落后判定。
    let k, hands, offset;
    if (a) {
        const rev=a.from>a.to;
        const pair=rev?a.to+'/'+a.from:a.from+'/'+a.to;
        const n=(transitions[pair]?.length||0)+1;
        const index=Math.round((rev?1-a.t:a.t)*n);
        k=rev?1-index/n:index/n;
        // 布偶在下巴前定格换掌，原先两端求平均会提前碰到蝴蝶。
        if (a.ragdoll && index>0 && index<n) {
            hands=contactPoints[pair];
            offset=(index-1)*4;
        }
    }
    const at = j => hands ? hands[offset+j] : a ? mix(palms[a.from][j],palms[a.to][j],k) : palms[f.pose][j];
    const dx = (at(i*2)-120)*(f.mirror?-1:1), dy = at(i*2+1)-200;
    return {x:f.x+dx*Math.cos(r)-dy*Math.sin(r),y:f.y+dx*Math.sin(r)+dy*Math.cos(r)};
}
const turns = /^(turn|quarter|cross|pivot|center|front)/;
const beds = {sit:'sit',loaf:'loaf',chin:'chin',sideRest:'side'};
const raised = {sit:'sitUp',loaf:'loafUp',chin:'chinLook',sideRest:'sideLook'};
const blank = (pose,mirror,x) => ({pose,mirror,x,y:0,rot:0});

// 一段只排到下一个能改变主意的位置。相邻纸稿、腾空位移和抓取窗口共用这只钟。
export function planMove(id, f, s, v, rand) {
    const {base,target,room,rear,height} = s;
    const beat = clamp(1.22-.003*v.excitement-.0018*v.energy+(rand()-.5)*.23,.72,1.33);
    const segments = [];
    let node = blank(f.pose,f.mirror,f.x), length=0;
    const clampX = x => clamp(x,Math.min(0,116-rear), Math.max(0,room-116));
    function line(pose, ms, mirror=node.mirror, toX=node.x) {
        const steps = waypoints(node,{pose,mirror},s.ragdoll);
        if (!steps.length) steps.push({pose,mirror});
        const fromX = node.x;
        for (const [j,next] of steps.entries()) {
            const end = blank(next.pose,next.mirror,mix(fromX,toX,(j+1)/steps.length));
            // 追逐有独立时钟，定格转身也必须整张落纸。三张 3/2/4 拍，不能让镜像早翻。
            const hold = trials.holds?.[next.pose];
            const sheet = hold || node.pose==='turnA3' || sittingFrames(node.pose,next.pose);
            const span = hold ? hold/1000 : beat*.001*(steps.length===1 ? ms : turns.test(next.pose)?28:j+1===steps.length?ms:51);
            segments.push({a:node,b:end,start:length,span,sheet});
            node=end;
            length+=span;
        }
    }
    const hold = ms => line(node.pose,ms);
    const chain = (str,dt) => str.split(' ').forEach(p=>line(p,dt));
    const stem = beds[base];
    const sitting = !!stem && !s.stood;
    const lift = () => sitting ? raised[base] : 'look';
    const dir = target.x>node.x+18?1:target.x<node.x-18?-1:node.mirror?-1:1;
    function face() {
        if (node.mirror!==(dir<0)) line('stand0',53,dir<0);
    }
    function travel(poses,ms,toX) {
        const start=node.x;
        poses.forEach((pose,j)=>line(pose,ms,node.mirror,mix(start,toX,(j+1)/poses.length)));
    }
    function walkTo(x,quick) {
        const gap=Math.abs(x-node.x);
        if (gap<.01) return;
        line('stand0',60,x<node.x);
        if (quick && gap>47) {
            line('swoop',68);
            travel(['dashPush','dashAir','dashCatch','dashGather','swoop'],74,x);
            line('stand0',88);
        } else {
            const n=Math.min(16,Math.max(3,Math.ceil(gap/12)));
            line('pushOff',76);
            travel(Array.from({length:n},(_,i)=>'walk'+(i%8)),62,x);
            line('brake',85);
            line('stand0',90);
        }
    }
    let launch=0,land=0,rise=0,angle=0,open=Infinity,close=-1;
    const aim = (lead,offset,max) => clampX(node.x+dir*clamp(
        dir*(target.x-node.x+clamp(target.vx*lead,-37,37))-offset,5,max));
    if (node.pose==='padDeep' && !['again','skid','seal','sky','leap','bank'].includes(id)) chain('padLoad padLift watch',65);
    if (id==='rest') {
        walkTo(0,false);
        line(s.entry,115,false);
        hold(245);
    } else if (id==='ignore') hold(750);
    else if (id==='pause') hold(390+rand()*630);
    else if (id==='peep') {
        line(stem?stem+'Peep':'blink',124);
        hold(480+rand()*780);
    } else if (id==='ear') {
        // 看蝶也保留这一侧的支点。不理它时更不能先转一次正脸。
        const tuned=s.entry!==base ? s.entry+'Ear' : stem+'Listen';
        line(sitting?tuned:'ear',62);
        hold(260+rand()*600);
    } else if (id==='look'||id==='wait') {
        line(lift(),98);
        hold(id==='wait'?860+rand()*1450:340+rand()*650);
    } else if (id==='tip') {
        const p=sitting?stem:'watch';
        line(p+'Tip',87);
        line(sitting?p+'Flick':p,93);
        line(p+'Tip',104);
        hold(302);
    } else if (id==='tilt') {
        line(sitting && base!=='sit'?stem+'Turn':'sitTilt',138);
        hold(416+rand()*500);
    } else if (id==='duck') {
        line('noseDuck',60,node.mirror,clampX(node.x-dir*14));
        hold(245);
        line('watch',130);
    } else if (id==='surprise') {
        line('lookHalf',142);
        hold(110);
        line('squint',51);
        line('cushion',39);
        line('stand0',121);
        hold(237);
    } else if (id==='sneak') {
        face();
        line('watch',77);
        travel(['sneak0','sneak1','sneak2','sneak3','sneak4','sneak5'],116,aim(.1,94,48));
        hold(335);
    } else if (id==='coil') {
        face();
        line('watch',84);
        line('coil',115);
        hold(180+rand()*443);
    } else if (id==='wiggle') {
        chain('wiggle coil wiggle coil',109);
        hold(208+rand()*357);
    } else if (id==='quit') {
        line('watch',89);
        line('sit',125);
        hold(716);
    } else if (id==='run'||id==='find') {
        walkTo(aim(.2,id==='run'?99:58,115),true);
        if (id==='find') {
            line('sniff',125);
            hold(633);
            line('lookBack',88);
            hold(355);
        }
    } else if (['test','swat','retry'].includes(id)) {
        face();
        const slow = id==='test';
        if (id!=='retry') line('watch',68);
        line('testLift',slow?150:49);
        line('testCurl',slow?178:48);
        open=length;
        line('testReach',slow?156:60);
        if (slow) hold(241);
        line('testTouch',slow?135:54);
        close=length;
    } else if (['sky','leap','again','bank'].includes(id)) {
        face();
        const high=id==='sky'||(id==='again'&&target.y<-96&&height>217);
        const bank=id==='bank';
        if (node.pose==='padDeep') line('padLoad',56);
        line('coil',id==='again'?48:82);
        if (high) line('skySet',78);
        else if (bank) chain('bankNear bankCross',60);
        else line('spring',69);
        launch=length;
        const reach = high?58:99;
        const goal = aim(.28,reach,high?91:108);
        const poses=high ? ['skyRise','skyKick','skyWide','skySweep','skyCup','skyFold','skyDown','padOut']
            : bank ? ['bankFar','bankStretch','bankCatch','bankPlant','padOut']
            : ['swoop','dashPush','dashAir','padOut'];
        travel(poses,high?77:bank?68:90,goal);
        land=length;
        rise=clamp(-target.y-(high?106:bank?39:22),high?24:7,Math.max(0,Math.min(high?102:44,height-158)));
        angle=dir*(high?-29:bank?-5:-6);
        open=mix(launch,land,high?.28:.16);
        close=mix(launch,land,high?.78:.94);

        chain('padBrace padDeep',56);
    } else if (id==='skid') {
        chain('skid skidSit skidBump skidUp skidStill',87);
        hold(650);
    } else if (id==='stretch') {
        line('stretch',175);
        hold(916);
    } else if (id==='seal') {
        line('trapSeal',91);
        hold(379+rand()*318);
    } else if (id==='peek') {
        chain('trapSniff trapCrack trapPeek',133);
        hold(525);
    } else if (id==='free') {
        line('trapFree',101);
        hold(155);
    } else if (id==='wash') {
        line('sitCup',132);
        chain('sitTaste sitLick sitTaste sitLick',143);
        hold(238);
        line(target.x<node.x?'sitBack':'sitUp',62);
        hold(692);
    } else throw Error(id);
    function sample(t) {
        const {a,b,start,span,sheet}=segments.find(piece=>t+(piece.sheet?1e-9:0)<piece.start+piece.span)||segments.at(-1);
        const u=clamp((t-start)/span);
        if (sheet) {
            const pose = sittingPage(a.pose,b.pose,u) || b.pose;
            return {...blank(pose,b.mirror,mix(a.x,b.x,u)),strike:false,inFlight:false};
        }
        const slow=span>.14 && a.x===b.x && u<1;
        const k=slow ? ease(Math.floor(u*span*30)/span/30) : mix(u,ease(u),.28);
        const h=land>launch?arc(clamp((t-launch)/(land-launch))):0;
        const out=blank(u<.5?a.pose:b.pose,b.mirror,mix(a.x,b.x,u));
        if (a.pose!==b.pose && u<1) out.ink={from:a.pose,to:b.pose,t:k,ragdoll:s.ragdoll};
        out.inFlight=h>0;
        out.rot=h*angle;
        out.y=-h*rise;
        out.strike=t>=open && t<=close;
        return out;
    }
    return {sample,length,attack:close>0,leap:land>0};
}
