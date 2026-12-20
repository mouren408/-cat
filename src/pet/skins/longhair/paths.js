import { clamp, ease, arc } from '../../motion.js';

// 相邻两张才能互换。斜线分隔同一支撑姿态的眼神、尾尖或踏步相位。
// 预览的逐帧按钮、插件和实测箭头图都读这张表。
export const paths = [
    ['站立', 'stand0/stand1/stand2/blink/ready/purr/sniff'],
    ['抬眼', 'stand0/tailDown lookHalf look'],
    ['摸舒服', 'purr purrBase purrSway purrLift purrArc purrHigh purrHook delight'],
    ['坐着眨眼', 'sit sitHalf sitBlink'],
    ['坐着转耳', 'sit sitTune sitListen'],
    ['坐着扫尾', 'sit sitFlick sitTip'],
    ['趴着眨眼', 'loaf loafHalf loafBlink'],
    ['趴着转耳', 'loaf loafTune loafListen'],
    ['趴着扫尾', 'loaf loafFlick loafTip'],
    ['趴着回头', 'loaf loafFollow loafTurn'],
    ['逮尾尖', 'sitTip tailSpy tailCurl tailReady tailPin tailEscape tailFree tailCurl'],
    ['松开爪', 'tailSpy sitLower'],
    ['盯飞蛾', 'sit mothLeft mothHigh mothRight mothFar'],
    ['飞走了', 'mothLeft mothWait'],
    ['坐着看', 'sit sitTurn sitTwist sitBack'],
    ['歪头', 'sit sitAngle sitTilt'],
    ['抬头', 'sit sitGlance sitUp'],
    ['低头', 'sit sitLower sitDown sitSniff'],
    ['偏身坐', 'sit sitLean sitHip'],
    ['呵欠', 'sit sitHalf sitYawn'],
    ['舔爪', 'sit sitRaise sitCup sitTaste sitLick'],
    ['揣手看', 'loaf loafHalf/loafUp/loafDip/loafShift'],
    ['趴着呵欠', 'loafHalf loafYawn'],
    ['坐卧之间', 'seat seatBrace lower'],
    ['枕爪', 'prone chinLower chin chinLook/chinSniff'],
    ['枕爪眨眼', 'chin chinNarrow chinBlink'],
    ['枕爪转耳', 'chin chinTune chinListen'],
    ['枕爪扫尾', 'chin chinFlick chinTip'],
    ['枕爪回头', 'chin chinFollow chinTurn'],
    ['枕爪呵欠', 'chinLower chinYawn'],
    ['侧枕', 'chin chinSlip chinWrap shoulder chinCurve chinFan sideSink sideRest side/sideLook/sideYawn/sideLean'],
    ['侧身撑起前胸', 'sideRest/side sidePalm sidePush haunch'],
    ['侧卧眨眼', 'sideRest sideNarrow sideBlink'],
    ['侧卧转耳', 'sideRest sideTune sideListen'],
    ['侧卧扫尾', 'sideRest sideFlick sideTip'],
    ['侧卧回头', 'sideRest sideFollow sideTurn'],
    ['转身', 'stand0 lookBack turnIn quarter turn cross crossTrail crossFold crossHide pivot pivotFold center front'],
    ['行走', 'stand0 pushOff walk0/walk1/walk2/walk3/walk4/walk5/walk6/walk7 brake plant stand0'],
    ['听见动静', 'look hearRise tailLift tailUp alert hookTurn prick'],
    ['压耳', 'stand0 ear/squint/flat fluff stand1'],
    ['卧下', 'stand0 bend haunch hipFan hipCurve sweep hipWrap gather lower'],
    ['揣好前掌', 'lower prone foldFar onePaw foldNear nestle loaf tuck'],
    ['入睡', 'tuck tailRest nest nap/nap1/nap2/napTip'],
    ['坐起洗脸', 'gather seatFold seat lean sit/clear sitRaise sitCup paw wash rubCheek'],
    ['倒向一侧', 'purr incline tipOver slump side rollCurl rollSide rollFold halfRoll belly belly2/bellyRest'],
    ['轻蹭', 'bellyLean bellyRest bellyRock'],
    ['撑起', 'slump tipOver incline bend'],
    ['踩好再趴', 'sniff mat matLeft matPatL matRight matPatR mat'],
    ['换掌', 'matPatR matLeft'],
    ['前掌落稳', 'matPatL mat bend'],
    ['伸腰', 'stand0 reach lengthen stretch'],
    ['蹬腿', 'coil spring swoop'],
    ['快跑', 'swoop dashPush dashAir dashCatch dashGather swoop'],
    ['追光', 'stand0 reach watch/watchTip wiggle/coil spring swoop bat watch'],
    ['收爪', 'watch braceFan braceCurve braceTail braceWrap brace lower'],
    ['扑球、扒骰', 'watch swoop swat watch'],
    ['看打字', 'watch peer peerDown peekL/peekR/peekBlink peekTap'],
    ['离地', 'stand0 rise liftOff dangle held0/held1'],
    ['抖毛', 'stand0 shakeHead shakeRuff shakeBack shakeHip shakeTip stand0'],
    ['闻闻手', 'sniff nose bunt purr cheek'],
    ['压耳甩尾', 'flat swish stand0'],
    ['轻抱', 'bellyRest bellyCatch bellyNibble'],
    ['放下屈膝', 'rise blink cushion'],
    ['拍拉杆', 'ready keyLift raise tap retract keyDown ready'],
    ['踩奶', 'swoop press kneadL/kneadR'],
    ['落地', 'swoop stand0 press fluff'],
    ['坐着偷看', 'sit sitPeep'],
    ['揣手偷看', 'loaf loafPeep'],
    ['枕爪偷看', 'chin chinPeep'],
    ['侧卧偷看', 'sideRest sidePeep'],
    ['试探', 'watch testLift testCurl testReach testTouch testPull testLift'],
    ['收爪', 'testPull watch noseDuck'],
    ['向上截蝶', 'coil skySet skyRise skyKick skyWide skySweep skyCup skyFold skyDown padOut'],
    ['短扑着地', 'swoop padOut dashAir'],
    ['再蓄力', 'padOut padBrace padDeep padLoad padLift coil padLoad'],
    ['站稳', 'padLift watch'],
    ['换肩扑', 'coil bankNear bankCross bankFar bankStretch bankCatch bankPlant padOut'],
    ['按住偷看', 'bat trapSeal trapSniff trapCrack trapPeek trapFree testLift'],
    ['松开又按上', 'padDeep trapSeal trapPeek'],
    ['轻压住', 'testTouch trapSeal'],
    ['一屁股坐下', 'padDeep skid skidSit skidBump skidUp skidStill haunch'],
    ['潜行', 'watch sneak0 sneak1 sneak2 sneak3 sneak4 sneak5 watch'],
    ['再潜行', 'sneak5 sneak0'],
    ['拱背', 'purr rubLift rubArch'],
    ['送头', 'purr rubNose rubPush bunt'],
    ['向后靠', 'cheek rubLean purr'],
    ['挽留', 'sit askCurl askReach askHold'],
    ['护肚', 'bellyRest bellyFold bellyGuard halfRoll'],
    ['拍地', 'flat tailSlap swish'],
    ['蹭到踩奶', 'purr mat kneadSoftL kneadSoftR mat'],
    // 每个歇脚点保留自己的眼高、远近耳和脚底。换一个局部不必先转回正脸。
    ['停步望远', 'stand0/ready standFar standFarHalf standFarBlink'],
    ['坐看远处', 'sit sitPass sitFar sitLow lean'],
    ['垂眼看爪', 'sitDown sitStudy sitLow sitLower'],
    ['垂眼洗脸', 'sitRaise sitLow sitHalf'],
    ['垂眼偏坐', 'sitLean sitLow sitAngle'],
    ['侧脸转头', 'sitTurn sitPass sitAngle'],
    ['侧脸抬眼', 'sitPass sitGlance'],
    ['近掌承重', 'sitLow sitNearLift sitNearPaw'],
    ['远掌承重', 'sitLow sitFarLift sitFarPaw'],
    ['揣手看远处', 'loaf loafPass loafFar loafLow nestle'],
    ['揣手垂眼', 'loafDip loafLow tuck'],
    ['揣手慢眨', 'loafShift loafLow loafHalf'],
    ['揣着侧头', 'loafFollow loafPass loafUp'],
    ['换一侧枕', 'chinLower chinNest chin'],
    ...['sitFar', 'sitLow', 'loafFar', 'loafLow', 'sitNearPaw', 'sitFarPaw', 'chinNest'].flatMap(base => [
        ['同向慢眨', base + ' ' + base + 'Half ' + base + 'Blink'],
        ['单耳听身后', base + ' ' + base + 'Ear'],
        ['仍看原处', base + ' ' + base + 'Tip'],
    ]),
];

const adj = new Map();
function link(a, b) {
    if (!adj.has(a)) adj.set(a, new Set());
    if (!adj.has(b)) adj.set(b, new Set());
    if (a !== b) {
        adj.get(a).add(b);
        adj.get(b).add(a);
    }
}
for (const [, line] of paths) {
    let last = [];
    for (const token of line.split(' ')) {
        const group = token.split('/');
        for (const pose of group) for (const other of [...group, ...last]) link(pose, other);
        last = group;
    }
}

// 拉杆两旁各有两张过渡。等距时去程优先抬腕，按下以后优先松肘。
adj.set('tap', new Set(['retract', 'raise']));

// 起步和停步承重脚不同。先迈出近侧前掌，顺着八个步相走，
// 任意一步被叫停都可接减速和并脚。不能靠倒放收脚跨过半圈。
for (let i = 0; i < 8; i++) {
    const id = 'walk' + i;
    if (i) adj.get('pushOff').delete(id);
    adj.get('brake').delete(id);
    adj.set(id, new Set(['walk' + ((i + 1) % 8), 'brake']));
}

// 起跑后先让前掌着地，打断时也按原顺序收回后腿，不能倒着飞回起点。
const dashCycle = ['dashPush', 'dashAir', 'dashCatch', 'dashGather'];
adj.get('swoop').delete('dashGather');
dashCycle.forEach((pose, i) => adj.set(pose, new Set([dashCycle[i + 1] || 'swoop'])));
// 短扑从腾空直接伸掌着地。平时跑步仍按原先的落脚顺序，也不能从落地倒飞。
adj.get('padOut').delete('dashAir');
adj.get('dashAir').add('padOut');

// 从已经画到的那一帧出发，随时可以改道。不会把被打断的动作排进队列。
const routes = new Map();
// 绕尾几张仍是同一副支撑。先沿这一段找邻居，别因为多画了尾巴，
// 就把本来能趴着完成的转向改道到站起、再趴下。
const sweepFrame = /^(?:hip|chin|brace)(?:Fan|Curve|Wrap)$/;
export function route(from, to) {
    if (from === to) return [];
    const key = from + ':' + to;
    if (routes.has(key)) return routes.get(key);
    const walking = from.startsWith('walk') && to.startsWith('walk');
    const tipping = ['slump', 'tipOver', 'incline'].includes(to);
    const queue = [from];
    const came = new Map([[from, null]]);
    for (const pose of queue) {
        for (const next of adj.get(pose)) {
            if (came.has(next)) continue;
            // 目标仍是迈步时，从第八步接回第一步，不抄经停步、起步的捷径。
            if (walking && next === 'brake') continue;
            if (pose === 'dashAir' && next === 'padOut' && to !== 'padOut') continue;
            // 只在被摸着踩奶时使用近路，自己找窝仍从嗅闻开始。
            if (pose === 'purr' && next === 'mat' && from !== 'purr' && !to.startsWith('kneadSoft')) continue;
            if (pose === 'mat' && next === 'purr' && to !== 'purr' && !from.startsWith('kneadSoft')) continue;
            // 侧倒和站起的支撑脚不同。只有专门查看侧倒的中间姿势才逆行这一段。
            if (pose === 'side' && next === 'slump' && !tipping) continue;
            came.set(next, pose);
            let end = next;
            while (end !== to && sweepFrame.test(end)) {
                const after = [...adj.get(end)].find(n => !came.has(n));
                if (!after) break;
                came.set(after, end);
                end = after;
            }
            if (end === to) {
                const steps = [];
                for (let p = to; p !== from; p = came.get(p)) steps.unshift(p);
                routes.set(key, steps);
                return steps;
            }
            if (!sweepFrame.test(end)) queue.push(end);
        }
    }
    throw Error('缺少姿势通路 ' + key);
}

// 布偶入口装入独立的定格纸稿。其他花色仍用原来的姿势图和补间。
export const trials = {};
export function sittingFrames(a, b) {
    return trials.sheets?.get(a+'/'+b);
}
export function sittingPage(a,b,u) {
    const row=sittingFrames(a,b);
    if (!row) return;
    // 一拍从对应的原画开始，下一张原画不能在旧帧号下提前出现。
    const index=Math.floor(u*(row.length+1)+1e-7);
    return index===0 ? a : index>row.length ? b : row[index-1];
}

export function waypoints(from, to, ragdoll = false) {
    // 中途切花色时，已经抬起的那只掌要先落稳，不能从试映画稿直接查旧姿势表。
    if (trials.plan && (ragdoll || trials.names[from.pose])) return trials.plan(from,to);
    const turn = !!from.mirror !== !!to.mirror;
    const via = route(from.pose, turn ? 'front' : to.pose);
    const nodes = via.map((pose) => ({ pose, mirror: !!from.mirror }));
    if (turn) {
        if (to.pose === 'front') nodes.push({ pose: 'front', mirror: !!to.mirror });
        else for (const pose of route('front', to.pose)) nodes.push({ pose, mirror: !!to.mirror });
    }
    return nodes;
}

// 重心在换图前先移动一点，耳朵与尾尖在下一张原画才收住。
const weight = {
    sitGlance: -1, sitUp: -2, sitLower: 1, sitDown: 2, sitSniff: 3, sitHip: 1,
    chinLower: 5, chin: 6, sideSink: 5, sideRest: 5,
    sidePalm: 4, sidePush: 3,
    bend: 1,
    haunch: 2,
    lower: 3,
    prone: 4,
    foldFar: 4.5,
    onePaw: 4,
    foldNear: 4.5,
    nestle: 5,
    loaf: 4,
    tuck: 5,
    tailRest: 5.5,
    seatFold: 1.5,
    nest: 6,
    nap: 7,
    napTip: 7,
    seat: 1,
    lean: 1.5,
    tipOver: 2,
    slump: 4,
    side: 5,
    rise: -2,
    liftOff: -4,
    reach: 1,
    stretch: 2,
    watch: 2,
    coil: 3,
    swoop: -1,
    bat: 3,
    swat: 2,
    turnIn: 1,
    turn: 2,
    front: 1,
};
// 眼、耳、尾尖已有独立的半程画稿，不能每换一张都带着全身上下跳。
const detail = /(?:Tune|Listen|Flick|Tip|Blink|Half|Narrow|Follow|Taste|Lick)$/;
const wag = /^(?:purr[A-Z]|hearRise|tailLift|tailUp|hookTurn|(?:hip|chin|brace)(?:Fan|Curve|Wrap)|cross[A-Z]|pivotFold)/;
const swing = /^(?:purrSway|purrLift|purrArc|purrHigh|tailLift|(?:hip|chin|brace)(?:Curve|Wrap)|crossFold|pivotFold)$/;
const turning = /^(?:turnIn|quarter|turn|cross\w*|pivot\w*|center|front)$/;
// 呼噜时只让关节和头颈动。松手后赖着不起来的那一小段也不能叠加整只平移。
const lying = /^(?:belly|roll|halfRoll)/;
export function shift(a, b, u, purring = false, ragdoll = false) {
    // 折腕时重心由画稿带走。不要再让承重掌随整只猫往两边滑。
    if (ragdoll && (a === 'foldFar' || b === 'foldFar' || a === 'foldNear' || b === 'foldNear')) return { x: 0, y: 0 };
    if (purring || lying.test(a) || lying.test(b)) return { x: 0, y: 0 };
    if (detail.test(a) || detail.test(b) || wag.test(a) || wag.test(b)) return { x: 0, y: 0 };
    if (a === 'purr' || b === 'purr' || a === 'blink' || b === 'blink') return { x: 0, y: 0 };
    const d = (weight[b] ?? 0) - (weight[a] ?? 0);
    const k = arc(ease(u));
    const x = b === 'foldFar' ? -2.2 : b === 'foldNear' ? 2.2 : 0;
    return { x: k * x, y: k * clamp(d || 0.55, -2, 2) };
}

export function director() {
    let current, edge, destination, remaining, gaze = 0, gazeY = 0, last;
    return (target, now, ragdoll = false) => {
        let tracking = false;
        if (target.timing?.eyes) {
            const k = 1 - Math.exp(-clamp(now - (last ?? now), 0, 17) / target.timing.eyes);
            function track(from, to = 0) {
                if (Math.abs(from - to) < .012) return to;
                tracking = true;
                return from + (to - from) * k;
            }
            target = { ...target, gaze: track(gaze, target.gaze), gazeY: track(gazeY, target.gazeY) };
        }
        last = now;
        gaze = target.gaze || 0;
        gazeY = target.gazeY || 0;
        // 追蝶已按相同的纸稿边安排好时钟。二次补间会使画出的手掌落后于判定。
        if (target.choreographed) {
            current = { pose:target.pose, mirror:target.mirror };
            destination = remaining = edge = null;
            return { frame:target, moving:false };
        }
        current ??= { pose: target.pose, mirror: target.mirror };
        // 连续迈步时身体已经前移，不要每抬一脚就把浏览器晚到的零头清掉。
        // 换动作时保留最后一段的时间，仍能沿这条边走完再收脚。
        if (edge?.stride && target.stepPhase != null) {
            if (target.pose !== edge.to.pose) edge.end = now;
            else {
                edge.start = now - target.span * target.stepPhase;
                edge.end = edge.start + target.span;
            }
        }
        // 定格画以毫秒结束，扣除上一拍的余数才能在 60 Hz 下精确保持 3 / 2 / 4。
        let heldUntil;
        if (edge && now + (edge.held ? .01 : 0) >= edge.end) {
            if (edge.held || edge.sitting) heldUntil = edge.end;
            current = edge.to;
            edge = null;
        }
        if (!edge && (target.pose !== current.pose || !!target.mirror !== !!current.mirror)) {
            // 同一目的地沿最初的支撑路径走完。比如经过 purr 时重新找路会误用
            // 只允许从它起步的踩奶近道。目标一变，当前这条边落稳后立即改道。
            if (!remaining?.length || destination.pose!==target.pose || destination.mirror!==!!target.mirror) {
                destination={pose:target.pose,mirror:!!target.mirror};
                remaining=waypoints(current,destination,ragdoll);
            }
            const distance=remaining.length;
            const next=remaining.shift();
            if (current.pose==='turnA3' && trials.plan) {
                current = next;
                return { frame:{...target,...current,ink:null}, moving:remaining.length>0 || tracking };
            }
            const held = trials.holds?.[next.pose];
            const sitting = sittingFrames(current.pose,next.pose);
            const stepping = next.pose.startsWith('walk');
            const waving = wag.test(current.pose) || wag.test(next.pose);
            const timing = !target.urgent && target.timing;
            const span = held || (sitting ? (target.urgent ? 38 : 85) : timing ? timing.ms
                : distance === 1 && target.span && !target.urgent ? target.span
                : target.urgent || next.pose.startsWith('dash') || current.pose.startsWith('dash') ? 28
                // 留出看向另一侧和最后停稳的时间，跨步中段快一点。
                : turning.test(current.pose) && turning.test(next.pose) ? 32
                : waving ? (swing.test(current.pose) || swing.test(next.pose) ? 32 : 48)
                : stepping ? (distance === 1 ? 49 : 30)
                : target.resting ? (target.tempo || 1) * (
                    /(?:Tune|Flick|Narrow|Taste|Follow)$/.test(next.pose) ? 88
                    : distance > 2 ? 100 : 135)
                : distance > 4 ? 44 : distance > 1 ? 54 : 65);
            const stride = stepping && distance === 1 && target.stepPhase != null;
            const start = stride ? now - span * target.stepPhase : heldUntil ?? now;
            edge = { from: current, to: next, start, end: start + span, timing, stride, held, sitting };
        }
        if (!edge) {
            destination = remaining = null;
            return { frame:target, moving:tracking };
        }
        // 拍子绑在已出发的这一段上。换目标也先走完，定格时不抽掉主时钟的帧。
        const elapsed = now - edge.start;
        if (edge.held) return { frame:{...target,...edge.to,ink:null}, moving:true };
        if (edge.sitting) {
            // 30 Hz 下偶尔跨过一张小幅补间，承重改变的原画必须至少看到一次。
            const pose = edge.seen ? sittingPage(edge.from.pose,edge.to.pose,clamp(elapsed/(edge.end-edge.start))) : edge.from.pose;
            edge.seen = true;
            return { frame:{...target,pose,mirror:edge.from.mirror,ink:null}, moving:true };
        }
        const ms = edge.timing?.twos ? Math.floor(elapsed * .03 + 1e-6) / .03 : elapsed;
        const u = clamp(ms / (edge.end - edge.start));
        const nudge = shift(edge.from.pose, edge.to.pose, u, target.purr !== undefined || edge.timing?.planted, ragdoll);
        const shown = u < 0.32 ? edge.from : edge.to;
        const ink = { from: edge.from.pose, to: edge.to.pose, t: edge.timing ? ease(u) : u*.67 + ease(u)*.33 };
        return { frame: { ...target, ...shown, ink, x: target.x + nudge.x, y: target.y + nudge.y }, moving: true };
    };
}
