import { drawing } from './art.js';
import { createDie } from './die.js';

const { sin, cos, PI, exp, abs } = Math;
const clamp = (x) => Math.max(0, Math.min(1, x));
const mix = (a, b, u) => a + (b - a) * u;
const smooth = (x) => ((x = clamp(x)), x * x * (3 - 2 * x));
const e = (t, a, b) => smooth((t - a) / (b - a));
const arch = (x) => ((x = clamp(x)), 4 * x * (1 - x));
const pulse = (t, a, b) => arch((t - a) / (b - a));
const hold = (t, a, b, c, d) => e(t, a, b) * (1 - e(t, c, d));
const spring = (t, f = 22, r = 7) => (t < 0 ? 0 : sin(f * t) * exp(-t * r));
const poses = {
    perch: [161, 148],
    back: [161, 143],
    belly: [194, 140],
    nap: [190, 125],
    loaf: [184, 100],
    round: [161, 148],
    drop: [152, 160],
    panic: [166, 119],
    squash: [189, 76],
};

const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');

const colors = ['#fa9d9b', '#89ddba', '#ffd37a', '#bfa9ec'];

export function createDango(root) {
    root.innerHTML = drawing;
    const svg = root.querySelector('svg'),
        canvas = root.querySelector('canvas');
    // 球在主视框外，触屏对越界的 SVG 引用命中不稳定。热区只跟着露出的那颗球走。
    const toy = document.createElement('span');
    toy.style.cssText = 'position:absolute;left:0;top:0;border-radius:50%;pointer-events:auto;cursor:pointer;touch-action:none';
    toy.hidden = true;
    root.append(toy);
    const drawDie = createDie(canvas);
    const parts = Object.fromEntries([...svg.querySelectorAll('[data-id]')].map((n) => [n.dataset.id, n]));
    parts.holes.innerHTML = many(
        12,
        (i) =>
            '<circle cx="' + (-46 + (i % 6) * 18.5) + '" cy="' + (-79 + Math.floor(i / 6) * 18) + '" r="5.6"/>',
    );
    parts.tray.innerHTML = many(
        12,
        (i) =>
            '<circle cx="' +
            (-62 + i * 11) +
            '" cy="' +
            (-23 - (i % 2) * 4) +
            '" r="6" fill="' +
            colors[i % 4] +
            '"/>',
    );
    parts.confetti.innerHTML = many(
        6,
        (i) => '<circle r="' + (5 + (i % 3)) + '" fill="' + colors[i % 4] + '"/>',
    );
    for (const id of ['holes', 'tray', 'confetti']) {
        [...parts[id].children].forEach((dot, i) => (parts[id + i] = dot));
    }
    parts.keys.innerHTML = [7, 6, 5]
        .map((count, r) =>
            many(
                count,
                (i) =>
                    '<ellipse cx="' +
                    (i - (count - 1) / 2) * 16 +
                    '" cy="' +
                    (-65 + r * 13) +
                    '" rx="7.3" ry="6.5" fill="url(#vanilla)"/>',
            ),
        )
        .join('');

    parts.ink.innerHTML = many(
        5,
        () =>
            '<path stroke-dasharray="1" pathLength="1" d="M-65 0q7 -6 15 0t14 0m10 0q6 5 11 0t15 0m11 0q8 -6 15 0"/>',
    );
    const ink = [...parts.ink.children];
    ink.forEach((path, i) => (parts['line' + i] = path));
    let life = 0;
    // 只在属性改变时写入图层，不在帧内读取布局。
    const cache = new Map();
    function set(k, attr, value) {
        const id = k + attr,
            v = String(value);
        if (cache.get(id) === v) return;
        cache.set(id, v);
        parts[k].setAttribute(attr, v);
    }
    const show = (id, yes) => set(id, 'display', yes ? 'inline' : 'none');
    const use = (id, ref) => set(id, 'href', '#' + ref);
    const round = (n) => Math.round(n * 1000) / 1000;
    function tr(k, x, y, a = 0, w = 1, h = w) {
        set(
            k,
            'transform',
            'translate(' +
                round(x) +
                ' ' +
                round(y) +
                ') rotate(' +
                round(a) +
                ') scale(' +
                round(w) +
                ' ' +
                round(h) +
                ')',
        );
    }
    // 中间姿态只插值重心、占地宽度和高度。耳形、脸颊、下巴随手绘轮廓一起换画。
    function base(t) {
        const breath = sin(life * 2.24);
        return {
            shape: 'loaf',
            x: -12,
            y: 0,
            w: 181 - 1.2 * breath,
            h: 98 + 2.35 * breath,
            tilt: 0,
            face: 0,
            eye: 'sleep',
            mouth: 'smile',
            paws: 0,
            tail: 1 + 3 * sin(life * 2.24 - 0.72),
            sign: '',
            size: 0,
            floor: 1,
        };
    }
    function sign(s, id, x, y, k = 1, a = 0) {
        s.sign = id;
        s.mx = x;
        s.my = y;
        s.size = k;
        s.angle = a;
    }
    function animateCat(s) {
        const { x, y, w, h, tilt, eye, shape } = s;
        const [width, height] = poses[shape];
        const scale = w / width;
        use('outline', shape + 'Line');
        use('figure', shape);
        const perched = shape === 'perch';
        show('leftEar', perched);
        show('rightEar', perched);
        if (perched) {
            tr('leftEar', -51, -104, s.earL || 0);
            tr('rightEar', 48, -104, s.earR || 0, -1, 1);
        }
        const nap = shape === 'nap';
        const back = shape === 'back';
        const belly = shape === 'belly';
        show('face', !back);
        show('scarf', !back && !belly);
        show('sweep', back);
        if (back) tr('sweep', x - 3, -15, s.tail, 1.13);
        for (const id of ['footL', 'footR']) {
            show(id, !!s[id]);
            if (s[id]) tr(id, ...s[id]);
        }
        // 围到身前的尾尖收向根部，背后的卷尾再舒展开。
        const wrap = s.wrap ?? (nap ? 1 : 0);
        show('curl', !back && wrap < 0.99);
        show('wrap', wrap > 0.01);
        if (wrap > 0.01) tr('wrap', 81 * (1 - wrap), -17 * (1 - wrap), 0, (w * wrap) / 190, (h * wrap) / 125);
        show('tongue', !!s.tongue);
        show('beans', !!s.beans);
        if (s.beans) tr('beans', ...s.beans);
        // 下缘稍往里收，歪头时重心仍落在桌上。
        set(
            'body',
            'transform',
            'translate(' +
                round(x) +
                ' ' +
                round(y) +
                ') rotate(' +
                round(tilt) +
                ' 0 ' +
                round(-h * 0.31) +
                ')',
        );
        tr('skin', 0, 0, 0, scale, h / height);
        tr('curl', w * 0.407, -Math.min(33, h * 0.27), s.tail, Math.min(1, w / 161) * (1 - wrap));
        tr(
            'scarf',
            mix(w * 0.084, -1, wrap),
            mix(-h * 0.134, -32, wrap),
            4 - tilt * 0.54 + sin(life * 2.2) * 2 + (s.sway || 0),
            0.78,
            Math.min(0.9, h / 140),
        );
        tr('floor', x + 9, 1, 0, (w + 14) / 182, 1);
        set('floor', 'opacity', round(s.floor));
        // 眼睛跟随重心和高度，换手绘轮廓时不在两组锚点之间跳。
        const fy = mix(-0.407 - 0.033 * e(h, 96, 146), -0.395, wrap);
        const faceScale = Math.min(1.07, w / 155);
        const fheight = Math.min(1, h / 88);
        if (belly) tr('face', -49, -74, -34, 0.75);
        else tr('face', -4 + s.face, h * fy + (s.down || 0), s.cheek || 0, faceScale, fheight);
        const open = eye === 'open' || eye === 'wide' || eye === 'dot';
        show('eyes', open);
        show('lids', !open && eye !== 'dizzy');
        show('swirlEyes', eye === 'dizzy');
        show('yawn', s.mouth === 'yawn');
        if (open)
            tr(
                'eyes',
                0,
                0,
                0,
                eye === 'wide' ? 1.11 : eye === 'dot' ? 0.79 : 1,
                eye === 'wide' ? 1.23 : eye === 'dot' ? 0.69 : 1,
            );
        else
            set(
                'lids',
                'd',
                eye === 'grit'
                    ? 'M-45 -10L-27 0L-45 9M45 -10L27 0L45 9'
                    : eye === 'proud'
                      ? 'M-47 2Q-36 -11 -24 1M24 1Q35 -11 47 2'
                      : 'M-47 0Q-36 9 -23 0M23 0Q36 9 47 0',
            );
        show('omega', s.mouth === 'smile');
        show('teeth', s.mouth === 'grit');
        show('gasp', s.mouth === 'gasp');
        show('grip', !!s.handle);
        if (s.handle) {
            // 松爪飞出去时猫挡在握把前面。
            {
                // 调整握把遮挡时，身体要始终留在呼吸层里。
                const first = s.released ? parts.grip : parts.breath;
                if (parts.cat.firstElementChild !== first) parts.cat.prepend(first);
            }
            tr('grip', ...s.handle);
        }
        for (const [id, side] of [
            ['pawL', -1],
            ['pawR', 1],
        ]) {
            show(id, s.paws > 0.01);
            if (s.paws > 0.01) {
                const xx = x + side * 36,
                    yy = y - 9;
                const [px, py] = s[id] || [xx, yy];
                tr(id, px, py, side * 9 + tilt * 0.32, s.paws, 0.9 * s.paws);
            }
        }
        show('sign', s.size > 0.01);
        if (s.size > 0.01) {
            use('sign', s.sign);
            tr('sign', s.mx, s.my, s.angle, s.size);
        }
    }
    function idle() {
        const s = base(0);
        Object.assign(s, { shape: 'nap', x: -5, w: 193, h: 125, face: -6 });
        sign(s, 'bubble', -14, -42, 0.65, -15);
        return s;
    }
    function poke(t) {
        const s = base(t);
        const jump = e(t, 0.105, 0.283),
            settle = e(t, 1.88, 2.72);
        const lift = jump * (1 - settle);
        const dip = pulse(t, 0, 0.155),
            jolt = spring(t - 0.28, 24, 7);
        const tilt = hold(t, 0.78, 1.17, 1.46, 1.86);
        const blink = pulse(t, 0.62, 0.76);
        s.shape = t < 0.155 ? 'nap' : t < 0.34 ? 'drop' : t < 2.38 ? 'round' : 'nap';
        s.wrap = 1 - hold(t, 0.05, 0.25, 2.21, 2.62);
        s.sway = 15 * spring(t - 0.31, 17, 6) + 8 * spring(t - 1.79);
        s.x = -5 - 7 * lift;
        s.w = 193 - 38 * lift + 10 * dip - 13 * jolt;
        s.h = 125 + 27 * lift - 21 * dip + 24 * jolt - 7 * tilt;
        s.y = -9 * pulse(t, 0.16, 0.38) - 4 * tilt;
        s.tilt = -6 * jolt + 16 * tilt + 2 * spring(t - 1.83);
        s.cheek = 5 * tilt;
        s.face = 5 * tilt - 6 * (1 - lift);
        s.tail += 37 * spring(t - 0.3, 13, 3.3) + 21 * tilt + 27 * spring(t - 1.64, 13, 3);
        s.paws = 0.86 * hold(t, 0.13, 0.3, 1.91, 2.52);
        s.eye =
            t < 0.15 || t > 2.31
                ? 'sleep'
                : t < 1.59
                  ? blink > 0.45
                      ? 'sleep'
                      : t < 0.77
                        ? 'wide'
                        : 'open'
                  : 'proud';
        s.mouth = t > 0.15 && t < 0.8 ? 'gasp' : 'smile';
        if (t < 0.062) sign(s, 'bubble', s.x - 10, -s.h * 0.4 + 6, mix(0.65, 0.62, e(t, 0, 0.062)), -17);
        else if (t < 0.22) sign(s, 'burst', s.x - 23, -s.h * 0.4 - 7, 1.1 * pulse(t, 0.062, 0.22));
        else if (t > 0.61)
            sign(
                s,
                'question',
                s.x + 83,
                -146 - 9 * tilt,
                hold(t, 0.61, 0.78, 1.49, 1.72) * (1 + 0.24 * spring(t - 0.77)),
                12 + tilt * 9,
            );
        return s;
    }
    function typing(t) {
        const s = base(t);
        const appear = e(t, 0.03, 0.36),
            away = e(t, 4.12, 4.48);
        const pop = appear + 0.065 * arch(appear) - away;
        tr('writer', 0, 0, 0, pop);
        const grab = e(t, 0.22, 0.55),
            release = e(t, 2.81, 2.9);
        const strain = hold(t, 0.76, 1.18, 1.28, 1.52);
        const tug = hold(t, 2.03, 2.34, 2.64, 2.84);
        const stretch = hold(t, 1.53, 1.89, 1.93, 2.28);
        const jiggle = sin(t * 62) * strain;
        // 两爪、横把和杠杆末端同轴。第一次几乎拉不动，第二次到底再松脱。
        const a = -46 + strain * 4 + jiggle * 0.55 - stretch * 7 + 46 * tug - 7 * spring(t - 2.84, 29, 10);
        const gx = -49 + 144 * cos((a * PI) / 180),
            gy = -101 + 144 * sin((a * PI) / 180);
        tr('leverArm', -49, -101, a);
        const shift = e(t, 2.18, 2.39);
        tr('carriage', -9 + 23 * shift + 6 * spring(t - 2.39, 34, 10), 0);
        tr('paper', 0, 17 * (1 - shift));
        tr('keys', 0, 1.8 * pulse(t, 2.31, 2.42));
        tr('space', 0, 3 * pulse(t, 2.32, 2.47));
        const grabHeight = 149 + 15 * strain - 24 * stretch - 48 * tug + 3 * jiggle;
        const flight = pulse(t, 0.17, 0.55),
            fling = pulse(t, 2.83, 3.29);
        const thud = pulse(t, 3.26, 3.48);
        const recoil = spring(t - 3.46);
        const calm = e(t, 4.1, 4.83);
        s.shape =
            t < 0.11
                ? 'loaf'
                : t < 0.2
                  ? 'squash'
                  : t < 0.46
                    ? 'round'
                    : t < 2.13
                      ? 'drop'
                      : t < 2.76
                        ? 'loaf'
                        : t < 3.27
                          ? 'round'
                          : t < 3.445
                            ? 'squash'
                            : t < 4.51
                              ? 'round'
                              : 'loaf';
        const alert = grab * (1 - calm),
            hang = grab * (1 - release);
        s.x = mix(-12, mix(gx + 9, 104 - 12 * thud, release), alert) + jiggle * 2;
        s.w +=
            (-38 + 35 * tug - 7 * strain + 13 * stretch) * hang +
            (-29 + 59 * thud - 12 * recoil) * release * (1 - calm) +
            17 * pulse(t, 0.025, 0.19);
        s.h = mix(
            s.h - 25 * pulse(t, 0.025, 0.2),
            mix(grabHeight, 143 - 68 * thud + 17 * recoil, release),
            alert,
        );
        s.y =
            mix(0, gy + grabHeight - 11, hang) -
            44 * flight -
            83 * fling -
            10 * pulse(t, 3.45, 3.67) -
            34 * pulse(t, 4.12, 4.81);
        s.floor = 1 + Math.min(0, s.y) / 165;
        s.tilt = -7 * flight + 4 * strain + 5 * jiggle + 6 * stretch - 4 * tug + 16 * fling + 9 * recoil;
        s.tail +=
            -13 * alert +
            24 * spring(t - 0.51, 15, 4) -
            15 * strain +
            28 * spring(t - 2.25) +
            24 * fling +
            12 * recoil;
        s.eye =
            t < 0.14
                ? 'sleep'
                : t < 0.74
                  ? 'open'
                  : t < 1.4
                    ? 'grit'
                    : t < 1.85
                      ? 'dot'
                      : t < 2.72
                        ? 'grit'
                        : thud > 0.13
                          ? 'grit'
                          : t < 4.14
                            ? 'wide'
                            : t < 4.6
                              ? 'proud'
                              : 'sleep';
        s.mouth = s.eye === 'grit' ? 'grit' : s.eye === 'wide' || s.eye === 'dot' ? 'gasp' : 'smile';
        s.face = -6 * alert;
        s.released = t >= 2.83;
        s.sway = -16 * spring(t - 2.35) + 17 * spring(t - 3.34, 19, 6);
        s.handle = [gx * pop, gy * pop, 0, pop];
        s.paws = hold(t, 0.17, 0.38, 4.21, 4.74);
        for (const [key, side] of [
            ['pawL', -1],
            ['pawR', 1],
        ]) {
            // 松手后沿脸颊外侧甩开，避开眼睛。两爪比身体晚一点着地。
            const latch = e(t, 0.21, 0.5) * (1 - e(t, 2.79, 2.96));
            const arc = pulse(t, 2.79, 2.97) + pulse(t, 0.2, 0.5);
            s[key] = [
                mix(s.x + side * 41, gx + side * 27, latch) + side * arc * 38,
                mix(s.y - 9 - 54 * flight - 33 * fling, gy - 4, latch) - 7 * spring(t - 3.31),
            ];
        }
        if (t > 2.77)
            sign(
                s,
                'bell',
                -89,
                -232 - 12 * pulse(t, 2.77, 3.65),
                hold(t, 2.77, 2.91, 3.55, 3.8),
                18 * sin((t - 2.77) * 26),
            );
        return s;
    }
    // progress 的整数部分是完成的孔数，每一拍都经历起跳、落地和回弹。
    // AI 刚开口时暂时停在当帧，零个孔也不会伪造一次下压。
    let counter = -1,
        particles = [];
    function punching(t, { progress, rush = -1, out = -1 }) {
        const s = base(t);
        const phase = progress % 1;
        const n = Math.floor(progress) + (phase >= 0.68 ? 1 : 0);
        const hurry = rush >= 0,
            fast = rush >= 0.135;
        const press = pulse(phase, 0.68, 1);
        const air = pulse(phase, 0, 0.68);
        const lose = hold(out, 0, 0.18, 0.23, 0.4),
            fall = pulse(out, 0.32, 0.62);
        const carrier = e(t, 0.08, 0.52) * (1 - e(out, 0.32, 0.61));
        const contact = -136 + press * 25;
        const lift = e(t, 0.03, 0.34) * (1 - e(out, 0.39, 0.64));
        tr('puncher', 0, 0, 0, lift + 0.05 * arch(lift));
        tr('beam', 0, contact);
        const card = n ? ((n - 1) % 12) + 1 : 0;
        tr('ticket', 0, 14 - 2.4 * card - 5 * press - 134 * e(out, 0.21, 0.49));
        set('ticket', 'opacity', 1 - e(out, 0.34, 0.49));
        if (n !== counter) {
            if (n > counter && counter >= 0) particles.unshift({ t, n });
            particles.length = Math.min(6, particles.length);
            counter = n;
            parts.counter.textContent = String(n % 100).padStart(2, '0');
            for (let i = 0; i < 12; i++) {
                show('holes' + i, i < card);
                show('tray' + i, i < n);
            }
        }
        for (let i = 0; i < 6; i++) {
            const drop = particles[i];
            const age = drop ? (t - drop.t) / 0.46 : 1;
            show('confetti' + i, age >= 0 && age < 1);
            if (age < 1 && age >= 0) {
                const j = drop.n;
                tr(
                    'confetti' + i,
                    (j % 2 ? 1 : -1) * (77 + (48 + (j % 4) * 9) * age),
                    -81 * (1 - age) - (59 + (j % 3) * 15) * arch(age) - 8,
                    380 * age,
                    1,
                    0.33 + 0.67 * abs(cos(age * 11)),
                );
                set('confetti' + i, 'fill', colors[j % 4]);
            }
        }
        const sprint = e(rush, 0.135, 0.205) * (1 - e(out, 0, 0.09));
        const shake = sprint * sin(47 * t);
        const startled = hold(rush, 0, 0.042, 0.135, 0.219);
        const impact = pulse(out, 0.565, 0.72);
        s.shape =
            t < 0.11
                ? 'loaf'
                : startled > 0.38
                  ? 'drop'
                  : press > 0.34 || impact > 0.26
                    ? 'squash'
                    : fast && out < 0.12
                      ? 'panic'
                      : 'round';
        s.x = -7 + air * (n % 2 ? 7 : -6) + 4 * shake + 51 * lose;
        s.y = contact * carrier - (44 - 15 * sprint) * air - 61 * pulse(t, 0.09, 0.52) - 26 * fall + 4 * lose;
        s.h = 120 + 20 * air - 35 * press + 24 * startled - 25 * impact;
        s.w = 160 - 12 * air + 27 * press + 19 * impact;
        s.floor = 1 - 0.94 * carrier;
        s.tilt = air * (n % 2 ? -6 : 6) + shake * 6 + 22 * lose - 12 * fall + 6 * spring(out - 0.39);
        s.tail += 18 * air + 14 * press + 17 * shake - 35 * lose + 30 * spring(out - 0.39, 14, 4);
        s.sway = -14 * press + 9 * air - 14 * spring(rush - 0.145) + 17 * spring(out - 0.59);
        s.eye = !hurry ? 'proud' : out < 0.1 ? 'wide' : out < 0.26 ? 'grit' : 'open';
        s.mouth = hurry && out < 0.1 ? 'gasp' : s.eye === 'grit' ? 'grit' : 'smile';
        s.face = 4 * shake - 7 * lose;
        s.paws = hold(out, 0, 0.13, 0.39, 0.6);
        s.pawL = [s.x - 48, s.y - 10];
        s.pawR = [s.x + 27, s.y - 3 - 26 * lose];
        if (hurry && rush < 0.24) sign(s, 'bang', s.x + 92, s.y - s.h + 7, hold(rush, 0, 0.04, 0.18, 0.24), 13);
        else if (hurry)
            sign(
                s,
                'sweat',
                s.x + 90,
                s.y - s.h + 19 + 6 * shake,
                e(rush, 0.24, 0.32) * (1 - e(out, 0.16, 0.33)),
                -17 + 6 * shake,
            );
        return s;
    }
    // 纸卷底沿不动，出纸时上缘升高。笔尖是笔杆、两爪和视线的共同支点。
    function writing(t, { tokens, pen, open = 1, think = 0, seal = -1 }) {
        const s = base(t);
        const h = 88 + clamp(tokens / 1500) * 63;
        tr('page', 0, 0, 0, open);
        tr('paperTop', 0, -h);
        set('sheet', 'd', 'M-94 ' + -h + 'h188V-25Q74 -32 0 -28Q-77 -24 -94 -26Z');
        set('margin', 'd', 'M-77 ' + (-h + 7) + 'V-31');
        const lines = 5 * clamp(tokens / 1500) ** 0.45;
        // 纸向下放，写过的行随纸走，新墨迹始终留在笔尖附近。
        const row = Math.max(0, Math.ceil(lines) - 1);
        const feed = e(lines - row, 0, 0.27);
        ink.forEach((_, i) => {
            const id = 'line' + i;
            show(id, i <= row && lines > 0);
            if (i > row || !lines) return;
            const y = -h + 24 + 16 * (row - i - (i < row ? 1 - feed : 0));
            tr(id, 0, y);
            const length = i === row ? 0.67 * Math.min(1, (lines - i) * 1.6) : 1 - 0.063 * (i % 3);
            set(id, 'stroke-dashoffset', round(1 - length));
        });
        const stamp = seal >= 0;
        const raise = hold(seal, 0, 0.21, 0.36, 0.46),
            smack = pulse(seal, 0.395, 0.61);
        const inspect = hold(seal, 0.55, 0.67, 0.79, 0.94);
        const nod = pulse(seal, 0.9, 1.09);
        const fold = stamp ? e(seal, 1.09, 1.32) : 0;
        const inked = stamp && seal >= 0.46;
        const withdraw = stamp ? e(seal, 0, 0.14) : 0;
        const lift = stamp ? withdraw : think;
        const shimmy = sin(pen) * (1 - lift);
        const nibX = 22 + shimmy * 17;
        const nibY = -h + 24 + sin(2 * pen) * 4 - lift * 15;
        const angle = 6 * shimmy - 2 * think + 3 * sin(3 * pen);
        set('vane', 'transform', 'rotate(' + round(-4.5 * cos(pen) * (1 - lift)) + ' 12 -62)');
        show('wet', lines - row > 0.56);
        if (lines - row > 0.56) {
            tr('wet', 0, -h + 24);
            set('wet', 'd', 'M-6 0q6 -5 12 0T' + round(nibX) + ' ' + round(sin(2 * pen) * 4 * (1 - lift)));
        }
        const gripX = nibX + 13 + sin((angle * PI) / 180) * 48;
        const gripY = nibY - 50;
        show('seal', inked);
        if (inked) tr('seal', 52, -h + 25, -12, 0.76 + 0.14 * spring(seal - 0.46));
        s.shape =
            smack > 0.3 ? 'squash' : raise > 0.4 ? 'drop' : withdraw > 0.35 || think > 0.25 ? 'round' : 'loaf';
        s.x = -35 + shimmy * 17 + 12 * smack + 9 * inspect + 27 * fold;
        s.y = (-h + 10) * open + 22 * smack + 6 * nod;
        s.h = 110 + 16 * think + 28 * raise - 33 * smack - 7 * nod + 14 * fold;
        s.w = 151 - 16 * raise + 23 * smack;
        s.tilt = 4 + shimmy * 6 - 16 * think - 13 * raise + 9 * smack + 10 * inspect - 5 * nod;
        s.eye = smack > 0.32 ? 'grit' : seal > 0.8 ? 'proud' : think > 0.4 ? 'open' : 'dot';
        s.face = 11 + shimmy * 4;
        s.tongue = withdraw < 0.3 && think < 0.4;
        s.sway = -6 * shimmy + 10 * spring(seal - 0.48);
        s.tail += shimmy * 7 + 18 * raise + 12 * spring(seal - 0.56);
        s.floor = 0.14;
        s.paws = open * (0.96 + 0.11 * raise);
        show('pen', lift < 1 || !stamp);
        tr('pen', nibX, nibY * open, angle, stamp ? 1 - lift : open);
        const left = [gripX - 14, gripY * open + 9];
        const right = [gripX + 15, gripY * open - 3];
        if (stamp) {
            // 从最后一笔松爪，露出肉球，落爪时和纸上的印子共用支点。
            const press = hold(seal, 0.36, 0.46, 0.52, 0.66);
            const x = mix(right[0], mix(19 + 5 * raise, 52, press), withdraw);
            const y = mix(right[1], mix(s.y - 6 - 88 * raise - 18 * inspect, -h + 25, press), withdraw);
            const prop = e(seal, 0, 0.19);
            s.pawL = [mix(left[0], s.x - 21, prop), mix(left[1], s.y - 6, prop)];
            s.pawR = [x, y];
            if (raise > 0.4) s.beans = [x, y, 0, 0.5 * raise];
            if (seal > 0.79)
                sign(s, 'flower', s.x + 98, s.y - 99, hold(seal, 0.79, 0.94, 1.11, 1.3), -16 + nod * 22);
        } else {
            s.pawL = left;
            s.pawR = right;
            if (think) sign(s, 'question', s.x - 78, s.y - 139, think, -16);
        }
        return s;
    }
    // 瞬移的路程由外层按屏幕坐标安排，毛线球先滚一小截再离开桌沿。
    function jump(u, dir) {
        const s = base(u);
        const tuck = e(u, 0, 0.19),
            unroll = e(u, 0.72, 0.87),
            curl = tuck - unroll;
        const land = pulse(u, 0.73, 0.87),
            springUp = spring(u - 0.86, 37, 17);
        const ball = u > 0.154 && u < 0.76;
        show('ball', ball);
        if (ball) {
            const spin = dir * (140 * e(u, 0.15, 0.29) + 340 * e(u, 0.29, 0.78));
            // 先转动毛线，再沿地面方向压缩，球底在触地的那一帧贴住桌面。
            const sy = 1 - 0.36 * land;
            set(
                'ball',
                'transform',
                'translate(0 ' +
                    round(-54 * sy) +
                    ') scale(' +
                    round(1 + 0.24 * land) +
                    ' ' +
                    round(sy) +
                    ') rotate(' +
                    round(spin) +
                    ')',
            );
        }
        s.hide = ball;
        s.shape = land > 0.23 ? 'squash' : u < 0.08 ? 'round' : u < 0.81 ? 'panic' : 'round';
        s.h = 125 - 17 * curl - 42 * land + 23 * springUp;
        s.w = 162 - 45 * curl + 49 * land - 15 * springUp;
        s.x = -6 * (1 - curl);
        s.sway = 17 * spring(u - 0.84, 46, 17);
        s.y = -8 * pulse(u, 0.85, 0.97);
        s.tail += 32 * spring(u - 0.825, 34, 12) - curl * 100;
        s.eye = u < 0.83 ? 'grit' : 'open';
        s.mouth = u < 0.83 ? 'grit' : 'smile';
        s.floor = 1 - 0.18 * curl;
        s.curl = 1 - curl;
        if (u > 0.68) sign(s, 'smoke', 0, -1, hold(u, 0.68, 0.78, 0.82, 0.94));
        return s;
    }
    function pounce(track, time, die, motion, size) {
        const s = base(time);
        const wind = hold(time, -0.51, -0.34, -0.15, -0.055);
        const wiggle = sin(e(time, -0.48, -0.125) * 4 * PI) * wind;
        const lunge = e(time, -0.128, 0) * (1 - e(time, 0, 0.18));
        const hit = pulse(time, -0.002, 0.104);
        const kick = pulse(time, 0.024, 0.28);
        const star = time - motion.duration / 1000;
        const six = motion.n === 6;
        const cheer = six ? pulse(star, 0, 0.32) : 0;
        s.shape = wind > 0.5 ? 'squash' : time >= -0.125 && time < 0.019 ? 'loaf' : 'round';
        s.w = 154 + 26 * wind + 31 * lunge - 42 * hit - 14 * kick;
        s.h = 120 - 41 * wind - 20 * lunge + 41 * hit + 15 * kick;
        const aim = ((abs(track.cat.x - track.start) - track.edge * 0.5) * 220) / size;
        s.x = 6 + 9 * wind + wiggle * 7 + (s.w * 0.5 - aim - 6) * lunge + 10 * kick;
        const settle = six ? spring(star - 0.32) : 0;
        s.h -= 10 * settle;
        s.w += 8 * settle;
        s.y = -14 * pulse(time, -0.14, 0) - 30 * kick - 22 * cheer;
        s.sway = 13 * spring(time - 0.03) - 11 * kick - 7 * cheer;
        s.floor = 1 + s.y / 70;
        s.tail += wiggle * 29 + 15 * kick + 12 * spring(time - 0.27) - 18 * cheer;
        s.tilt = -6 * wiggle - 9 * lunge + 11 * kick + 8 * spring(time - 0.28);
        s.face = -9 + clamp(abs(die.x - track.cat.x) / size) * 3;
        s.eye = hit > 0.05 ? 'grit' : star >= 0 ? 'proud' : time < 0 ? 'dot' : 'open';
        s.mouth = hit ? 'grit' : kick ? 'gasp' : 'smile';
        if (time < 0.12) sign(s, 'dash', s.x + 92, s.y - 59, hold(time, -0.14, -0.07, 0.02, 0.12), 6);
        else if (six) sign(s, 'flower', -78, -149, hold(star, 0, 0.09, 0.28, 0.39), -13 + cheer * 23);
        return s;
    }
    // 支点始终在脚底。舔爪和洗脸各有独立的爪尖轨迹，伸展先送出前爪再压低胸口。
    function companion(t, { move = 'awake', beat = 1, side = 1, aim = 1, stroke, belly }) {
        const s = base(t);
        // 扑球过程中被键响打断，也要收起毛线球。
        show('ball', move === 'chase');
        Object.assign(s, { shape: 'perch', h: 147, w: 164, x: -10, eye: 'open', paws: 0.84 });
        const enter = hold(t, 0, 0.32, 1.74, 2.13);
        const beat2 = sin(t * PI * 4);
        if (move === 'meow') {
            const turn = hold(t, 0, 0.32, 0.73, 1.13);
            const up = pulse(t, 0.22, 0.68);
            s.h += 8 * up - 12 * pulse(t, 0, 0.22);
            s.face = -12 * turn;
            s.tilt = -13 * turn + 4 * spring(t - 0.72);
            s.earR = -16 * spring(t - 0.15);
            s.tail += 26 * sin(6 * t) * turn;
            s.mouth = up > 0.34 ? 'gasp' : 'smile';
            s.eye = t > 0.48 && t < 0.97 ? 'proud' : 'open';
        } else if (move === 'walk') {
            const gait = sin(t * PI * 5);
            const step = abs(gait);
            s.h -= 14 + 6 * (1 - step);
            s.w += 6 * (1 - step);
            s.y = -12 * step;
            s.face = 15;
            s.tilt = 4 + 5 * gait;
            s.pawL = [-47 + 13 * cos(t * PI * 5), -8 - 14 * Math.max(0, gait)];
            s.pawR = [31 - 13 * cos(t * PI * 5), -8 + 14 * Math.min(0, gait)];
            s.tail = 12 + 18 * sin(t * PI * 2.5 - 0.6);
            s.sway = -13 * gait;
            s.earL = -7 * step;
        } else if (move === 'hop' || move === 'land') {
            const dip = move === 'hop' ? pulse(t, 0, 0.21) : 0;
            const air = move === 'hop' ? pulse(t, 0.15, 0.48) : 0;
            const impact = t - (move === 'hop' ? 0.48 : 0.14);
            const squash = pulse(impact, -0.04, 0.14) - 0.53 * spring(impact - 0.09, 23, 10);
            s.h += 14 * air - 29 * dip - 45 * squash;
            s.w += 20 * dip - 14 * air + 26 * squash;
            s.eye = squash > 0.4 ? 'grit' : 'open';
            s.tail += 20 * air + 39 * spring(impact, 16, 6);
            s.pawR = [32, -9 + 8 * air];
            s.earL = -24 * squash;
            s.earR = 24 * squash;
            s.floor = 1 - air;
        } else if (move === 'angry') {
            const spin = hold(t, 0.32, 0.58, 2.61, 2.96);
            const flat = sin(PI * spin);
            const huff = pulse(t, 0.02, 0.31);
            s.w -= 28 * flat;
            s.h -= 20 * huff + 9 * flat + 8 * spin;
            s.face = -22 * spin;
            s.eye = t < 0.56 ? 'grit' : 'dot';
            s.tilt = -9 * flat + 5 * huff;
            if (spin > 0.5) {
                s.shape = 'back';
                s.paws = 0;
                s.tail = 38 + 20 * sin(t * 8) + 18 * spring(t - 0.6);
            }
            sign(s, 'grump', 70, -135 + 4 * sin(t * 12), hold(t, 0.06, 0.2, 1.34, 1.64), 14);
        } else if (move === 'rub') {
            const roll = belly ?? hold(t, 1.85, 2.32, 3.54, 4.15);
            const lean = stroke ?? sin(t * 9);
            const rolling = sin(PI * roll);
            const kick = sin(t * 8);
            s.eye = 'proud';
            s.earL = -24 + 9 * lean;
            s.earR = 18 + 9 * lean;
            s.tilt = 8 * lean - 18 * rolling;
            s.h -= 24 + 13 * rolling + 5 * abs(lean);
            s.w += 11 + 10 * rolling;
            s.tail += 24 * sin(t * 6);
            s.face = lean * 14;
            if (roll > 0.5) {
                Object.assign(s, { shape: 'belly', w: 186, h: 132, x: -3, tilt: -6 * rolling + 2 * lean });
                s.pawL = [-28, -26 + 4 * kick];
                s.pawR = [9, -82 - 6 * kick];
                s.footL = [54, -22 - 5 * kick, 24, 0.93];
                s.footR = [65, -82 + 5 * kick, 31, 0.93];
            }
        } else if (move === 'lift') {
            const kick = sin(17 * t);
            const tug = e(t, 0, 0.16) + 0.3 * spring(t - 0.16);
            s.h += 26 * tug;
            s.w -= 20 * tug;
            s.y = -19 * tug;
            s.floor = 0;
            s.tilt = 5 * sin(t * 6);
            s.eye = 'wide';
            s.mouth = 'gasp';
            s.earL = -21 * tug;
            s.earR = 22 * tug;
            s.pawL = [-65, -69 + 10 * kick];
            s.pawR = [48, -64 - 11 * kick];
            s.footL = [-35, -16 - 7 * kick, -12 + 22 * kick, 0.84];
            s.footR = [14, -16 + 7 * kick, 12 + 22 * kick, 0.84];
            s.tail = 13 + 23 * sin(t * 9 - 0.3);
        } else if (move === 'peek') {
            const lean = e(t, 0, 0.22) * (1 - e(beat, 1.25, 1.58));
            const twitch = spring(beat, 31, 9);
            s.face = aim * 14 * lean;
            s.down = 13 * lean;
            s.cheek = aim * 7 * lean;
            s.tilt = aim * 7 * lean + side * 3 * twitch;
            s.earL = lean * (-7 + (side < 0 ? 34 : -10) * twitch);
            s.earR = lean * (14 + (side > 0 ? 34 : -10) * twitch);
            s.h += 5 * twitch - 10 * lean;
            s.w += 7 * lean;
            s.eye = lean > 0.6 ? 'wide' : 'open';
            s.pawL = [s.x - 34 + 6 * aim * lean, -9 + 5 * lean];
            s.pawR = [s.x + 34 + 6 * aim * lean, -9 + 4 * lean];
            s.tail += 10 * twitch;
        } else if (move === 'lick' || move === 'wash') {
            const lick = move === 'lick';
            const rub = (0.5 + 0.5 * beat2) * enter;
            s.tilt = (-10 + beat2 * 4) * enter;
            s.h -= enter * (lick ? 14 : 6) + rub * 8;
            s.face = -8 * enter;
            s.down = 6 * enter;
            s.pawL = [
                s.x - 37 + enter * (lick ? 26 : 2) - rub * 7,
                -10 - enter * (lick ? 14 : 42) - rub * (lick ? 5 : 43),
            ];
            s.eye = enter > 0.55 ? 'proud' : 'open';
            s.tongue = lick && rub > 0.25;
            s.earL = -17 * rub;
            s.tail += 14 * rub;
        } else if (move === 'tidy') {
            // 看一眼歪掉的领巾，左爪按住一角，右爪拨正。松开后领巾和耳尖晚一点停。
            const glance = hold(t, 0.06, 0.33, 1.16, 1.52);
            const pin = hold(t, 0.29, 0.61, 1.1, 1.38);
            const lift = hold(t, 0.45, 0.68, 0.97, 1.23);
            const tug = hold(t, 0.66, 0.94, 0.99, 1.23);
            const loose = spring(t - 1.09, 19, 5.7);
            const chin = pulse(t, 1.28, 1.92);
            s.face = 11 * glance;
            s.down = 7 * glance - 5 * chin;
            s.cheek = 6 * glance - 8 * tug;
            s.tilt = 5 * glance - 10 * tug - 4 * chin;
            s.h += -9 * glance + 6 * tug + 6 * chin;
            s.w += 4 * glance - 3 * chin;
            s.eye = t > 1.14 && t < 1.81 ? 'proud' : glance > 0.55 ? 'dot' : 'open';
            s.pawL = [s.x - 36 + 39 * pin, -9 - 8 * pin + 4 * tug];
            s.pawR = [s.x + 36 + 19 * lift + 6 * tug, -9 - 9 * lift - 17 * tug];
            s.sway = 8 * glance - 27 * tug + 14 * loose;
            s.earR = -12 * glance + 16 * spring(t - 1.19);
            s.tail += -13 * pin + 16 * chin + 7 * loose;
        } else if (move === 'stretch') {
            const reach = hold(t, 0.05, 0.78, 1.36, 2.12);
            const yawn = hold(t, 0.58, 0.96, 1.25, 1.76);
            s.shape = reach > 0.48 ? 'loaf' : 'perch';
            s.h -= 57 * reach - 14 * spring(t - 1.85);
            s.w += 20 * reach;
            s.tilt = 8 * reach;
            s.face = 13 * reach;
            s.down = -7 * yawn;
            s.pawL = [s.x - 36 + reach * 24, -10 + 9 * reach];
            s.pawR = [s.x + 36 + reach * 38, -10 + 11 * reach];
            s.eye = reach > 0.4 ? 'proud' : 'open';
            s.mouth = yawn > 0.44 ? 'yawn' : 'smile';
            s.tail -= 36 * reach;
        } else if (move === 'look') {
            const turn = hold(t, 0.1, 0.4, 0.69, 0.94) - hold(t, 0.93, 1.15, 1.62, 2.1);
            s.face = turn * 15;
            s.tilt = turn * 9;
            s.down = -7 * abs(turn);
            s.tail += turn * 18;
            s.earL = turn * 17;
            s.eye = t > 0.72 && t < 0.82 ? 'sleep' : 'open';
        } else if (move === 'chase') {
            const ball = hold(t, 0, 0.17, 1.91, 2.25);
            const nudge = e(t, 0.6, 0.94) - e(t, 1.36, 1.93);
            const leap = pulse(t, 0.72, 1.19);
            const pounce = hold(t, 0.68, 1.14, 1.23, 1.86);
            const hit = pulse(t, 1.13, 1.38);
            // 毛线球露在猫的点击区外，给手指留出戳球的位置。
            const x = 139 + 33 * nudge;
            const y = -25 - 22 * pulse(t, 0.6, 0.94) - 12 * pulse(t, 1.3, 1.8);
            tr('ball', x, y, nudge * 260, 0.44 * ball);
            if (ball > 0.55) s.toy = { x, y };
            s.x += 70 * pounce - 12 * enter;
            s.y = -38 * leap;
            s.face = 14 * enter;
            s.down = 9 * enter;
            s.h -= enter * 24 + 34 * hit;
            s.w += 16 * hit;
            s.tilt = 7 * enter - 14 * leap;
            s.eye = hit > 0.25 ? 'grit' : 'open';
            s.pawR = [s.x + 39 + enter * 39, s.y - 10 - 25 * enter];
            s.tail += leap * 15;
        } else if (move === 'doze') {
            const yaw = hold(t, 0.14, 0.51, 0.92, 1.38);
            const nod = pulse(t, 1.36, 1.98) + pulse(t, 2.05, 2.74);
            const tuck = e(t, 2.47, 3.13);
            s.shape = tuck > 0.42 ? 'nap' : 'perch';
            s.tilt = nod * 10 - yaw * 7;
            s.down = 11 * nod - 11 * yaw;
            s.h += 10 * yaw - 21 * nod - 22 * tuck;
            s.w += 29 * tuck;
            s.wrap = tuck;
            s.eye = (t > 0.21 && t < 1.33) || nod > 0.33 || t > 2.4 ? 'sleep' : 'dot';
            s.mouth = yaw > 0.45 ? 'yawn' : 'smile';
            s.x += 5 * tuck;
            s.paws *= 1 - tuck;
            s.face = -6 * tuck;
            s.earR = 17 * nod;
            s.earL = -13 * nod;
        } else if (move === 'dizzy') {
            const whirl = t * 17;
            s.eye = 'dizzy';
            s.mouth = 'gasp';
            s.tilt = 12 * sin(whirl);
            s.x += 11 * cos(whirl);
            s.h = 128 + 9 * sin(whirl);
            sign(
                s,
                'swirls',
                7 * sin(whirl),
                -168 + 6 * cos(whirl),
                hold(t, 0, 0.065, 0.43, 0.53),
                8 * sin(whirl),
            );
        }
        return s;
    }
    let active = '',
        rushed = false;
    // 图内的眼睛和尾巴若循环播放，停住的几秒里浏览器也会逐帧重算样式。
    // 只约下一次眨眼或翻尾尖，隐藏、转场和工作时立刻取消。
    let accentTimer = 0,
        accent;
    function pause() {
        clearTimeout(accentTimer);
        accentTimer = 0;
        accent?.cancel();
        accent = null;
    }
    function scheduleAccent(kind) {
        const sleep = kind === 'idle';
        let bubble = true;
        function animate() {
            accentTimer = 0;
            if (document.hidden || root.host.hidden || !root.host.isConnected || active !== kind) return;
            if (!sleep) {
                accent = parts.eyes.animate({ scale: ['1 1', '1 .09', '1 1'] }, 110);
            } else if (bubble) {
                accent = parts.sign.animate({ opacity: [0, 1, 1, 0], offset: [0, 0.24, 0.78, 1] }, 3670);
            } else {
                accent = parts.wrap.animate(
                    { translate: ['0 0', '0 -4px', '0 -1px', '0 -2px', '0 0'] },
                    { duration: 1020, easing: 'ease-in-out' },
                );
            }
            bubble = !bubble;
            accentTimer = setTimeout(animate, sleep ? 4000 : 5400);
        }
        accentTimer = setTimeout(animate, sleep ? 640 : 2484);
    }
    function render(kind, point, size, state = {}) {
        const { time = 0, mirror = false } = state;
        life = time;
        if (kind !== active) {
            pause();
            active = kind;
            svg.classList.toggle('asleep', kind === 'idle');
            svg.classList.toggle('watching', kind === 'awake');
            show('writer', kind === 'send');
            show('puncher', kind === 'punch');
            show('page', kind === 'write' || kind === 'seal');
            show('pen', false);
            show('ball', false);
            particles = [];
            counter = -1;
        }
        const resting = kind === 'awake' || kind === 'idle';
        if (resting && !accentTimer) scheduleAccent(kind);
        let s;
        switch (kind) {
            case 'awake':
            case 'life':
                s = companion(time, state);
                break;
            case 'idle':
                s = idle();
                break;
            case 'poke':
                s = poke(time);
                break;
            case 'jump':
                s = jump(state.u, state.dir);
                break;
            case 'send':
                s = typing(time);
                break;
            case 'punch':
                s = punching(time, state);
                break;
            case 'write':
            case 'seal':
                s = writing(time, state);
                break;
            case 'dice':
                s = pounce(state.track, time, state.die, state.motion, size);
                break;
            case 'oops':
                s = base(time);
                s.eye = 'wide';
                s.mouth = 'gasp';
                s.h = 132;
                s.shape = 'round';
                sign(s, 'bang', 82, -123, pulse(time, 0, 0.36));
                break;
        }
        if (rushed && !s.hide) sign(s, 'sweat', s.x + 82, s.y - s.h + 16, 0.96, -16 + sin(time * 32) * 7);
        show('cat', !s.hide);
        if (!s.hide) {
            animateCat(s);
            if (s.curl !== undefined) tr('curl', s.w * 0.398, -31, s.tail, s.curl);
        }
        if (s.toy && toy.onpointerdown) {
            const unit = size / 220;
            const radius = unit * 34;
            toy.hidden = false;
            toy.style.width = toy.style.height = 2 * radius + 'px';
            const tx = point.x + s.toy.x * unit - radius;
            const ty = point.y + s.toy.y * unit - radius;
            toy.style.transform = 'translate3d(' + tx + 'px,' + ty + 'px,0)';
        } else if (!toy.hidden) toy.hidden = true;
        const x = point.x - size / 2,
            y = point.y - (size * 316) / 220;
        svg.style.width = size + 'px';
        svg.style.height = (size * 338) / 220 + 'px';
        // 静止后才把位置固定，给整体呼吸留下 transform。拖动和动作使用合成平移。
        const fixed = resting && !root.host.hasAttribute('data-placing');
        svg.style.left = fixed ? x + 'px' : '';
        svg.style.top = fixed ? y + 'px' : '';
        svg.style.transform = fixed
            ? ''
            : 'translate3d(' + x + 'px,' + y + 'px,0) scaleX(' + (mirror ? -1 : 1) + ')';
    }
    function flight(from, to, u, size, top) {
        const dir = Math.sign(to.x - from.x) || 1;
        const hop = e(u, 0.25, 0.74);
        const roll = dir * Math.min(size * 0.22, abs(to.x - from.x) * 0.3) * e(u, 0.14, 0.28);
        const rise = Math.min(size * 0.76, Math.max(0, Math.min(from.y, to.y) - top - size * 0.61));
        const pt = {
            x: mix(from.x + roll, to.x, hop),
            y: mix(from.y, to.y, hop) - rise * pulse(u, 0.25, 0.74),
        };
        render('jump', pt, size, { dir, u });
        // 毛线球离地后，接触影留在下方的桌面。
        if (u > 0.154 && u < 0.76) {
            const air = pulse(u, 0.25, 0.74);
            tr('floor', 4, 1 + (rise * air * 220) / size, 0, 0.62 - 0.18 * air, 0.8);
            set('floor', 'opacity', round(0.82 - 0.54 * air));
        }
        return pt;
    }
    function roll(track, motion, elapsed, size, top, dark) {
        const t = elapsed - 620;
        const die = motion.at(t, track);
        const appear = e(elapsed, 0, 170);
        const opacity = appear * (1 - e(t - motion.duration, 225, 410));
        canvas.hidden = opacity <= 0;
        if (opacity > 0) drawDie(die, track, appear + 0.09 * arch(appear), opacity, dark);
        const cross = motion.double
            ? clamp((t - motion.hit - 40) / Math.max(1, motion.second - motion.hit - 50))
            : 0;
        if (cross > 0 && cross < 1) return flight(track.cat, track.other, cross, size, top);
        const cat = cross === 1 ? track.other : track.cat;
        render('dice', cat, size, {
            track: { ...track, cat },
            die,
            motion,
            time: t / 1000,
            mirror: track.direction < 0 !== (cross === 1),
        });
        return cat;
    }
    return {
        render,
        pause,
        flight,
        roll,
        hurry(value) {
            rushed = value;
        },
        hideDie() {
            canvas.hidden = true;
        },
        body: parts.cat,
        yarn: toy,
    };
}
