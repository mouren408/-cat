import { clamp, ease, mix, arc } from '../../motion.js';

const tick = (t, speed = 10) => Math.floor(t * speed);
const pick = (t, frames, speed) => frames[tick(t, speed) % frames.length];
const step = (t) => 'walk' + (tick(t, 13) % 8);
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
function folding(ms) {
    for (const [id, duration] of fold) {
        if (ms < duration) return id;
        ms -= duration;
    }
    return 'tuck';
}
export const quietTimes = {
    tidy: (2 * down - 1050) / 1000,
    doze: down / 1000 + 0.75,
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
function rollOver(progress, t) {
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
    switch (move) {
        case 'poke':
            s.pose = t < 0.22 ? 'tuck' : t < 0.42 ? 'loaf' : t < 0.7 ? 'ready' : t < 1.5 ? 'look' : 'blink';
            break;
        case 'meow':
            s.pose = t < 0.13 ? 'blink' : t < 0.32 ? 'sniff' : t < 0.83 ? 'look' : 'purr';
            break;
        case 'angry':
            s.pose = pick(t, ['ear', 'flat', 'squint', 'flat'], 6);
            s.rot = Math.sin(t * 19) * 2;
            break;
        case 'rub':
            // 只随翻身进度过一次侧躺和仰卧。手指来回移动时，不挪动整只猫。
            s.pose = !belly && !state.returning && t > 0.52 ? 'delight' : rollOver(belly, t);
            s.purr = t;
            break;
        case 'lift':
            s.pose = 'held' + (tick(t, 7) % 2);
            s.rot = Math.sin(t * 7) * 4;
            break;
        case 'land':
            s.pose = t < 0.19 ? 'coil' : t < 0.4 ? 'ear' : 'stand1';
            s.rot = 5 * Math.sin(38 * t) * pulse(t, 0.2, 0.56);
            break;
        case 'hop':
            s.pose = t < 0.13 ? 'coil' : t < 0.48 ? 'swoop' : t < 0.62 ? 'watch' : 'stand0';
            break;
        case 'walk':
            s.pose = step(t);
            break;
        case 'peek':
            s.mirror = state.aim < 0;
            s.pose = state.approach ? step(t)
                : state.withdraw ? 'watch'
                : state.pat ? 'peekTap'
                : state.blink ? 'peekBlink'
                : state.tilt ? 'peekR' : 'peekL';
            s.gaze = state.gaze || 0;
            break;
        case 'greet':
            s.pose = t < 0.3 ? 'look' : t < 1.25 ? 'alert' : t < 2.3 ? 'prick' : 'look';
            break;
        case 'wash':
        case 'lick':
            s.pose = groom(t);
            break;
        case 'sniff':
            s.pose = t < 0.27 ? 'blink' : t < 0.9 ? 'sniff' : t < 1.2 ? 'ready' : 'look';
            s.x = 6 * pulse(t, 0.2, 1.26);
            break;
        case 'look':
            s.pose = t < 0.4 ? 'sniff' : t < 1.8 ? 'look' : t < 2.2 ? 'blink' : 'ready';
            break;
        case 'tidy':
            s.pose = folding(Math.min(t * 1000, (quietTimes.tidy - t) * 1000));
            break;
        case 'stretch':
            s.pose = t < 0.3 || t > 1.78 ? 'reach' : 'stretch';
            break;
        case 'doze':
            s.pose =
                t * 1000 < down
                    ? folding(t * 1000)
                    : t * 1000 < down + 145
                      ? 'tailRest'
                      : t * 1000 < down + 340
                        ? 'nest'
                        : 'nap';
            break;
        case 'dizzy':
            s.pose = pick(t, ['look', 'ear', 'turn', 'front', 'flat'], 11);
            s.rot = Math.sin(t * 21) * 6;
            break;
        case 'chase': {
            const time = t * 0.5;
            const u = ease((time - 0.57) / 0.41);
            s.ball = {
                x: 66 + 85 * u - 52 * ease((time - 1.48) / 0.52),
                y: -30 - 32 * pulse(time, 0.58, 0.91),
                angle: 220 * u,
                k: 0.62 * ease(time / 0.16) * (1 - ease((time - 1.9) / 0.3)),
            };
            s.pose = time < 0.57 ? 'watch' : time < 0.98 ? 'bat' : time < 1.54 ? step(time) : 'sniff';
            s.x = -51 + 120 * ease((time - 0.57) / 0.93) - 69 * ease((time - 1.65) / 0.53);
            break;
        }
    }
}

// 桌面的单位为猫宽的 1/240，爪尖和拉杆圆头相遇后才动滑架。
function typewriter(s, t) {
    const slide = ease((t - 1.45) / 0.44);
    s.writer = { slide, bell: t >= 1.84 && t < 2.76, k: ease(t / 0.48) * (1 - ease((t - 4.21) / 0.56)) };
    // 滑架先和掌心接触，回车时猫已经收爪。
    s.x = -122 + 42 * ease(t / 1.15) - 19 * ease((t - 1.56) / 0.36);
    // 侧身画稿向右留了 24 单位给长尾，接触道具时把掌心对回原来的落点。
    s.x -= 24 * ease(t / 1.15) * (1 - ease((t - 2.8) / 0.66));
    if (t < 0.77) s.pose = step(t);
    else if (t < 1.08) s.pose = 'ready';
    else if (t < 1.4) s.pose = 'raise';
    else if (t < 1.61) s.pose = 'tap';
    else if (t < 1.85) s.pose = 'ready';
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
    s.rot = 2 * Math.sin(38 * t) * pulse(t, 1.91, 2.38);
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

// 出字速度只改变蹲伏和扑击的节拍。目标是排版测得的末尾，屏外改在爪前演。
function hunt(s, { time: t, beat, speed, aim, settle = 0 }) {
    const dir = aim?.x < 0 ? -1 : 1;
    const f = clamp(beat);
    const rise = ease((f - 0.51) / 0.21);
    const jump = rise * (1 - ease((f - 0.88) / 0.12));
    // 两只前掌在画稿的 (206,188) 和 (223,185) 附近。离得远时把点引到可触及的位置。
    const x = clamp(Math.abs(aim?.x ?? 114), 84, 142);
    const y = clamp(aim?.y ?? -14, -24, -10);
    s.mirror = dir < 0;
    s.x = dir * (x - 94 - 44 * (1 - jump));
    s.y = (y + 14) * jump - 30 * pulse(f, 0.51, 0.72);
    s.dot = { x: dir * x, y, k: 0.78 + 0.28 * Math.sin(t * 17) };
    s.pose =
        f < 0.19
            ? 'watch'
            : f < 0.51
              ? pick(t, ['wiggle', 'coil'], 9)
              : f < 0.7
                ? 'swoop'
                : f < 0.93
                  ? 'bat'
                  : 'watch';
    // 等待时压低尾巴，只在短短一阵里甩尾尖，出字不会重置姿势。
    if ((f < 0.19 || f === 1) && t % 1.7 < 0.62 && tick(t, 7) % 2) s.pose = 'watchTip';
    if (settle > 0) {
        s.pose = settle < 0.45 ? 'watch' : 'prone';
        s.dot.k *= 1 - ease(settle * 2);
        s.y = 0;
        return;
    }
    if (f >= 0.19 && f < 0.51) s.rot = Math.sin(beat * 37) * speed * 1.5;
}

function finish(s, t) {
    // 近侧前掌落地时留下印子，再抬头走出几步。
    s.x = -75 + 146 * ease(t / 1.82);
    s.pose = t < 1.79 ? step(t * 0.7) : 'stand0';
    if (t > 0.32) s.print = { x: -13, opacity: ease((t - 0.32) / 0.12) * (1 - ease((t - 1.34) / 0.53)) };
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
            typewriter(s, state.time);
            break;
        case 'punch':
            punch(s, state);
            break;
        case 'write':
            hunt(s, state);
            break;
        case 'seal':
            finish(s, state.seal);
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

export function travel(from, to, u, size, top, run) {
    const dir = Math.sign(to.x - from.x) || 1;
    const s = act('pose', { mirror: dir < 0 });
    const rise = Math.min(size * 0.72, Math.max(0, Math.min(from.y, to.y) - top - size * 0.57));
    const progress = run ? ease(u) : ease((u - 0.17) / 0.59);
    const point = {
        x: mix(from.x, to.x, progress),
        y: mix(from.y, to.y, progress) - (run ? 0 : rise * pulse(u, 0.17, 0.76)),
    };
    if (run && Math.abs(to.x - from.x) < size * 0.15) {
        s.mirror = false;
        s.pose = 'blink';
    } else if (run) s.pose = u < 0.93 ? step(u * 0.58) : 'stand1';
    else {
        s.pose = u < 0.86 ? 'coil' : 'stand1';
        s.w = s.h = 1 - ease((u - 0.02) / 0.16) + ease((u - 0.74) / 0.18);
        s.ball = { x: 0, y: -40, angle: dir * u * 560, k: 1 - s.h };
    }
    return { s, point };
}

export function swat(t, dir, die, motion, offset) {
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
    s.y = offset * pulse(t, -0.16, 0.16);
    return s;
}
