import { clamp, ease, arc } from '../../motion.js';

// 相邻两张才能互换。斜线分隔同一支撑姿态的眼神、尾尖或踏步相位。
// 预览的逐帧按钮、插件和实测箭头图都读这张表。
export const paths = [
    ['站立', 'stand0/stand1/stand2/blink/ready/purr/sniff/look'],
    ['摸舒服', 'purr delight'],
    ['坐着歇脚', 'sit/sitBlink/sitListen/sitTip'],
    ['趴着歇脚', 'loaf/loafBlink/loafListen/loafTip'],
    ['坐着看', 'sit sitTurn sitTwist sitBack'],
    ['歪头', 'sit sitTilt'],
    ['抬头', 'sit sitGlance sitUp'],
    ['低头', 'sit sitLower sitDown sitSniff'],
    ['偏身坐', 'sit sitLean sitHip'],
    ['呵欠', 'sit sitHalf sitYawn'],
    ['舔爪', 'sit sitCup sitLick'],
    ['揣手看', 'loaf loafHalf/loafTurn/loafUp/loafDip/loafShift'],
    ['趴着呵欠', 'loafHalf loafYawn'],
    ['坐卧之间', 'seat lower'],
    ['枕爪', 'prone chinLower chin chinBlink/chinListen/chinTip/chinLook/chinTurn/chinSniff'],
    ['枕爪呵欠', 'chinLower chinYawn'],
    ['侧枕', 'chin sideSink sideRest side/sideBlink/sideListen/sideTip/sideLook/sideTurn/sideYawn/sideLean'],
    ['转身', 'stand0 turnIn turn front'],
    ['行走', 'stand0 walk0/walk1/walk2/walk3/walk4/walk5/walk6/walk7'],
    ['听见动静', 'tailDown tailLift look alert prick'],
    ['压耳', 'stand0 ear/squint/flat fluff stand1'],
    ['卧下', 'stand0 bend haunch lower prone foldFar onePaw foldNear nestle loaf tuck'],
    ['入睡', 'tuck tailRest nest nap/nap1/nap2/napTip'],
    ['坐起洗脸', 'haunch seatFold seat lean sit/clear paw wash rubCheek'],
    ['倒向一侧', 'purr tipOver slump side rollSide halfRoll belly belly2/bellyRest'],
    ['轻蹭', 'bellyLean bellyRest bellyRock'],
    ['撑起', 'slump tipOver bend'],
    ['伸腰', 'stand0 reach stretch'],
    ['追光', 'stand0 reach watch/watchTip wiggle/coil swoop bat watch'],
    ['收爪', 'watch lower'],
    ['扑球、扒骰', 'watch swoop swat watch'],
    ['看打字', 'watch peekL/peekR/peekBlink peekTap'],
    ['离地', 'stand0 rise liftOff held0/held1'],
    ['拍拉杆', 'ready raise tap ready'],
    ['踩奶', 'swoop press kneadL/kneadR'],
    ['落地', 'swoop stand0 press fluff'],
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

// 从已经画到的那一帧出发，随时可以改道。不会把被打断的动作排进队列。
const routes = new Map();
export function route(from, to) {
    if (from === to) return [];
    const key = from + ':' + to;
    if (routes.has(key)) return routes.get(key);
    const queue = [from];
    const came = new Map([[from, null]]);
    for (const pose of queue) {
        for (const next of adj.get(pose)) {
            if (came.has(next)) continue;
            came.set(next, pose);
            if (next === to) {
                const steps = [];
                for (let p = next; p !== from; p = came.get(p)) steps.unshift(p);
                routes.set(key, steps);
                return steps;
            }
            queue.push(next);
        }
    }
    throw Error('缺少姿势通路 ' + key);
}

export function waypoints(from, to) {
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
    rollSide: 6,
    halfRoll: 5,
    belly: 4,
    belly2: 3,
    bellyRest: 3,
    bellyRock: 4,
    bellyLean: 2,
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
export function shift(a, b, u) {
    const d = (weight[b] ?? 0) - (weight[a] ?? 0);
    const k = arc(ease(u));
    const x = b === 'foldFar' || b === 'bellyRock' ? -2.2 : b === 'foldNear' || b === 'bellyLean' ? 2.2 : 0;
    return { x: k * x, y: k * clamp(d || 0.55, -2, 2) };
}

export function director() {
    let current, edge;
    return (target, now) => {
        current ??= { pose: target.pose, mirror: target.mirror };
        if (edge && now >= edge.end) {
            current = edge.to;
            edge = null;
        }
        if (!edge && (target.pose !== current.pose || !!target.mirror !== !!current.mirror)) {
            const steps = waypoints(current, target);
            const span = target.resting ? (steps.length > 2 ? 100 : 135) : steps.length > 4 ? 46 : steps.length > 1 ? 55 : 65;
            edge = { from: current, to: steps[0], start: now, end: now + span };
        }
        if (!edge) return { frame: target, moving: false };
        const u = clamp((now - edge.start) / (edge.end - edge.start));
        const nudge = shift(edge.from.pose, edge.to.pose, u);
        const shown = u < 0.32 ? edge.from : edge.to;
        return { frame: { ...target, ...shown, x: target.x + nudge.x, y: target.y + nudge.y }, moving: true };
    };
}
