import { later, onFrame } from '../../../probe/timing.js';
import { createInk } from './ink.js';
import { games } from './play.js';
import { createIdle, variant } from './idle.js';
import { scenes } from './scenes.js';
import { pages } from './pages.js';
import { redrawn } from './redrawn.js';
import { footing } from './footing.js';
import { director, trials } from './paths.js';
import { clamp, ease, arc } from '../../motion.js';
import { createDie } from '../dango/die.js';
import { act, gait, dash, leap, swat, dieBase, travel, quietTimes, restPlan, sleepStart, printStart, pounceSpan, batAt, light } from './actions.js';
import { installBook, stage } from './stage.js';
import { installStudy } from './study.js';

// 布偶的正式入口与点播共用同一张路线表。其他花色仍走旧表。
installStudy();

// 同一份绘制入口供插件和逐帧样片使用。原点是脚底，所有道具按猫宽同比缩放。
export function createLonghair(root, breed, sampleBook) {
    root.innerHTML = stage;
    const ref = sampleBook || installBook(root, breed === 'ragdoll');
    const svg = root.querySelector('.studio');
    // 两种花色共用同一副骨架。换色时保留原画、呼吸时钟和脚下的道具。
    let paper, lastPrint, probe;
    function recolor(next) {
        if (next !== 'ragdoll' && next !== 'chinchilla') return false;
        svg.classList.toggle('rag', next === 'ragdoll');
        svg.classList.toggle('silver', next === 'chinchilla');
        breed = next;
        if (lastPrint) redraw(...lastPrint);
        return true;
    }
    recolor(breed);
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
    let pen = 0,
        timer,
        rest = '',
        still, previousFocus, yawnAt = 0, noticeAt = 0;
    if (!sampleBook) parts.layer.id = 'live-ink';
    const page = pages(ref, root, !sampleBook && parts.layer);
    function printPage(ink, pose, stroke, rag, receive) {
        if (ink?.page) {
            const key = ink.page;
            return rag && redrawn[key] ? page(key, key, 1, receive, true) : ref(key, stroke);
        }
        const mid = ink && page(ink.from, ink.to, ink.t, receive, rag);
        return mid || (rag && redrawn[pose] ? page(pose, pose, 1, receive, true) : null);
    }
    function redraw(s, stroke, point, size) {
        if (!sampleBook) lastPrint = [s, stroke, point, size];
        const { pose } = s;
        // 只跳过取补间画稿这一步，保留转身路径、原画停留时间和脚底位移。
        const ink = breed === 'ragdoll' && probe?.flags.snap ? null : s.ink;
        const href = ref(pose, stroke);
        const dark = sampleBook ? document.body.classList.contains('dark') : root.host.hasAttribute('data-dark');
        const x = ((s.gaze || 0) * 3.6).toFixed(2), y = ((s.gazeY || 0) * 2.6).toFixed(2);
        if (!sampleBook && breed === 'ragdoll' && paper === undefined) paper = createInk(svg, () => {
            if (svg.isConnected && !root.host.hidden && lastPrint) redraw(...lastPrint);
        });
        // 道具既在身后又在身前时仍由原来的 SVG 一次排好层序。
        const fast = paper && breed === 'ragdoll' &&
            !((s.writer || s.machine || s.print) && (s.ball || s.moth || s.dot));
        let row, peek;
        const rag = breed === 'ragdoll';
        // 过渡和落掌原画都用原有的位图缓存。切到金吉拉时不沿用布偶改过的行。
        const mid = printPage(ink, pose, stroke, rag, fast && ((data, up) => {row = data; peek = up;}));
        const direct = !sampleBook && mid?.startsWith('#ink-');
        const id = mid || href;
        if (breed === 'ragdoll') probe?.draw?.(id.startsWith('#ink-p-') ? '#'+id.slice(7) : id, feet.point(), size);
        if (!sampleBook && mid && !direct) ref(mid.slice(1), 0);
        const bitmap = fast && paper.draw(id, row, row ? null : root.getElementById(id.slice(1)),
            size, dark, +x, (row ? peek : id.startsWith('#peek')) ? 1 : +y, point, s);
        if (paper) paper.body.style.visibility = bitmap ? '' : 'hidden';
        // 2D 上下文丢失时同帧回到 SVG。看向同一处时不反复写入继承属性。
        if (!bitmap && row) printPage(ink, pose, stroke, rag);
        const style = parts.skin.style;
        if (style.getPropertyValue('--gaze') !== x+'px') style.setProperty('--gaze', x+'px');
        if (style.getPropertyValue('--gaze-y') !== y+'px') style.setProperty('--gaze-y', y+'px');
        if (dark && !bitmap) attr(rim, 'href', direct ? '#live-ink' : id);
        else if (rim.hasAttribute('href')) rim.removeAttribute('href');
        attr(parts.figure, 'href', href);
        show(parts.figure, !bitmap && !mid);
        show(parts.layer, !bitmap && direct);
        show(parts.between, !bitmap);
        if (direct) attr(parts.layer, 'data-page', mid);
        else parts.layer.removeAttribute('data-page');
        if (mid && !direct) attr(parts.between, 'href', mid);
        else parts.between.removeAttribute('href');
    }
    let guide = director();
    const feet = footing();
    let tween, poseOnScreen, followButton, framePending, plaything, facing = false;
    function pause() {
        cancelAnimationFrame(tween);
        tween = null;
        clearTimeout(timer);
        timer = null;
        if (document.hidden || root.host?.hidden) {
            // 整只猫已经离场，道具和手势都作废。重新显示时别在窝里补拍一次空拉杆。
            // 可见时换工作或换花色仍沿用原来的过渡进度。
            guide = director();
            feet.reset();
            plaything = null;
        }
        rest = '';
        still = null;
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
        paint({ ...still.base, pose, timing: still.release, ...still.attention, resting: true, tempo: still.tempo }, still.point, still.size, pen);
    }
    // 看手时不改变承重和原来的落点。离开时回到刚才的方向，别转回正脸。
    function attend(hand) {
        if (!still?.awake) return;
        const idle=still.idle;
        if (!hand) {
            if (!still.attention) return;
            still.attention=null;
            still.release={ms:126, planted:true, twos:true, eyes:46};
            idle.reset();
            return finishAccent();
        }
        clearTimeout(timer);
        const {mood,phase,y}=hand;
        const x=hand.x*(still.base.mirror?-1:1);
        const support=still.base.pose;
        const behind=x<-.25;
        const head={
            sit:behind?'sitBack':y>.22?'sitLow':'sitFar',
            loaf:behind?'loafTurn':y>.22?'loafLow':'loafFar',
            chin:behind?'chinTurn':'chinLook',
            sideRest:behind?'sideTurn':'sideLook',
        }[support];
        const ear=variant(idle.pose,'Ear');
        still.attention={
            pose:phase===1?still.pose:phase===2?ear:head,
            gaze:clamp(x*1.6,-1,1)*mood.reach, gazeY:clamp(y*2,-1,1)*mood.reach,
            timing:{ms:(phase===3?52:65)*mood.pace, planted:true, eyes:22*mood.pace},
        };
        showRest(still.pose);
    }
    function sleepTip() {
        if (!ready()) return;
        showRest('napTip');
        timer = later(() => {
            showRest('nap');
            timer = later(sleepTip, delay(...still.span));
        }, delay(0.38, 0.64));
    }
    function planAccent(first=false) {
        const wait=still.idle.delay(performance.now(),first);
        timer=later(()=>accent(),wait);
    }
    function finishAccent() {
        still.busy=false;
        still.attention=null;
        previousFocus=still.idle.target;
        showRest(still.idle.settle());
        planAccent();
    }
    function accent(request) {
        if (!ready() || !still?.awake) return;
        const now=performance.now();
        const plan=still.idle.plan(now,request,now>=yawnAt);
        if (plan.name==='yawn') yawnAt=now+delay(70,130);
        still.busy=true;
        still.tempo=plan.tempo;
        let i=0;
        function advance() {
            if (!ready()) return;
            // 只移动画稿内的部位。每张原画已含相应的支撑和重心变化。
            still.release={ms:Math.round(112*plan.tempo),planted:true,eyes:46};
            if (i===plan.steps.length) return finishAccent();
            const [pose,hold]=plan.steps[i++];
            if (request==='notice' && i===2) {
                still.attention={gaze:still.news,gazeY:-.72};
                still.release.ms=68;
            }
            showRest(pose);
            timer=later(advance,hold);
        }
        advance();
    }
    function notice(x) {
        const now=performance.now();
        if (!still?.awake || still.attention || still.busy || still.mode==='quiet' || now<noticeAt) return;
        clearTimeout(timer);
        noticeAt=now+delay(10,17);
        // 消息只给一个横向坐标，不跟每一段流式更新。先听，再决定抬不抬头。
        still.news=clamp((x-still.point.x)/still.size,-1,1)*(still.base.mirror?-1:1) || 0;
        timer=later(()=>accent('notice'),delay(.38,1.22));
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
    // 被叫走时，飞蛾飞出，玩具球在原地收小。不跟着被拎走的猫，也不再接收点击。
    // 赶路时猫缩成的球由脚底轨迹单独管理。
    function putAwayToy(s, point, size, now) {
        const kind = s.toy ? 'ball' : s.moth ? 'moth' : null;
        if (kind || s.ball) {
            plaything = kind && s[kind].k ? { kind, item: s[kind], point, size } : null;
            return false;
        }
        if (!plaything) return false;
        const old = plaything;
        old.start ??= now;
        const u = ease((now - old.start) / 180);
        if (u === 1) {
            plaything = null;
            return false;
        }
        const { item } = old;
        const dy = old.kind === 'ball' ? 41 * item.k * u : -22 * u;
        s[old.kind] = {
            ...item,
            k: item.k * (1 - u) * old.size / size,
            x: ((old.point.x - point.x) * 240 + item.x * old.size) / size,
            y: ((old.point.y - point.y) * 240 + (item.y + dy) * old.size) / size,
        };
        return true;
    }
    function paint(target, point, size, stroke) {
        // 每次只保留当前目标。主流程停下来后仍走完剩下的支撑帧，站稳即停。
        if (sampleBook) return draw(target, point, size, stroke);
        cancelAnimationFrame(tween);
        function move(tick) {
            tween = null;
            if (document.hidden || !svg.isConnected || root.host.hidden) return;
            // 主流程已经约好这一帧，就让它用最新的目标先画。否则旧位置先消耗掉
            // 本帧的时间，真正在走的脚只能用剩下的 0 ms，越走越落后。
            if (tick !== undefined && framePending?.(tick)) {
                tween = onFrame(move);
                return;
            }
            const now = performance.now();
            const { frame, moving } = guide(target, now, breed==='ragdoll');
            const { drawn, moving: catching } = feet.follow(frame, point, size, now);
            const closing = putAwayToy(drawn, point, size, now);
            facing = !!drawn.mirror;
            poseOnScreen = drawn.pose;
            draw(drawn, point, size, stroke);
            // 主流程结束以后仍可能剩几帧收脚，跟着实际脚底挪动触摸区。
            if (tick !== undefined) followButton?.(feet.point(), size);
            if (moving || catching || closing) tween = onFrame(move);
            return moving || catching || closing;
        }
        return move();
    }
    function draw(s, point, size, stroke) {
        const unit = size / 240;
        svg.style.width = svg.style.height = size + 'px';
        svg.style.transform =
            'translate3d(' + (point.x - size / 2) + 'px,' + (point.y - 200 * unit) + 'px,0)';
        const quiet = s.purr !== undefined || /^(belly|halfRoll|roll|side|nap|purr|delight)/.test(s.pose);
        redraw(s, quiet || !sampleBook ? 0 : (stroke ?? 0), point, size);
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
            ['moth', s.moth],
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
            tr(parts.print, s.print.x, 0, 0.47, -19);
            attr(parts.print, 'opacity', s.print.opacity);
        }
        if (s.moth) {
            const { x, y, angle, k, wing, kind = 'wings' } = s.moth;
            for (const id of ['wings','butterfly','leaf','sunspot','cricket']) show(parts[id],id === kind);
            tr(parts.moth, x, y, k, angle);
            if (wing) tr(kind==='wings' ? parts.wings : parts.flutter, 0, 0, wing, 0, 1);
        }
        if (s.dot) tr(parts.dot, s.dot.x, s.dot.y, s.dot.k);
        if (s.ball) {
            const { x, y, k, angle } = s.ball;
            tr(parts.ball, x, y, k, angle);
            if (yarn.onpointerdown && s.toy && !s.caught && k > 0.04) {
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
        const study = breed==='ragdoll' && trials.samples?.[state.move];
        const s = study ? study.at(state) : act(kind, state);
        if (breed==='ragdoll' && trials.plan && kind==='send' && ['turn','front'].includes(s.pose)) s.pose='stand0';
        const awake = kind === 'awake';
        if (!sampleBook) {
            const key = awake || kind === 'idle' ? kind + s.pose + state.idleMode : '';
            if (rest !== key) {
                pause();
                rest = key;
                if (key) {
                    const mode = state.idleMode;
                    still = { awake, mode, base:s, pose:s.pose };
                    if (awake) {
                        still.idle=createIdle(s.pose,mode,state.readMood,previousFocus);
                        still.pose=still.idle.settle();
                        previousFocus=still.idle.target;
                        planAccent(true);
                    } else if (mode !== 'quiet') {
                        still.span = mode === 'rare' ? [90, 180] : [35, 75];
                        timer = later(sleepTip, delay(...still.span));
                    }
                }
            }
            if (still) {
                still.point = point;
                still.size = size;
                return showRest(still.pose);
            }
        }
        if (state.move === 'chase') {
            s.toy = true;
            s.caught = state.caught;
        }
        paint(s, point, size, state.penVariant);
        if (s.inFlight !== undefined) return { inFlight: s.inFlight };
        // 给下一段行程留下实际落脚点。
        if (kind === 'send' || kind === 'seal') return { x: point.x + (s.x * size) / 240, y: point.y };
    }
    // 动作时钟从站稳之后再走。被打断时仍以已画出的姿态为起点，
    // 收回伸出去的爪、撑起前身、转向，然后才使用目的地的坐标。
    function prepare(point, size, mirror, pose = 'stand0', dot) {
        if (rest) pause();
        return paint(act('pose', { mirror, pose, dot, urgent: pose === 'rise' }), point, size, 0);
    }
    function flight(from, to, u, size, top, canRun = true, sample) {
        if (rest) pause();
        const close = canRun && Math.abs(from.y - to.y) < size * 0.25 && Math.abs(from.x - to.x) < size * 2.5;
        const { s, point } = travel(from, to, u, size, top, close, feet.arrived(to, size));
        // 缩成球前还朝着原来那一边。保持朝向，落地后按下一处工作转身。
        if (!close || Math.abs(to.x - from.x) < size * 0.15) s.mirror = facing;
        // 小样已经排好了中间帧。二次碰壁横穿跑道时也沿用这条姿势路线。
        if (sample) applySample(s, sample);
        paint(s, point, size);
        return point;
    }
    function applySample(drawn, sample) {
        drawn.ink = sample.ink;
        drawn.pose = sample.pose;
        drawn.mirror = sample.mirror;
        drawn.x += sample.x;
        drawn.y += sample.y;
    }
    function roll(track, motion, elapsed, size, top, dark, stroke, sample) {
        const ms = elapsed - 620;
        const { close } = motion;
        const p = motion.at(ms, track);
        const appear = ease(elapsed / 150);
        const opacity = appear * (1 - ease((ms - motion.duration - 225) / 185)) * (1 - ease(close?.fade || 0));
        canvas.hidden = !opacity;
        if (opacity) die(p, track, appear, opacity, dark);
        // 正在横穿时先落稳。收尾时骰子还能滚，但不会因此再起跳一次。
        const cross = close ? Number(close.other) : motion.double
            ? clamp((ms - motion.hit - 40) / Math.max(1, motion.second - motion.hit - 50))
            : 0;
        if (cross > 0 && cross < 1) return flight(track.cat, track.other, cross, size, top, false, sample);
        const side = cross === 1 ? 'other' : 'cat';
        const cat = track[side];
        const dir = cross === 1 ? track.direction : -track.direction;
        const drawn = swat(ms / 1000, dir, p, motion);
        drawn.y = (dieBase(track, side, elapsed, size, close).y - cat.y) * 240 / size;
        if (close && !close.hit) {
            drawn.pose = 'watch';
            drawn.x *= 1 - ease(close.fade);
        }
        if (sample) applySample(drawn, sample);
        paint(drawn, cat, size, stroke);
        return cat;
    }
    return {
        render,
        recolor,
        gait,
        batAt,
        dieBase,
        dash,
        leap,
        printFrom: (point, size) => ({ x: point.x + printStart * size / 240, y: point.y }),
        watchFrom(point, size, aim) {
            // 守候时猫会和光点保持一段距离，落脚点要包含原画偏移。
            const frame = act('write', { time: 0, beat: 0, aim });
            return { x: point.x + frame.x * size / 240, y: point.y };
        },
        game: name => Object.hasOwn(games, name),
        sample: name => breed==='ragdoll' && trials.samples?.[name],
        entry: name => scenes[name]?.[0][0],
        sleepStart: () => sleepStart(trials.sleepAnchor?.(poseOnScreen) ?? poseOnScreen),
        prepare,
        bindFrame(onStep, pending, diagnostics) {
            followButton = onStep;
            framePending = pending;
            probe = diagnostics;
        },
        rebase: feet.rebase,
        arrived: feet.arrived,
        point: feet.point,
        pose: () => poseOnScreen,
        perch: () => still?.awake && still.base.pose,
        landing: () => still?.idle?.pose,
        facing: () => facing,
        notice,
        attend,
        flight,
        roll,
        yarn,
        pause,
        tracksCursor: true,
        pounceSpan,
        light,
        durations: quietTimes,
        restPlan,
        hideDie() {
            canvas.hidden = true;
        },
    };
}
