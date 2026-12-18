import { accents, chooseAccent } from './rest.js';
import { director } from './paths.js';
import { clamp, ease, arc } from '../../motion.js';
import { createDie } from '../dango/die.js';
import { act, swat, travel, quietTimes, restPlan } from './actions.js';
import { installBook, stage } from './stage.js';

// 同一份绘制入口供插件和逐帧样片使用。原点是脚底，所有道具按猫宽同比缩放。
export function createLonghair(root, breed, sampleBook) {
    root.innerHTML = stage;
    const ref = sampleBook || installBook(root);
    const svg = root.querySelector('.studio');
    svg.classList.add(breed === 'ragdoll' ? 'rag' : 'silver');
    const canvas = root.querySelector('.cube'),
        yarn = root.querySelector('.toy');
    const die = createDie(canvas, true);
    const parts = Object.fromEntries(Array.from(svg.querySelectorAll('[data-id]'), (n) => [n.dataset.id, n]));
    const rim = svg.querySelector('.rim');
    const show = (node, on) => {
        const value = on ? '' : 'none';
        if (node.style.display !== value) node.style.display = value;
    };
    function attr(node, key, value) {
        if (node.getAttribute(key) !== String(value)) node.setAttribute(key, value);
    }
    const tr = (node, x, y, k = 1, r = 0, h = k) =>
        attr(
            node,
            'transform',
            'translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + k + ' ' + h + ')',
        );
    let rushed = false,
        pen = 0,
        timer,
        rest = '',
        still, lastAccent, yawnAt = 0;
    function redraw(pose, stroke) {
        const href = ref(pose, stroke);
        attr(rim, 'href', href);
        attr(parts.figure, 'href', href);
    }
    const guide = director();
    let tween;
    function pause() {
        cancelAnimationFrame(tween);
        tween = null;
        clearTimeout(timer);
        timer = null;
        rest = '';
        still = null;
        svg.classList.remove('resting');
        yarn.hidden = true;
    }
    const delay = (min, max) => 1000 * (min + Math.random() * (max - min));
    function ready() {
        if (svg.isConnected && !root.host.hidden && !document.hidden) return true;
        pause();
        return false;
    }
    // 只在换图的短暂过渡中跑动画帧。重新定位时沿用当前画稿，不从头播。
    function showRest(pose) {
        still.pose = pose;
        paint({ ...still.base, pose, resting: true }, still.point, still.size, pen);
    }
    function sleepTip() {
        if (!ready()) return;
        showRest('napTip');
        timer = setTimeout(() => {
            showRest('nap');
            timer = setTimeout(sleepTip, delay(...still.span));
        }, 450);
    }
    function planAccent() {
        const { mode } = still;
        if (mode === 'quiet') {
            // 安静档仍按原来的两个时钟慢眨眼和转耳。
            const next = Math.min(...still.due);
            timer = setTimeout(() => {
                const ear = next === still.due[1];
                still.due[+ear] = performance.now() + (ear ? delay(40, 90) : delay(12, 25));
                accent(ear ? 'ear' : 'blink');
            }, Math.max(0, next - performance.now()));
            return;
        }
        const pause = delay(3, 8) * (mode === 'rare' ? 2 : 1);
        timer = setTimeout(() => accent(), Math.max(400, still.start + pause - performance.now()));
    }
    function accent(request) {
        if (!ready()) return;
        const base = still.base.pose;
        still.start = performance.now();
        const name = request || chooseAccent(base, lastAccent, still.start >= yawnAt);
        lastAccent = name;
        if (name === 'yawn') yawnAt = still.start + delay(70, 130);
        const steps = accents[base][name];
        let i = 0;
        function advance() {
            if (!ready()) return;
            if (i === steps.length) {
                showRest(base);
                planAccent();
                return;
            }
            const [pose, hold] = steps[i++];
            showRest(pose);
            timer = setTimeout(advance, hold);
        }
        advance();
    }
    function notice() {
        if (!still?.awake || still.mode === 'quiet' || lastAccent === 'notice' ||
            still.pose !== still.base.pose || performance.now() < still.noticeAt) return;
        clearTimeout(timer);
        still.noticeAt = performance.now() + 4000;
        timer = setTimeout(() => accent('notice'), 1150);
    }
    function press({ progress, pressure, k }) {
        tr(parts.press, 0, 0, k);
        tr(parts.beam, 0, 10 * pressure);
        const count = Math.floor(progress + 0.35);
        const holes = count ? 1 + ((count - 1) % 12) : 0;
        tr(parts.card, 0, 14 - 4 * Math.floor(holes / 4) - pressure * 4);
        Array.from(parts.holes.children).forEach((hole, i) => show(hole, i < holes));
        const u = progress % 1;
        Array.from(parts.bits.children).forEach((bit, i) => {
            const v = clamp((u - 0.46 - i * 0.017) / 0.42);
            show(bit, v > 0 && v < 1);
            if (v > 0 && v < 1) {
                const dir = i % 2 ? 1 : -1;
                tr(bit, 38 + dir * (51 + 76 * v + i * 3), -47 - arc(v) * (46 + 9 * i) + 36 * v, 1 - v * 0.48);
            }
        });
    }
    function paint(target, point, size, stroke) {
        // 每次只保留当前目标。主流程停下来后仍走完剩下的支撑帧，站稳即停。
        if (sampleBook) return draw(target, point, size, stroke);
        cancelAnimationFrame(tween);
        function move() {
            tween = null;
            if (document.hidden || !svg.isConnected || root.host.hidden) return;
            const { frame, moving } = guide(target, performance.now());
            draw(frame, point, size, stroke);
            if (moving) tween = requestAnimationFrame(move);
        }
        move();
    }
    function draw(s, point, size, stroke) {
        const unit = size / 240;
        svg.style.width = svg.style.height = size + 'px';
        svg.style.transform =
            'translate3d(' + (point.x - size / 2) + 'px,' + (point.y - 200 * unit) + 'px,0)';
        if (s.gaze !== undefined)
            parts.skin.style.setProperty('--gaze', (s.gaze * 3.6).toFixed(2) + 'px');
        const quiet = s.purr !== undefined;
        redraw(s.pose, quiet ? 0 : (stroke ?? Math.floor(performance.now() / 141) % 3));
        attr(
            parts.skin,
            'transform',
            'translate(' +
                s.x +
                ' ' +
                s.y +
                ') rotate(' +
                s.rot +
                ') scale(' +
                (s.mirror ? -s.w : s.w) +
                ' ' +
                s.h +
                ') translate(-120 -200)',
        );
        for (const [key, state] of [
            ['writer', s.writer],
            ['press', s.machine],
            ['print', s.print],
            ['ball', s.ball],
            ['dot', s.dot],
        ])
            show(parts[key], !!state);
        if (s.writer) {
            const { slide, bell, k } = s.writer;
            tr(parts.writer, 0, 0, k);
            tr(parts.carriage, 33 * slide, 0);
            tr(parts.paper, 0, -12 * slide);
            show(parts.ding, bell);
        }
        if (s.machine) press(s.machine);
        if (s.print) {
            tr(parts.print, s.print.x, -12, 0.47, -19);
            attr(parts.print, 'opacity', s.print.opacity);
        }
        if (s.dot) tr(parts.dot, s.dot.x, s.dot.y, s.dot.k);
        if (s.ball) {
            const { x, y, k, angle } = s.ball;
            tr(parts.ball, x, y, k, angle);
            if (yarn.onpointerdown && s.toy) {
                const radius = unit * 33;
                yarn.hidden = false;
                yarn.style.width = yarn.style.height = 2 * radius + 'px';
                yarn.style.transform =
                    'translate3d(' +
                    (point.x + x * unit - radius) +
                    'px,' +
                    (point.y + y * unit - radius) +
                    'px,0)';
            } else yarn.hidden = true;
        } else yarn.hidden = true;
    }
    function render(kind, point, size, state = {}) {
        const s = act(kind, state);
        const awake = kind === 'awake';
        if (!sampleBook) {
            const key = awake || kind === 'idle' ? kind + s.pose + state.idleMode : '';
            if (rest !== key) {
                pause();
                rest = key;
                if (key) {
                    svg.classList.add('resting');
                    const mode = state.idleMode;
                    const start = performance.now();
                    still = { awake, mode, start, base: s, pose: s.pose, noticeAt: 0 };
                    if (awake) {
                        if (mode === 'quiet') still.due = [start + delay(12, 25), start + delay(40, 90)];
                        planAccent();
                    } else if (mode !== 'quiet') {
                        still.span = mode === 'rare' ? [90, 180] : [35, 75];
                        timer = setTimeout(sleepTip, delay(...still.span));
                    }
                }
            }
            if (still) {
                still.point = point;
                still.size = size;
                return showRest(still.pose);
            }
        }
        if (rushed && s.purr === undefined) s.rot += 2 * Math.sin(performance.now() * 0.036);
        if (state.move === 'chase') s.toy = true;
        paint(s, point, size, state.penVariant);
        // 给下一段行程留下实际落脚点。
        if (kind === 'send' || kind === 'seal') return { x: point.x + (s.x * size) / 240, y: point.y };
    }
    function flight(from, to, u, size, top, canRun = true) {
        if (rest) pause();
        const close = canRun && Math.abs(from.y - to.y) < size * 0.25 && Math.abs(from.x - to.x) < size * 2.5;
        const { s, point } = travel(from, to, u, size, top, close);
        paint(s, point, size);
        return point;
    }
    function roll(track, motion, elapsed, size, top, dark, stroke, sample) {
        const ms = elapsed - 620;
        const p = motion.at(ms, track);
        const appear = ease(elapsed / 150);
        const opacity = appear * (1 - ease((ms - motion.duration - 225) / 185));
        canvas.hidden = !opacity;
        if (opacity) die(p, track, appear, opacity, dark);
        const cross = motion.double
            ? clamp((ms - motion.hit - 40) / Math.max(1, motion.second - motion.hit - 50))
            : 0;
        if (cross > 0 && cross < 1) return flight(track.cat, track.other, cross, size, top, false);
        const cat = cross === 1 ? track.other : track.cat;
        const dir = cross === 1 ? track.direction : -track.direction;
        const dy = ((track.launch - track.edge * 0.5 - cat.y) * 240) / size + 11;
        const drawn = swat(ms / 1000, dir, p, motion, dy);
        if (sample) {
            drawn.pose = sample.pose;
            drawn.mirror = sample.mirror;
            drawn.x += sample.x;
            drawn.y += sample.y;
        }
        paint(drawn, cat, size, stroke);
        return cat;
    }
    return {
        render,
        notice,
        flight,
        roll,
        yarn,
        pause,
        tracksCursor: true,
        durations: quietTimes,
        restPlan,
        hurry(value) {
            rushed = value;
        },
        hideDie() {
            canvas.hidden = true;
        },
    };
}
