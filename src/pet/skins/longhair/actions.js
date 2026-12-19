import { scene, scenes, sceneTimes } from './scenes.js';
import { route } from './paths.js';
import { clamp, ease, mix, arc } from '../../motion.js';

const tick = (t, speed = 10) => Math.floor(t * speed);
const pick = (t, frames, speed) => frames[tick(t, speed) % frames.length];
const step = (t) => 'walk' + (tick(t, 13) % 8);
// 步距与走路原画承重的四段后移一致。按距离决定要迈多少步，用不同的步频调节快慢。
function strideProgress(u, ramp) {
    const start = Math.min(u, 1 - u);
    const d = start < ramp ? ramp * (start / ramp) ** 3 * (1 - 0.5 * start / ramp) : start - ramp * 0.5;
    return u < 0.5 ? d / (1 - ramp) : 1 - d / (1 - ramp);
}
export function gait(t, span, widths) {
    const progress = strideProgress(clamp(t / span), Math.min(0.26, 0.27 / span));
    const count = Math.min(gait.steps(widths), Math.max(2, Math.round(span * 19)));
    const pose = t < 0.1 ? 'pushOff' : span - t < 0.085 ? 'plant' : span - t < 0.18 ? 'brake'
        : 'walk' + (Math.floor(progress * count) % 8);
    const period = (span - Math.min(.26 * span, .27)) * 1000 / count;
    // 画稿内的掌心每相后移 11 格。补间也用同一段路程的小数部分。
    const stepPhase = pose.startsWith('walk') ? progress * count % 1 : undefined;
    return { progress, pose, stepPhase, span: pose === 'pushOff' ? 95 : stepPhase != null ? clamp(period, 35, 95) : 80 };
}
gait.steps = widths => Math.max(2, Math.round(widths * 240 / 11));
gait.duration = (widths, strolling) =>
    clamp(0.27 + gait.steps(widths) / (strolling ? 15 : 19), strolling ? 3.1 : 0.93, 6.5);
// 已经伏低后再蹬腿。抛物线以较高的台面为基准，贴近屏幕上沿时不再往上蹿。
// 大落差时延长腾空段，脚真正碰到台面才弯肘。
export function leap(t, span, from, to, size, top, landed, clearance = 0.48) {
    const u = clamp((t - 0.09) / (span - 0.29));
    const room = Math.max(0, Math.min(from.y, to.y) - top - size * 0.92);
    const height = Math.abs(from.y - to.y) * 0.25 + Math.min(room, size * clearance);
    const pose = t < 0.145 ? 'spring' : u < 1 || !landed ? 'swoop' : 'watch';
    // 起跳后前掌前伸，越过最高点再并回落地姿势。高度和四肢共用同一段飞行时间。
    const ink = extension((t - .245) / (span - .445));
    const step = { progress: u, rise: height * arc(u), pose };
    if (ink) step.ink = ink;
    return step;
}
function extension(phase) {
    if (phase > 0 && phase < 1) return { from: 'swoop', to: 'dashAir', t: arc(phase) };
}
leap.duration = widths => Math.max(0.7, 0.29 + widths * 0.155);
// 快跑时两次支撑之间有腾空段。每一跃依次蹬腿、舒展、前掌接地、收后腿。
// 行程长就多迈几次，越过输入栏时仍给屏顶留出耳朵的位置。
const bounds = widths => Math.max(1, Math.round(widths / 1.8));
export function dash(t, span, from, to, size, top, landed) {
    const widths = Math.abs(to.x - from.x) / size;
    const n = bounds(widths);
    const flight = clamp((t - 0.14) / (span - 0.28));
    const progress = strideProgress(flight, Math.min(0.2, 0.074 / (span - 0.28)));
    // 高度按飞行时间取抛物线，身体先离地，停住横移后再完全着地。
    const phase = (flight * n) % 1;
    const room = Math.max(0, Math.min(from.y, to.y) - top - size * 0.92);
    const height = Math.min(room, size * clamp(0.06 * widths / n, 0.065, 0.14));
    const pose = t < 0.071 ? 'spring'
        : t < 0.125 ? 'swoop'
        : progress === 1 ? (landed && t >= span - 0.103 ? 'watch' : 'swoop')
        : phase < 0.18 ? 'dashPush' : phase < 0.63 ? 'dashAir'
        : phase < 0.81 ? 'dashCatch' : phase < 0.95 ? 'dashGather' : 'swoop';
    const reach = clamp((span - .28) / n * 410, 45, 195);
    return { progress, rise: height * arc(phase), pose, span: pose === 'dashAir' ? reach : 32 };
}
dash.duration = widths => 0.28 + bounds(widths) * 0.19 + 0.122 * widths;
dash.needed = widths => widths >= 0.55;
const pulse = (t, a, b) => arc(clamp((t - a) / (b - a)));
// 后腿着地后才松开前掌。起身时严格反放，避免从卧姿直接跳回站姿。
export const fold = [
    ['stand0', 145, '站稳'],
    ['bend', 177, '屈后腿'],
    ['haunch', 235, '后腰坐低'],
    ['lower', 200, '放低胸口'],
    ['prone', 260, '趴好'],
    ['foldFar', 127, '弯起远爪'],
    ['onePaw', 220, '收好一只'],
    ['foldNear', 159, '收另一只'],
    ['nestle', 153, '挪一下'],
    ['loaf', 270, '坐稳'],
    ['tuck', 1050, '眯眼'],
];
const down = fold.reduce((n, [, ms]) => n + ms, 0);
const curl = [...fold, ['tailRest', 145], ['nest', 195], ['nap', 410]];
// 已经揣好、枕着爪子或侧卧时，沿着眼下的姿势入睡，省去重新站起再趴一遍。
export function sleepStart(current = 'stand0') {
    const path = [current, ...route(current, 'nap')];
    const pose = path.find(node => curl.some(([id]) => id === node));
    let at = 0;
    for (const [id, duration] of curl) {
        if (id === pose) return { pose, at };
        at += duration;
    }
}
function folding(ms, sequence = fold) {
    for (const [id, duration] of sequence) {
        if (ms < duration) return id;
        ms -= duration;
    }
    return sequence.at(-1)[0];
}
// 被手打断时仍然走同一张姿势图，不能把收爪或翻身省掉。
const responses = {
    askHand: [['askCurl', 105], ['askReach', 92], ['askHold', 325], ['askReach', 128], ['askCurl', 145], ['sit', 300]],
    offerHead: [['rubNose', 108], ['rubPush', 340], ['rubNose', 164], ['purr', 300]],
    offerBack: [['rubLean', 210], ['cheek', 320], ['rubLean', 135], ['purr', 300]],
    guard: [['bellyGuard', 215], ['halfRoll', 115], ['rollFold', 80], ['side', 540]],
    slap: [['flat', 145], ['tailSlap', 130], ['swish', 190], ['tailSlap', 150], ['flat', 325]],
    tapBack: [['stand0', 200], ['lookBack', 720], ['blink', 105], ['lookBack', 370]],
};
export const quietTimes = {
    ...Object.fromEntries(Object.entries(responses).map(([key, frames]) =>
        [key, frames.reduce((sum, [,ms]) => sum + ms, 0) / 1000])),
    ...sceneTimes,
    tidy: (2 * down - 1050) / 1000,
    doze: curl.reduce((n, [, ms]) => n + ms, 0) / 1000,
    wash: 6.2,
    lick: 6.2,
    sniff: 1.57,
    look: 2.76,
    greet: 2.65,
    chase: 4.56,
};
// 只在真正收好爪子、洗完脸或翻稳以后歇脚。时间点用动作的毫秒数。
export function restPlan(move, state) {
    const pause = (at, pose, variations, min, max) => ({
        at, pose, variations, duration: 1000 * mix(min, max, Math.random()),
    });
    if (move === 'rubback' && state.belly >= 0.87)
        return pause(0, 'bellyRest', ['bellyLean', 'bellyRock'], 10, 40);
    return null;
}
function groom(t) {
    const track = [
        'bend',
        'haunch',
        'seatFold',
        'seat',
        'lean',
        'sit',
        'sit',
        'paw',
        'wash',
        'rubCheek',
        'wash',
        'rubCheek',
        'wash',
        'paw',
        'clear',
        'sit',
        'lean',
        'seat',
        'seatFold',
        'haunch',
        'bend',
        'stand0',
    ];
    return track[Math.min(track.length - 1, tick(t, 3.5))];
}
function rollOver(progress, t, returning) {
    // 侧身以后的回程交给起身路线。先翻掌撑胸，不倒放失去支撑的那半圈。
    if (returning && progress < 0.16) return 'stand0';
    if (progress <= 0) return 'purr';
    if (progress < 0.09) return 'tipOver';
    if (progress < 0.16) return 'slump';
    if (progress < 0.34) return 'side';
    if (progress < 0.5) return 'rollSide';
    if (progress < 0.67) return 'halfRoll';
    if (progress < 0.87) return 'belly';
    if (progress < 1) return 'belly2';
    // 翻稳后才偶尔左右蹭一次，呼噜本身不抖。
    const pause = t % 6.2;
    if (pause < 2.52) return 'belly2';
    if (pause < 2.95) return 'bellyRest';
    if (pause < 3.27) return 'bellyRock';
    if (pause < 3.55) return 'bellyRest';
    if (pause < 3.9) return 'bellyLean';
    if (pause < 5.38) return 'bellyRest';
    return 'belly2';
}
function life(s, state) {
    const { time: t, move, belly = 0 } = state;
    if (state.stride) {
        s.ink = state.stride.ink;
        s.span = state.stride.span;
    }
    if (Object.hasOwn(scenes, move)) return scene(s, move, t, state);
    if (Object.hasOwn(responses, move)) {
        let ms = t * 1000;
        for (const [pose, span] of responses[move]) {
            s.pose = pose;
            s.timing = { ms: Math.min(84, span * .72), planted: true };
            if ((ms -= span) < 0) break;
        }
        return;
    }
    switch (move) {
        case 'poke':
            s.pose = t < 0.22 ? 'tuck' : t < 0.42 ? 'loaf' : t < 0.7 ? 'ready' : t < 1.5 ? 'look' : 'blink';
            break;
        case 'meow':
            if (state.hello) {
                // 闭眼之后从下视那一侧睁眼，免得刚结束对视就回头等下一次点击。
                s.pose = state.hello + (t<.62?'':t<.78?'Half':t<1.06?'Blink':'Low');
                s.timing={ms:105,planted:true};
                break;
            }
            s.gaze = state.gaze;
            s.gazeY = state.gazeY;
            if (state.mood === 3) s.pose = t < .56 ? 'ear' : 'lookBack';
            else if (state.mood === 2) s.pose = t < .2 ? 'nose' : t < .62 ? 'bunt' : 'purr';
            else s.pose = t < .12 ? 'blink' : t < .99 ? (state.gaze < -.2 ? 'lookBack' : 'look') : 'purr';
            break;
        case 'angry':
            s.pose = pick(t, ['ear', 'flat', 'squint', 'flat'], 6);
            s.rot = Math.sin(t * 19) * 2;
            break;
        case 'rub':
            // 只随翻身进度过一次侧躺和仰卧。手指来回移动时，不挪动整只猫。
            if (state.petting) {
                s.pose = state.petting;
                s.purr = t;
                s.span = 86;
                break;
            }
            s.pose = rollOver(belly, t, state.returning);
            if (!belly && !state.returning) {
                if (t > .62) s.pose = 'delight';
                else if (state.stroke > .24) s.pose = 'bunt';
                else if (state.stroke < -.24) s.pose = 'cheek';
            }
            s.purr = t;
            break;
        case 'lift':
            s.pose = 'held' + (tick(t, 7) % 2);
            s.rot = Math.sin(t * 7) * 4;
            break;
        case 'land':
            // 从悬空经过后脚、前脚依次着地，在原处屈膝。蹬腿起跳用的 coil 会向前探出一截。
            s.pose = t < 0.36 ? 'cushion' : t < 0.48 ? 'blink' : 'stand0';
            s.urgent = t < 0.36;
            s.rot = 4 * Math.sin(7 * ((state.heldTime || 0) + t)) * (1 - ease(t / 0.14));
            break;
        case 'dash':
        case 'hop':
            s.dot = state.dot;
            s.pose = state.step || (t < 0.13 ? 'coil' : t < 0.48 ? 'swoop' : t < 0.62 ? 'watch' : 'stand0');
            break;
        case 'walk':
            s.pose = state.step || step(t);
            s.stepPhase = state.stride?.stepPhase;
            break;
        case 'peek':
            s.mirror = state.aim < 0;
            s.pose = state.approach ? (state.step || step(t))
                : state.withdraw ? 'watch'
                : state.pat ? 'peekTap'
                : state.blink ? 'peekBlink'
                : state.tilt ? 'peekR' : 'peekL';
            s.gaze = state.gaze || 0;
            break;
        case 'greet':
            s.pose = t < 0.3 ? 'look' : t < 1.04 ? 'alert' : t < 1.5 ? 'prick' : 'standFar';
            s.gaze = ease((t-1.36)/.19);
            s.gazeY = -.56*s.gaze;
            break;
        case 'wash':
        case 'lick':
            s.pose = groom(t);
            break;
        case 'sniff':
            s.pose = t < 0.27 ? 'blink' : t < 0.9 ? 'sniff' : t < 1.2 ? 'ready' : 'standFar';
            s.x = 6 * pulse(t, 0.2, 1.26);
            break;
        case 'look':
            // 散步后抬头仍沿着走来的方向看，在那里合眼，睁开也不转向读者。
            s.pose = t < .32 ? 'sniff' : t < .48 ? 'ready' : t < 1.64 ? 'standFar' : t < 1.84 ? 'standFarHalf'
                : t < 2.21 ? 'standFarBlink' : t < 2.47 ? 'standFarHalf' : 'standFar';
            break;
        case 'tidy':
            s.pose = folding(Math.min(t * 1000, (quietTimes.tidy - t) * 1000));
            break;
        case 'stretch':
            s.pose = t < 0.3 || t > 1.78 ? 'reach' : 'stretch';
            break;
        case 'doze':
            s.pose = folding(t * 1000, curl);
            break;
        case 'dizzy':
            // 一下来了好几件事，只在原朝向压耳、眯眼。等知道下一站再转身。
            s.pose = t < 0.16 ? 'ear' : t < 0.31 ? 'flat' : t < 0.44 ? 'squint' : 'ear';
            s.rot = Math.sin(t * 21) * 4 * ease(t / 0.1) * (1 - ease((t - 0.34) / 0.19));
            break;
        case 'chase':
            chase(s, t);
            break;
    }
}

// 前掌中心在脚底前 94 格，离地 14 格。球先挨着掌尖，滚开以后再跟上一个完整步态。
export const batAt = 1180;
function chase(s, t) {
    const dir = s.mirror ? -1 : 1;
    const age = t - batAt / 1000;
    const u = clamp(age / 1.17);
    const distance = 78 * u * (2 - u);
    const bounce = 17 * arc(clamp(age / 0.33)) + 5 * arc(clamp((age - 0.33) / 0.19));
    const k = 0.62 * ease(t / 0.32) * (1 - ease((t - 3.81) / 0.56));
    s.ball = {
        x: dir * (115 + distance),
        y: -41 * k - bounce,
        angle: dir * distance * 180 / (Math.PI * 41 * 0.62),
        k,
    };
    const walk = gait(t - 1.81, 1.29, 88 / 240);
    s.pose = t < 0.74 ? 'watch' : t < 0.93 ? 'coil' : t < 1.02 ? 'spring'
        : t < 1.11 ? 'swoop' : t < 1.39 ? 'bat' : t < 1.62 ? 'watch'
        : t < 1.81 ? 'stand0' : t < 3.1 ? walk.pose : t < 4.11 ? 'sniff' : 'stand0';
    s.x = dir * 88 * walk.progress;
}

// 桌面的单位为猫宽的 1/240，爪尖和拉杆圆头相遇后才动滑架。
function typewriter(s, t, close) {
    const slide = ease((t - 1.45) / 0.44);
    s.writer = { slide, bell: t >= 1.84 && t < 2.76, k: ease(t / 0.48) * (1 - ease((t - 4.21) / 0.56)) };
    // 滑架先和掌心接触，回车时猫已经收爪。
    s.x = -122 + 42 * ease(t / 1.15) - 19 * ease((t - 1.56) / 0.36);
    // 侧身画稿向右留了 24 单位给长尾，接触道具时把掌心对回原来的落点。
    s.x -= 24 * ease(t / 1.15) * (1 - ease((t - 2.8) / 0.66));
    if (t < 0.77) s.pose = t < 0.28 ? 'walk0' : 'walk1';
    else if (t < 1.08) s.pose = 'ready';
    else if (t < 1.4) s.pose = 'raise';
    else if (t < 1.61) s.pose = 'tap';
    else if (t < 1.85) s.pose = 'ready';
    // 回车声靠压耳和眯眼回应。快回会把这一小拍压到不足 0.1 秒，不能再摇整副身体。
    else if (t < 2.45) s.pose = 'ear';
    else if (t < 2.8) s.pose = 'squint';
    else if (t < 3.25) s.pose = 'stand0';
    else {
        // 把前爪收稳才回头，向远离滑架的方向走两步。
        s.mirror = t >= 3.66;
        s.pose =
            t < 3.46
                ? 'turn'
                : t < 3.66
                  ? 'front'
                  : t < 3.86
                    ? 'turn'
                    : t < 4.77
                      ? step((t - 3.86) * 0.68)
                      : 'stand1';
        s.x -= 34 * ease((t - 3.86) / 0.91);
    }
    if (close) {
        s.pose = t >= 0.77 && t < 2.8 ? 'ready' : 'stand0';
        s.mirror = close.mirror;
        s.writer.k *= 1 - ease(close.fade);
    }
}

function punch(s, { time: t, progress, rush, out }) {
    const phase = progress % 1;
    const up = ease((t - 0.12) / 0.35),
        down = ease((out - 0.12) / 0.41);
    const startled = rush >= 0 && rush < 0.22;
    const pressure = phase === 0 ? 0 : pulse(phase, 0.28, 1);
    s.machine = { progress, pressure, t, rush, k: ease(t / 0.24) * (1 - ease((out - 0.37) / 0.33)) };
    s.x = 28 * up * (1 - down);
    s.y = -(71 - 10 * pressure) * up * (1 - down) - 74 * pulse(t, 0.12, 0.47) - 56 * pulse(out, 0.12, 0.53);
    s.pose =
        t < 0.12
            ? 'coil'
            : t < 0.46
              ? 'swoop'
              : out > 0.49
                ? 'coil'
                : out > 0.13
                  ? 'swoop'
                  : startled
                    ? 'fluff'
                    : phase < 0.14 || phase > 0.85
                      ? 'press'
                      : Math.floor(progress) % 2
                        ? 'kneadR'
                        : 'kneadL';
}

export function light(time, point) {
    return point && { x: point.x, y: point.y, k: 0.78 + 0.28 * Math.sin(time * 17) };
}
// 计时、换工作和小样共用这段时长。目标是排版测得的末尾，屏外改在爪前演。
export const pounceSpan = 910;
function hunt(s, { time: t, beat, speed = 0, aim, settle = 0, dot, gaze }) {
    const dir = aim?.x < 0 ? -1 : 1;
    const f = clamp(beat);
    // 先把后腿收在身下再蹬。锁定这一扑的起始时刻，不能让绝对时钟在腾空前切回扭臀帧。
    const load = 0.3 + 0.025 * Math.sin((t - pounceSpan * f / 1000) * 4);
    const rise = ease((f - 0.49) / 0.24);
    const jump = rise * (1 - ease((f - 0.88) / 0.12));
    // 两只前掌在画稿的 (206,188) 和 (223,185) 附近。离得远时把点引到可触及的位置。
    const x = clamp(Math.abs(aim?.x ?? 114), 84, 142);
    const y = clamp(aim?.y ?? -14, -24, -10);
    s.mirror = dir < 0;
    s.x = dir * (x - 94 - 44 * (1 - jump));
    s.y = (y + 14) * jump - 28 * pulse(f, 0.49, 0.73);
    s.gaze = gaze;
    s.dot = light(t, dot || { x: dir * x, y });
    // 姿势要比脚底略早启动。先伸腿后升高，按到光点也先松爪，再往后撤。
    if (f < 0.19) s.pose = 'watch';
    else if (f < load) s.pose = 'wiggle';
    else if (f < 0.4) s.pose = 'coil';
    else if (f < 0.49) s.pose = 'spring';
    else if (f < 0.71) {
        s.pose = 'swoop';
        s.ink = extension((f - .58) / .13);
    }
    else if (f < 0.81) s.pose = 'bat';
    else s.pose = 'watch';
    // 等待时压低尾巴，只在短短一阵里甩尾尖，出字不会重置姿势。
    if ((f < 0.19 || f === 1) && t % 1.7 < 0.62 && tick(t, 7) % 2) s.pose = 'watchTip';
    if (settle > 0) {
        // 还要往前走，保持低伏承重。此时把爪子藏到胸口会让尾巴刚绕回来又立即甩出去。
        s.pose = 'watch';
        s.dot.k *= 1 - ease(settle * 2);
        s.y = 0;
        return;
    }
    s.rot = Math.sin(f * 37) * speed * 1.5 * pulse(f, 0.19, 0.45);
}

export const printStart = -75;
function finish(s, t, fade = 0) {
    // 近侧前掌落地时留下印子，再抬头走出几步。
    const walk = gait(t, 1.82, 146 / 240);
    s.x = printStart + 146 * walk.progress;
    s.pose = t < 1.82 ? walk.pose : 'stand0';
    // 第二张步相的近前掌在脚底原点前 60 格。印子从掌下显出，抬爪后留在原地。
    if (t > 0.26) {
        const opacity = ease((t - 0.26) / 0.12) * (1 - ease(Math.max(fade, (t - 1.34) / 0.53)));
        s.print = { x: 3, opacity };
    }
}

export function act(kind, state) {
    const s = { pose: 'stand0', x: 0, y: 0, w: 1, h: 1, rot: 0, mirror: !!state.mirror };
    switch (kind) {
        case 'awake':
            s.pose = state.pose || 'sit';
            break;
        case 'idle':
            s.pose = 'nap';
            break;
        case 'life':
        case 'poke':
            life(s, state);
            break;
        case 'send':
            typewriter(s, state.time, state.close);
            break;
        case 'punch':
            punch(s, state);
            break;
        case 'write':
            hunt(s, state);
            break;
        case 'seal':
            finish(s, state.seal, state.fade);
            break;
        case 'oops':
            s.pose = state.time < 0.22 ? 'ear' : 'blink';
            break;
        case 'pose':
            Object.assign(s, state);
            break;
    }
    return s;
}

export function travel(from, to, u, size, top, run, landed = true) {
    const dir = Math.sign(to.x - from.x) || 1;
    const s = act('pose', { mirror: dir < 0 });
    const rise = Math.min(size * 0.72, Math.max(0, Math.min(from.y, to.y) - top - size * 0.57));
    const widths = Math.abs(to.x - from.x) / size;
    const span = dash.duration(widths);
    const stride = run && (dash.needed(widths)
        ? dash(u * span, span, from, to, size, top, landed)
        : gait(0.75 * u, 0.75, widths));
    const progress = run ? stride.progress : ease((u - 0.22) / 0.55);
    const point = {
        x: mix(from.x, to.x, progress),
        y: mix(from.y, to.y, progress) - (run ? stride.rise || 0 : rise * arc(progress)),
    };
    if (run && Math.abs(to.x - from.x) < size * 0.15) {
        s.mirror = false;
        s.pose = 'blink';
    } else if (run) {
        s.pose = stride.pose;
        s.span = stride.span;
    } else {
        s.pose = u < 0.66 ? 'coil' : 'stand1';
        s.travel = true;
        s.w = s.h = 1 - ease(u / 0.22) + ease((u - 0.78) / 0.22);
        s.ball = { x: 0, y: -40, angle: dir * u * 560, k: 1 - s.h };
    }
    return { s, point };
}

// 骰子跑道有斜率。改变窗口后，掌心要随拍击进度贴着新高度，不能只按原来猫宽缩放。
export function dieBase(track, side, elapsed, size, close) {
    const { x, y } = track[side];
    const impact = track.launch - track.edge * 0.5 + 11 * size / 240;
    const reach = pulse((elapsed - 620) / 1000, -0.16, 0.16);
    const rest = close && !close.hit ? 1 - ease(close.fade) : 1;
    return { x, y: mix(y, impact, reach * rest), size };
}
export function swat(t, dir, die, motion) {
    const s = act('pose', { mirror: dir < 0 });
    s.pose =
        t < -0.44
            ? 'watch'
            : t < -0.16
              ? pick(t + 0.44, ['wiggle', 'coil'], 15)
              : t < -0.045
                ? 'swoop'
                : t < 0.105
                  ? 'swat'
                  : t < 0.24
                    ? 'watch'
                    : t * 1000 < motion.hit
                      ? 'sniff'
                      : pick(t, ['look', 'ready'], 2);
    if (t >= 0 && die.age < 75 && t * 1000 > motion.hit) s.pose = 'fluff';
    if (t * 1000 >= motion.duration) s.pose = motion.n === 6 ? 'alert' : 'stand0';
    s.x = dir * (58 * pulse(t, -0.16, 0.16) - 24 * (1 - ease(t / 0.38)));
    return s;
}
