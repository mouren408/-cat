// 距离用骰子的边长作单位。只有显示时才转换到聊天区的像素坐标。
export const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));
export const mix = (a, b, t) => a + (b - a) * t;
export function ease(value) {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
}
export const arc = (t) => 4 * t * (1 - t);
export const mod = (n, d) => ((n % d) + d) % d;
const PI = Math.PI;
export const EDGE = 124;
export const CORE = 43;
export const R = 19;
const random = (a, b) => mix(a, b, Math.random());
// 绕同一条棱滚过四面，反方向走时按原路倒序取帧。两两相对的面相加为七。
const spots = [[], [4], [0, 8], [2, 4, 6], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const axes = [0, 1, 2, 0, 0, 2, 1];
function belt(first, next) {
    const hinge = 3 - axes[first] - axes[next];
    return [first, next, 7 - first, 7 - next].map((n) => {
        const turn = hinge !== (axes[n] === 1 ? 2 : 1);
        const dots = spots[n].map((i) => (turn ? (i % 3) * 3 + 2 - Math.floor(i / 3) : i));
        return { n, dots, turn };
    });
}

// 正交投影下，圆角骰子是棱心的投影再向外扩一个圆角半径。
// 将当前翻面角和盘内转角分别投影到消息边界的法线。
export function halfCore(phase) {
    const tilt = (Math.abs(phase - Math.round(phase)) * PI) / 2;
    return CORE * (Math.sin(tilt) + Math.cos(tilt));
}

// 每过一面，走过一段平直边和四分之一圆角。
const pitch = (2 * CORE + (PI * R) / 2) / EDGE;

function radius(phase, angle) {
    return (R + halfCore(phase) * Math.abs(Math.cos(angle)) + CORE * Math.abs(Math.sin(angle))) / EDGE;
}

// 以向左为局部坐标。每段先求旋转轮廓的真实接触点，再用初末速度确定时间。
export function toss(track) {
    const { direction, edge } = track;
    const distance = Math.abs(track.start - track.wall) / edge;
    const span = (track.right - track.left) / edge;
    const double = Math.random() < 0.36;
    const slope = random(-0.13, 0.13),
        spin = random(-0.09, 0.09);
    const yaw = (d) => slope + spin * (1 - Math.exp(-Math.abs(d) * 0.57));
    const rim = (d) => radius(d / pitch, yaw(d));
    function contact(from, sign, limit) {
        let lo = 0,
            hi = limit;
        for (let i = 0; i < 20; i++) {
            const d = (lo + hi) / 2;
            if (d + rim(from + sign * d) < limit) lo = d;
            else hi = d;
        }
        return lo;
    }
    const reach = contact(0, -1, distance);
    const across = contact(-reach, 1, span - rim(-reach));
    const speed = random(15.5, 20.5) * clamp(Math.sqrt(reach / 8), 0.55, 1.18);
    const incoming = double ? Math.max(speed * 1.18, across * 1.35) : speed;
    const initial = Math.max(
        Math.hypot(incoming, Math.sqrt(2 * random(18, 24) * reach)),
        (2 * reach) / 0.87 - incoming,
    );
    const hit = (2000 * reach) / (initial + incoming);
    const power = clamp(incoming / 19);
    const pause = 40 * power;
    const back = incoming * (double ? 0.87 : random(0.73, 0.82));
    const second = double ? hit + pause + (2000 * across) / (back * 1.68) : Infinity;
    const endSpeed = double ? back * 0.47 : back;
    const travel = Math.min((double ? across : reach) * random(0.63, 0.8), endSpeed * 0.74);
    const restart = (double ? second : hit) + pause;
    const stop = restart + (2000 * travel) / endSpeed;
    const duration = stop + 165;
    const last = -reach + (double ? across - travel : travel);
    const final = Math.round(last / pitch);
    const n = 1 + Math.floor(Math.random() * 6);
    const adjacent = [1, 2, 3, 4, 5, 6].filter((x) => x !== n && x !== 7 - n);
    const roll = belt(n, adjacent[Math.floor(Math.random() * 4)]);
    function at(t, lane) {
        // 让每段碰撞先减速，再沿原来的面反翻；转屏或调大小时仅重算投影位置。
        const u = clamp(t / hit);
        const out = reach * u * (1 + ((1 - u) * (initial - incoming)) / (initial + incoming));
        const v = clamp((t - hit - pause) / (second - hit - pause));
        const crossing = double ? across * v * (1 + ((1 - v) * 0.32) / 1.68) : 0;
        const w = clamp((t - restart) / (stop - restart));
        const d = mix(
            crossing - out + (double ? -1 : 1) * travel * w * (2 - w),
            final * pitch,
            ease((t - stop) / 165),
        );
        const unit = lane.edge;
        const width = lane.right - lane.left;
        const firstR = rim(-reach) * unit;
        const local =
            t < hit
                ? mix(Math.abs(lane.start - lane.wall), firstR, out / reach)
                : firstR + ((d + reach) * (width - firstR - rim(across - reach) * unit)) / across;
        const r = rim(d) * unit;
        const offset = clamp(local, r, width - r);
        const x = lane.wall + direction * offset;
        const age = Math.max(0, t - (t >= second ? second : hit));
        const force = power * (t >= second ? 0.72 : 1);
        const press = force * 0.17 * ease(age / 26) * Math.exp(-Math.max(0, age - 26) / 48);
        const bounce = 18 * arc(clamp((age - pause) / 200)) + 4 * arc(clamp((age - pause - 200) / 96));
        const phase = direction * (d / pitch - final);
        const z = force * bounce + 2 * Math.sin(PI * phase) ** 2;
        const ground = lane.ground + lane.rise * (offset / width - 0.5);
        return { x, phase, angle: direction * yaw(d), ground, roll, z, press, age, power: force, n };
    }
    return { at, hit, second, duration, n, double };
}

// 两张预览和插件共用同一条跑道。基线以上给过棱、反弹和斜向位移留出空间。
export function makeLane(x0, x1, ground, size, task) {
    const edge = Math.min(size * 0.46, (x1 - x0) / 6);
    const safeX = (x) => clamp(x, x0 + size * 0.55, x1 - size * 0.55);
    // 左右共用一套局部坐标。斜率的上限留够骰子过棱和碰边弹起的高度。
    const direction = task.direction;
    const wall = direction > 0 ? x0 : x1;
    const from = direction > 0 ? x1 : x0;
    const rise = task.slope * size;
    const lane = ground - Math.abs(rise) / 2;
    const cat = { x: safeX(from - direction * size * 0.64), y: ground - size * 0.165 };
    const other = { x: safeX(wall + direction * size * 0.64), y: cat.y };
    const distance = Math.max(edge * 1.55, Math.abs(cat.x - wall) - size * 0.57 - edge * 0.5);
    const start = wall + direction * distance;
    const launch = lane + rise * (distance / (x1 - x0) - 0.5);

    return { cat, other, ground: lane, launch, start, wall, edge, direction, rise, left: x0, right: x1 };
}
