// 只给布偶的转身和坐下。原画保留原来的姿势名，收尾仍可从原图上的任意姿势改道。
import { act } from './actions.js';
import { turnArt } from './turn-art.js';
import { settleArt, settleSteps } from './settle-art.js';
import { trials, waypoints } from './paths.js';

const turn = ['turnA1', 'turnA2', 'turnA3'];
const sitting = ['standFar', ...Array.from({length:12}, (_,i) => 'settle' + String(i+1).padStart(2,'0')), 'sitFar'];
const labels = ['屈后膝','放低臀部','松开近掌','向后挪掌','近掌将落','换掌承重',
    '远掌提起','白尾绕到身侧','尾尖掠过后掌','远掌落稳','收尾贴近前掌','坐定望远'];
const sheets = new Map();
for (const [i,row] of settleSteps.entries()) {
    const a = sitting[i], b = sitting[i+1];
    sheets.set(a+'/'+b,row);
    sheets.set(b+'/'+a,[...row].reverse());
}
const holds = Object.fromEntries(turn.map((pose,i) => [pose, [3,2,4][i]*1000/60]));
const names = Object.fromEntries(labels.map((s,i)=>[sitting[i+1],s]));
Object.assign(names, { turnA1:'回头提爪', turnA2:'正面错掌', turnA3:'落掌换向' });

function sittingPath(from, to) {
    const start = sitting.indexOf(from.pose);
    const goal = sitting.indexOf(to.pose);
    if (start<0 || goal<0) return;
    const step = start < goal ? 1 : -1;
    return Array.from({length:Math.abs(goal-start)}, (_,i)=>({
        pose:sitting[start+(i+1)*step],mirror:!!from.mirror,
    }));
}

function plan(from,to) {
    const left = !!from.mirror, right = !!to.mirror;
    const stand = mirror => ({pose:'stand0',mirror});
    const i = turn.indexOf(from.pose);
    if (i>=0) {
        // 已抬掌就把这一小步落稳，打断也不从半侧面翻到另一面。
        return [...turn.slice(i+1).map(pose=>({pose,mirror:left})), stand(!left), ...plan(stand(!left),to)];
    }
    if (left!==right) {
        return [...plan(from,stand(left)),...turn.map(pose=>({pose,mirror:left})),stand(right),...plan(stand(right),to)];
    }
    const along = sittingPath(from,to);
    if (along) return along;
    if (from.pose.startsWith('settle')) {
        // 临时叫走时按已经落地的掌原路撑起。留在坐姿的请求则先把尾巴绕好。
        const stop = {pose:to.pose.startsWith('sit')?'sitFar':'standFar',mirror:left};
        return [...sittingPath(from,stop),...waypoints(stop,to)];
    }
    // 望远中恰好眨眼也先睁开，绕开旧的正脸、闭眼和低头借画。
    if (/^(?:stand[012]|standFar(?:Half|Blink)?|ready)$/.test(from.pose) && /^sitFar(?:Half|Blink|Tip|Ear)?$/.test(to.pose)) {
        const start={pose:'standFar',mirror:left}, end={pose:'sitFar',mirror:left};
        return [...waypoints(from,start),...sittingPath(start,end),...waypoints(end,to)];
    }
    return waypoints(from,to);
}

// 点播只给起点和落点。让桌宠走自然作息同一条路，也能被工作和手势打断。
const samples = {
    turnStudy: {
        cue:{entry:'stand0',duration:1.45},
        at:({time,mirror})=>act('pose',{pose:'stand0',mirror:time<.48?mirror:!mirror}),
    },
    settleStudy: {
        cue:{entry:'standFar',duration:3.9},
        at:({time,mirror})=>act('pose',{pose:time<.52?'standFar':'sitFar',mirror}),
    },
};
// 入睡会先用通用动作表选择起点。试映线上的图名只交给自己的过渡程序。
function sleepAnchor(pose) {
    if (holds[pose]) return 'stand0';
    return pose?.startsWith('settle') ? 'standFar' : pose;
}
export function installStudy() {
    Object.assign(trials, { art:turnArt+settleArt, holds, sheets, names, plan, samples, sleepAnchor });
}
