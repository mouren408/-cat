import { phrasing } from './rest.js';

// 身体可以长久停住的支点。保留画稿里的朝向，松眼、听和动尾不必经过正脸。
const places = {
    sit: ['sitFar', 'sitLow', 'sitNearPaw', 'sitFarPaw'],
    loaf: ['loafFar', 'loafLow'],
    chin: ['chin', 'chinNest'],
    sideRest: ['sideRest'],
};
const original = {
    chin: { Half:'chinNarrow', Blink:'chinBlink', Ear:'chinListen', Tip:'chinTip' },
    sideRest: { Half:'sideNarrow', Blink:'sideBlink', Ear:'sideListen', Tip:'sideTip' },
};
export const landingPoses = Object.values(places).flat();
export function variant(pose, part) {
    return original[pose]?.[part] || pose + part;
}
const paw = pose => pose==='sitNearPaw' || pose==='sitFarPaw';
const topic = pose => pose.endsWith('Far') ? 'distance' :
    pose.startsWith('sit') || pose.startsWith('loaf') ? 'paws' : 'pillow';
const neutral = {energy:75, curiosity:55, excitement:10, patience:85, sleepiness:20};

// 心情从事件时钟只读一次。没有环境刺激时，同一块落脚面也可以一直是它的目标。
export function chooseLanding(base, mood=neutral, previous, random=Math.random) {
    const {sleepiness,curiosity,energy}=mood;
    if (base==='sideRest') return base;
    if (base==='chin') return random()<.48+sleepiness*.003 ? 'chinNest' : 'chin';
    const forward = .52 + .003*curiosity - .004*sleepiness;
    const target = previous && previous!=='pillow' && random()<.66 ? previous
        : random()<forward ? 'distance' : 'paws';
    if (target==='distance') return places[base][0];
    if (base==='sit' && random()<.65-energy*.002) return random()<.5?'sitNearPaw':'sitFarPaw';
    return places[base][1];
}

// 一次只计划到下一个能停稳的地方。一次小忙碌结束前还可以顺势做下一件，
// 例如垂眼以后挪掌、挪掌后只转一只耳。间隔和时长由同一阵精神头决定。
export function createIdle(base, mode, read, previous, random=()=>Math.random()) {
    const range=(lo,hi)=>lo+random()*(hi-lo);
    const mood=()=>read?.() || neutral;
    const initial=mood();
    let pose=chooseLanding(base,initial,previous,random), relaxed=false;
    let last, before, until=0, count=0, tempo=1;
    const quiet=mode==='quiet', rare=mode==='rare';
    let blinkDue, earDue;
    function settle() {
        return relaxed ? variant(pose,'Half') : pose;
    }
    function reset() {
        count=0;
        until=0;
    }
    function delay(now,first=false) {
        if (quiet) {
            blinkDue ??= now+range(12000,25000);
            earDue ??= now+range(40000,90000);
            return Math.max(100,Math.min(blinkDue,earDue)-now);
        }
        if (count && count<3 && now+960<until && (count===1 || random()<.57))
            return range(240,Math.min(until-now-610,820));
        reset();
        const {excitement,sleepiness}=mood();
        const long=random()<.4+sleepiness*.003-excitement*.0025;
        const rest=first ? range(2000,8400) : long ? range(17200,30100) : range(4300,11900);
        return rest*(rare?2:1);
    }
    function plan(now, request, canYawn=true) {
        const v=mood();
        const {energy,curiosity,excitement,sleepiness}=v;
        const steps=[];
        const step=(name,ms)=>steps.push([name,Math.round(ms*tempo)]);
        if (!count || request) {
            tempo=1.06+sleepiness*.0018-excitement*.0022+range(-.11,.11);
            until=now+range(2000,6000);
            count=0;
        }
        count++;
        const focus=topic(pose);
        const options=[];
        function offer(name,weight) {
            if (weight>0 && name!==last) options.push([name,weight*(name===before ? .32 : 1)]);
        }
        if (!request && quiet) {
            request=blinkDue<=earDue ? 'blink' : 'ear';
            if (request==='blink') blinkDue=now+range(12000,25000);
            else earDue=now+range(40000,90000);
        }
        if (!request) {
            // 下一件事先看目前注意力。不把换掌、舔爪和抬头当三个独立的钟。
            offer('blink',19+sleepiness*.28);
            offer('ear',13+curiosity*.11);
            offer('tail',6+excitement*.34);
            if (base==='sit' || base==='loaf') {
                if (focus!=='distance') offer('far',11+curiosity*.27);
                if (focus!=='paws') offer('low',14+sleepiness*.23);
            }
            if (base==='sit') {
                if (focus==='paws') offer('balance',28+(100-energy)*.09);
                if (focus==='paws' && excitement<55 && until-now>2300) offer('lick',12);
            }
            if (base==='chin') offer('pillow',19+sleepiness*.2);
            if (focus!=='distance' && base!=='sideRest') offer('sniff',7+curiosity*.09);
            if (count===1 && canYawn && sleepiness>=38) offer('yawn',sleepiness*.13);
            let ticket=random()*options.reduce((total,[,w])=>total+w,0);
            request=(options.find(([,w])=>(ticket-=w)<0) || options.at(-1))[0];
        }
        before=last;
        last=request;
        const start=pose;
        const detail=part=>variant(pose,part);
        function blink() {
            step(detail('Half'),range(162,300));
            step(detail('Blink'),range(290,720));
            step(detail('Half'),range(210,445));
            relaxed=random()<.08+sleepiness*.006;
        }
        function listen() {
            step(detail('Ear'),range(330,695));
        }
        if (request==='blink') blink();
        else if (request==='ear') listen();
        else if (request==='tail') step(detail('Tip'),range(345,638));
        else if (request==='notice') {
            // 同一阵出字只看一回。已卧下可以只动远耳，不为了看消息坐正。
            listen();
            if (curiosity+excitement*.35>sleepiness+range(-10,42)) {
                // 抬眼只借一下朝向，消息过去仍看回刚才的地方。
                const up={sit:'sitFar',loaf:'loafFar',chin:'chinLook',sideRest:'sideLook'}[base];
                step(up,range(700,1310));
            }
        } else if (request==='sniff') {
            const down={sit:'sitSniff',loaf:'loafDip',chin:'chinSniff'}[base];
            if (base==='sit' || base==='loaf') pose=places[base][1];
            step(pose,range(320,545));
            step(down,range(476,870));
        } else if (request==='lick') {
            pose='sitLow';
            step(pose,404);
            // 用原有洗爪的拍子，最后那张正脸半眨换成低头看刚洗过的爪子。
            const wash=phrasing('sit','lick',random);
            steps.push(...wash.steps.slice(0,-1));
        } else if (request==='yawn') {
            step(base==='sideRest'?'sideYawn':base+'Yawn',range(860,1160));
            relaxed=true;
        } else {
            if (request==='pillow') pose=pose==='chin'?'chinNest':'chin';
            if (request==='balance') {
                const near=pose==='sitFarPaw' || (!paw(pose) && random()<.5);
                pose=near?'sitNearPaw':'sitFarPaw';
            }
            if (request==='low') pose=places[base][1];
            if (request==='far') pose=places[base][0];
            relaxed=false;
            // 先把爪稳稳放下，才允许眼皮或耳朵响应，始终留在刚换到的那一边。
            step(pose,range(paw(pose)?960:690,1480));
            if (random()<.34 && now+steps[0][1]+1450<until) {
                if (sleepiness>excitement || random()<.5) blink();
                else listen();
            }
        }
        return {steps,tempo,name:request,from:start,to:pose,target:topic(pose),end:settle()};
    }
    return {plan,delay,reset,settle,get pose(){return pose;},get target(){return topic(pose);}};
}
