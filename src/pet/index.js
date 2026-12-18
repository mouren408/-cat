import { bindGestures } from './gestures.js';
import { bindEvents } from './generation.js';
import { skins } from './skins/index.js';
import { clamp, ease, toss } from './motion.js';
import { createLayout } from './layout.js';
import { createRhythm } from './rhythm.js';
import { controls } from './settings.js';

export function isDark(chat) {
    const css = getComputedStyle(chat);
    for (const color of [
        css.backgroundColor,
        css.getPropertyValue('--SmartThemeChatTintColor'),
        css.getPropertyValue('--SmartThemeBlurTintColor'),
    ]) {
        if (!color.trim().startsWith('rgb')) continue;
        const [r, g, b, a = 1] = color.match(/[\d.]+/g).map(Number);
        if (a > 0.18) return 0.2126 * r + 0.7152 * g + 0.0722 * b < 145;
    }
    const [r, g, b] = css.color.match(/[\d.]+/g).map(Number);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 150;
}

export async function mountPet(ctx, stats) {
    const openStats = stats.open;
    const settings = (ctx.extensionSettings.littleStudy.pet ??= {});
    settings.visible ??= true;
    settings.scale = clamp(Number(settings.scale) || 100, 65, 150);
    // 旧版只有团子一个选项，曾自动写入设置。新版手动选择的团子仍然保留。
    if (!Object.hasOwn(skins, settings.skin) || (settings.skin === 'dango' && !settings.skinChosen))
        settings.skin = 'ragdoll';
    const host = document.createElement('div');
    host.id = 'little-study-pet';
    const root = host.attachShadow({ mode: 'open' });
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', '摸摸猫猫');
    button.style.cssText =
        'position:absolute;left:0;top:0;border:0;margin:0;padding:0;background:transparent;cursor:pointer;pointer-events:auto;touch-action:none;-webkit-touch-callout:none;user-select:none;border-radius:48%';
    function selectSkin() {
        const actor = skins[settings.skin].create(root);
        if (actor.yarn) {
            actor.yarn.onpointerdown = (ev) => {
                if (!ev.isPrimary || ev.button !== 0 || action?.move !== 'chase') return;
                ev.preventDefault();
                rhythm.touch();
                play('catch');
            };
        }
        root.append(button);
        return actor;
    }
    document.body.append(host);
    let skin = settings.skin;
    let cat = selectSkin();

    let frameId = 0,
        action = null,
        pending = null,
        dark = false,
        temp = false,
        placing = false,
        drag = null;
    let sleeping = false,
        sleepMirror = false,
        anchor = null,
        peekTimer,
        nextPat = 0,
        hiddenAt,
        burst = 0,
        lastRequest = -Infinity;
    const enabled = () => settings.visible && !temp && !document.hidden;
    const layout = createLayout(settings, reposition, host);
    const rhythm = createRhythm(play, settings, rest);
    const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const scene = () => layout.get(action?.task);
    function phase(name) {
        if (host.dataset.phase === (name ?? undefined)) return;
        if (name) host.dataset.phase = name;
        else delete host.dataset.phase;
    }
    function clickable(p, size) {
        button.setAttribute(
            'aria-label',
            placing ? '拖动猫猫选窝' : '摸摸' + skins[skin].name + '，长按打开聊天小记',
        );
        button.hidden = !!action?.job;
        // 探头时碰到输入框的部分完全穿透；上方的背部仍能摸、拖和长按。
        button.style.clipPath = action?.move === 'peek' && cat.tracksCursor ? 'inset(0 0 12% 0)' : '';
        button.style.width = size + 'px';
        button.style.height = size * 0.68 + 'px';
        button.style.transform = 'translate3d(' + (p.x - size * 0.5) + 'px,' + (p.y - size * 0.65) + 'px,0)';
        button.style.cursor = placing ? 'grab' : 'pointer';
    }
    function rest() {
        if (!enabled() || action || drag) return;
        const map = scene();
        const { home } = map;
        const mode = sleeping ? 'idle' : 'awake';
        phase(mode);
        anchor = home;
        // 朝左走到窝里时沿用入睡朝向，免得团好又起身转向。
        cat.render(mode, home, home.size, {
            mirror: sleeping && sleepMirror, pose: rhythm.pose(), idleMode: settings.idleMode,
        });
        if (sleeping && cat.restPlan) {
            rhythm.nap(() => {
                sleeping = false;
                rhythm.schedule(false, 'woke');
                rest();
            });
        }
        clickable(home, home.size);
        if (!sleeping && !placing && openStats) gestures.suggest(home, map);
    }
    function wake() {
        if ((action || drag) && !frameId && enabled()) frameId = requestAnimationFrame(frame);
    }
    function clear() {
        gestures.cancel();
        gestures.hideTip();
        cancelAnimationFrame(frameId);
        frameId = 0;
        clearTimeout(peekTimer);
        rhythm.stop();
        cat.pause?.();
        cat.hideDie();
        cat.hurry(false);
        pending = action = drag = null;
    }
    function reset(touch = true, first = false, reason = '') {
        clear();
        ui.status(placing, temp);
        host.hidden = !enabled();
        anchor = null;
        delete host.dataset.busy;
        if (touch) rhythm.touch();
        sleeping = rhythm.asleep();
        if (host.hidden) {
            phase(null);
            layout.clear();
            return;
        }
        layout.invalidate();
        if (!sleeping && !placing) rhythm.schedule(first, reason);
        rest();
        if (reason === 'worked' && !sleeping) cat.notice?.();
    }
    function change(name) {
        if (name === 'home' && !pending && settings.idleMode !== 'quiet') {
            const map = scene();
            if (cat.tracksCursor && action.point) layout.stay(map.nearby(action.point));
            else layout.stay(map.destination(Math.random() < 0.44 ? 'ledge' : 'walk', action.point || map.home));
        }
        if (action.task.follows && ['write', 'seal'].includes(name)) {
            action.task.output = name;
            layout.invalidate();
        }
        action.phase = name;
        action.time = 0;
        phase(name);
    }
    function wander(mode, trip) {
        const map = scene();
        const from = anchor || map.home;
        const returning = mode === 'doze' && settings.home;
        if (mode === 'doze' && cat.tracksCursor && (!returning || settings.idleMode === 'quiet'))
            return play('sleep');
        if (returning) layout.stay(null);
        else if (mode === 'doze' && settings.idleMode === 'quiet') return play('sleep');
        else layout.stay(map.destination(mode, from));
        const to = scene().home;
        let after = 'look';
        if (trip) after = trip.shift();
        else if (mode === 'doze') after = 'sleep';
        else if (mode === 'away') after = cat.tracksCursor ? 'look' : 'angry';
        else if (cat.tracksCursor && Math.random() < 0.55) after = 'sniff';
        const length = distance(from, to);
        if (length < to.size * 0.25) return play(after || 'sniff', { trip });
        const level = Math.abs(to.y - from.y) < 3 && from.x >= to.left + to.size * 0.56 &&
            from.x <= to.right - to.size * 0.56;
        const walk = level && (mode !== 'away' || cat.tracksCursor);
        const duration = !walk ? 0.82 : trip && mode === 'walk'
            ? clamp(length / to.size * 1.42, 3.1, 6.5) : clamp(length / to.size * 0.98, 0.93, 2.95);
        play(walk ? 'walk' : 'hop', { from, after, duration, trip });
    }
    function play(move, extra = {}) {
        if (!enabled() || action?.job || placing || drag) return;
        if (['walk', 'ledge', 'doze', 'away'].includes(move) && !extra.from) {
            return wander(move, extra.trip);
        }
        if (move === 'sleep') move = 'doze';
        if (action?.from && !extra.from && !extra.trip) layout.stay(anchor);
        gestures.hideTip();
        clearTimeout(peekTimer);
        rhythm.stop();
        const now = performance.now();
        const prev = action;
        if (move === 'peek' && cat.tracksCursor && prev?.move === 'peek') {
            prev.keys = now - prev.key < 285 ? prev.keys + 1 : 1;
            prev.key = now;
            prev.dirty = true;
            return wake();
        }
        if (move === 'peek' || move === 'poke') {
            rhythm.touch();
            sleeping = false;
        }
        if (move === 'peek' && prev?.move === move) {
            prev.fast = now - prev.key < 240;
            prev.key = now;
            prev.side *= -1;
            prev.last = now;
            wake();
            return;
        }
        action = { move, keys: 1, time: 0, key: now, side: 1, point: anchor, hold: cat.restPlan?.(move, extra), ...extra };
        phase(move);
        relocate();
        wake();
    }
    const durations = {
        poke: 1.88, meow: 1.17, angry: 3.12, rubback: 0.64, land: 0.58,
        doze: 3.15, chase: 2.28, catch: 1.04,
    };
    // 歇着时暂停动作时钟，只在睁眼、轻蹭或起身时重画。窗口变化不延长停留。
    function linger(a, home, now) {
        const h = a.hold;
        if (!h || a.time < h.at) return false;
        h.end ??= now + h.duration;
        if (now >= h.end) {
            a.hold = null;
            return false;
        }
        if (now >= (h.next ?? 0)) {
            h.glance = h.next && !h.glance ? h.variations[Math.floor(Math.random() * h.variations.length)] : null;
            h.next = now + (h.glance ? 480 : 5300 + Math.random() * 4200);
        }
        anchor = a.point = home;
        cat.render('pose', home, home.size, { pose: h.glance || h.pose, mirror: a.mirror, penVariant: 0 });
        clickable(home, home.size);
        a.last = undefined;
        rhythm.after(Math.min(h.end, h.next) - now, wake);
        return true;
    }
    // 一次输入会话只进场一次。按键仅更新注视目标和最近输入时间，不重播动作。
    function peekAtInput(a, map, now, dt) {
        const { home, ledge } = map;
        const size = home.size;
        if (a.ledge !== ledge || (a.dirty && now >= a.measureAt)) {
            a.ledge = ledge;
            a.dirty = false;
            a.measureAt = now + 95;
            a.cursor = ledge.cursor();
        }
        if (!a.origin) {
            a.origin = anchor || home;
            a.dir = a.cursor < (ledge.min + ledge.max) / 2 ? -1 : 1;
            a.perch = clamp(a.cursor - a.dir * size * 0.22, ledge.min, ledge.max);
            a.enter = clamp(distance(a.origin, { x: a.perch, y: ledge.y }) / size * 210, 480, 1270);
            a.nextTilt = 1750 + Math.random() * 1400;
            a.nextBlink = 3500 + Math.random() * 2200;
            a.gaze = 0;
        }
        const t = a.time, since = now - a.key;
        const walking = t < a.enter;
        const u = ease(t / a.enter);
        const back = ease((since - 3200) / 540);
        const dx = a.cursor - a.perch - a.dir * size * 0.22;
        // 小范围只转眼睛，光标走远才跟着挪。换行时也不瞬间翻面。
        if (!walking && Math.abs(dx) > size * 0.23)
            a.perch += clamp(dx * (1 - Math.exp(-dt / 430)), -dt * 0.13, dt * 0.13);
        a.perch = clamp(a.perch, ledge.min, ledge.max);
        const goal = clamp(a.dir * dx / (size * 0.27), -1, 1);
        a.gaze += (goal - a.gaze) * (1 - Math.exp(-dt / 265));
        const point = {
            x: a.origin.x + (a.perch - a.origin.x) * u,
            y: a.origin.y + (ledge.y - a.origin.y) * u + size * (0.026 * u - 0.126 * back - 0.14 * Math.sin(u * Math.PI)),
        };
        if (t > a.nextBlink + 440) a.nextBlink = t + 6000 + Math.random() * 6000;
        if (t > a.nextTilt + 1250) a.nextTilt = t + 4200 + Math.random() * 4200;
        if (t > a.enter + 500 && a.keys >= 8 && since < 260 && now >= nextPat && Math.abs(dx) < size * 0.31) {
            a.patEnd = now + 360;
            nextPat = now + 6000 + Math.random() * 3500;
            a.keys = 0;
        }
        anchor = a.point = point;
        cat.render('life', point, size, {
            move: 'peek', time: t / 1000, approach: walking, withdraw: back > 0,
            aim: walking ? a.perch - a.origin.x : a.dir, gaze: a.gaze,
            blink: t >= a.nextBlink, tilt: t >= a.nextTilt, pat: now < a.patEnd,
        });
        clickable(point, size);
        if (since >= 3740) {
            layout.stay(map.nearby({ ...point, ground: true }));
            action = null;
            rhythm.touch();
            rhythm.schedule();
            return rest();
        }
        wake();
    }
    function leisure(a, map, now, dt) {
        if (a.move === 'peek' && cat.tracksCursor) return peekAtInput(a, map, now, dt);
        if (linger(a, map.home, now)) return;
        const { home, aim } = map;
        const t = a.time / 1000;
        const beat = (now - a.key) / 1000;
        const move = a.move;
        const span = a.duration ?? cat.durations?.[move] ?? (cat.tracksCursor && move === 'angry' ? 1.2 : durations[move]) ?? 2.16;
        if (move === 'peek' ? beat >= 1.59 : t >= span) {
            action = null;
            if (a.from) anchor = home;
            if (a.after) return play(a.after, { trip: a.trip, mirror: cat.tracksCursor && !!a.from && home.x < a.from.x });
            if (cat.tracksCursor && move === 'angry' && settings.idleMode !== 'quiet') return wander('away');
            if (move === 'doze') {
                sleeping = true;
                sleepMirror = !!a.mirror;
            }
            if (!sleeping) rhythm.schedule(false, move);
            relocate();
            return;
        }
        let point = home;
        const state = { time: t, move, beat, mirror: a.mirror, fast: a.fast, side: a.side, aim: aim >= home.x ? 1 : -1 };
        if (a.from) {
            const walk = move === 'walk';
            const u = walk ? ease(t / span) : ease((t - 0.15) / 0.33);
            const height = walk ? 0 : Math.min(home.size * 0.54, Math.max(0, Math.min(a.from.y, home.y) - map.top - home.size));
            point = {
                x: a.from.x + (home.x - a.from.x) * u,
                y: a.from.y + (home.y - a.from.y) * u - height * 4 * u * (1 - u),
            };
            state.mirror = home.x < a.from.x;
        } else if (move === 'land') {
            point = { x: home.x, y: home.y - a.drop * (1 - clamp(t / 0.14) ** 2) };
        } else if (move === 'rubback') {
            state.move = 'rub';
            state.returning = true;
            state.time = a.elapsed + t;
            state.belly = a.belly * (1 - ease(t / (cat.tracksCursor ? 1.08 : 0.56)));
            state.stroke = a.stroke * (1 - ease(t / 0.32));
        } else if (move === 'catch') {
            state.move = 'chase';
            state.time = (cat.tracksCursor ? 2 : 1) * (0.58 + 1.68 * t / span);
        }
        anchor = a.point = point;
        cat.render(move === 'poke' ? 'poke' : 'life', point, home.size, state);
        clickable(point, home.size);
        if (move === 'peek' && beat > 0.38 && beat < 1.23) {
            clearTimeout(peekTimer);
            peekTimer = setTimeout(wake, 1250 - 1000 * beat);
            return;
        }
        wake();
    }
    // 最多保留一个待办。上一件只快放当前段，绝不播放已经失效的后续阶段。
    function begin(job) {
        if (!enabled()) return;
        if (placing) place('cancel');
        const now = performance.now();
        burst = now - lastRequest < 1700 ? burst + 1 : 1;
        lastRequest = now;
        if (action?.job) {
            pending = job;
            if (burst >= 3 || action.dizzy) {
                if (!action.dizzy) {
                    action.dizzy = now;
                    cat.hurry(false);
                    cat.hideDie();
                    host.dataset.busy = 'dizzy';
                    phase('dizzy');
                }
            } else {
                action.rushing = now;
                host.dataset.busy = 'hurry';
                cat.hurry(true);
            }
            wake();
        } else start(job);
    }
    function start(job) {
        const from = anchor;
        clear();
        delete host.dataset.busy;
        sleeping = false;
        rhythm.touch();
        button.hidden = true;
        const task = {
            kind: job.kind,
            follows: cat.tracksCursor,
            direction: Math.random() < 0.5 ? 1 : -1,
            slope: (Math.random() < 0.5 ? -1 : 1) * (0.1 + Math.random() * 0.245),
        };
        const { track } = layout.get(task);
        const motion = job.kind === 'dice' ? toss(track) : null;
        action = {
            task,
            job,
            motion,
            from,
            point: from,
            stops: motion ? [620, 620 + motion.hit, 620 + motion.second] : [],
            punched: 0,
            written: 0,
            pen: 0,
            reel: 0,
        };
        change('approach');
        wake();
    }
    function punch(a, point, size, dt) {
        const job = a.job,
            feed = 520;
        if (job.first && a.rush === undefined && a.time >= feed) {
            a.rush = a.time;
            a.fast = clamp(760 / Math.max(1, job.holes - a.punched), 12, 166);
        }
        const rush = a.rush === undefined ? -1 : (a.time - a.rush) / 1000;
        if (a.time > feed && a.punched < job.holes && (rush < 0 || rush >= 0.135)) {
            a.punched = Math.min(job.holes, a.punched + dt / (rush >= 0 ? a.fast : 560));
            // 最后一枚纸屑也要落完，之后停帧等首字。
            a.settle = a.time + 470;
        }
        if (rush > 0.26 && a.punched >= job.holes) a.eject ??= a.time;
        const out = a.eject === undefined ? -1 : (a.time - a.eject) / 1000;
        cat.render('punch', point, size, { time: a.time / 1000, progress: a.punched, rush, out });
        if (out >= 0.72) change('write');
        return rush >= 0 || a.time <= feed || a.punched < job.holes || a.time < a.settle;
    }
    // 只用累计长度变化估计节奏，停流后收住动作，等下一次事件唤醒。
    function followCursor(a, point, size, dt) {
        const { job } = a;
        const added = Math.max(0, job.chars - (a.seen ?? job.chars));
        if (added || a.seen === undefined) {
            const interval = Math.max(16, a.time - (a.arrival || 0));
            a.speed = added ? clamp((added * 40) / interval, 0.16, 1) : 0.55;
            a.arrival = a.time;
            a.seen = job.chars;
        }
        const quiet = a.time - a.arrival;
        const speed = job.done ? 0.82 : a.speed * (1 - ease((quiet - 110) / 230));
        // 先守候，再短促地扑。频繁到字只略微提前下一扑，不加速重复整套姿势。
        a.nextPounce ??= 3000 + 5000 * Math.random();
        if (!job.done && quiet < 350 && a.time >= a.nextPounce) {
            a.pounce = a.time;
            a.nextPounce = a.time + 3000 + 5000 * Math.random() * (1 - speed * 0.24);
        }
        const beat = a.pounce === undefined ? 0 : clamp((a.time - a.pounce) / 910);
        // 只移动整只猫来追赶光标。
        const cursor = point.cursor;
        const last = a.trail;
        let x = point.x;
        if (cursor && last && last.y === point.y && Math.abs(last.x - x) < size * 0.65) {
            const gap = size * 0.65;
            x = clamp(x + (last.x - x) * Math.exp(-dt / 60), point.left + gap, point.right - gap);
        }
        a.trail = { x, y: point.y };
        const aim = cursor && { x: ((cursor.x - x) * 240) / size, y: ((cursor.y - point.y) * 240) / size };
        // 收到结束事件时先让猫着地，短回复也留出一次小扑的时间。
        if (job.done) a.landing ??= Math.max(560, a.time);
        const settle = job.done ? clamp((a.time - a.landing) / 240) : 0;
        cat.render('write', a.trail, size, { time: a.time / 1000, beat, speed, aim, settle });
        if (settle === 1) change('seal');
        else if (!job.done && quiet > 350) return false;
        return true;
    }
    // 只把数值进度交给皮肤。片段停了就停笔，合卷时保留未画完的部分。
    function write(a, point, size, dt) {
        const job = a.job;
        const target = Math.max(a.written, job.tokens);
        const available = Math.min((a.reel + 1) * 1500, target) - a.written;
        const think = job.done ? 0 : ease((a.time - 960) / 150) * (1 - ease((a.time - 1330) / 160));
        const step = job.done
            ? Math.max(target / 590, 0.085) * dt
            : available * (1 - Math.exp(-dt / 88)) * (1 - think);
        const advance = Math.min(available, available < 0.05 ? available : step);
        a.written += advance;
        a.pen += Math.min(dt * 0.044, advance * 1.35);
        if (a.written >= (a.reel + 1) * 1500 && target > a.written) {
            a.turn = (a.turn || 0) + dt;
            if (a.turn >= 145) {
                // 一次性收到几十卷时，合卷的瞬间快进中间的积压，保留最后两卷和盖印。
                // 流式跟得上时仍按每 1500 token 换卷，统计数值不参与动画限速。
                const last = Math.ceil(target / 1500) - 1;
                a.reel = job.done ? Math.max(a.reel + 1, last - 1) : a.reel + 1;
                a.written = a.reel * 1500;
                a.turn = 0;
                a.time = 0;
            }
        }
        const open = ease(a.time / 158) * (1 - ease((a.turn || 0) / 145));
        cat.render('write', point, size, {
            time: a.time / 1000,
            pen: a.pen,
            tokens: a.written - 1500 * a.reel,
            open,
            think,
        });
        if (job.done && a.time > 700 && target - a.written < 0.01) change('seal');
        else if (!job.done && a.time >= 155 && a.written >= target && !think && !a.turn) return false;
        return true;
    }

    function station(map, a) {
        if (!a?.job || a.phase === 'home') return map.home;
        if (a.phase === 'approach' || a.phase === 'send' || a.phase === 'dice') {
            if (a.task.kind === 'send') return map.work;
            const side = a.lane && a.point === a.lane.other ? map.track.other : map.track.cat;
            return { ...map.work, ...side };
        }
        return map.desk;
    }
    function relocate() {
        if (!enabled() || drag) return;
        if (action) wake();
        else rest();
    }
    function frame(now) {
        frameId = 0;
        if (drag) return inHand(now);
        const a = action;
        const map = scene();
        const { home, top, desk } = map;
        const track = map.track;
        if (!a) return rest();
        let dt = clamp(now - (a.last ?? now), 0, 50);
        a.last = now;
        if (!a.job) {
            a.time += dt;
            return leisure(a, map, now, dt);
        }
        const { job } = a;
        const point = station(map, a);
        const size = point.size;
        if (pending) {
            if (pending.failed) {
                pending = null;
                delete host.dataset.busy;
                cat.hurry(false);
                cat.hideDie();
                a.point = anchor;
                change('oops');
            } else if (a.dizzy !== undefined) {
                const time = (now - a.dizzy) / 1000;
                if (time >= 0.54) return start(pending);
                cat.render('life', anchor || home, size, { move: 'dizzy', time });
                return wake();
            } else {
                const budget = pending.first ? 210 : 440;
                if (now - a.rushing >= budget) return start(pending);
                dt *= 4.6;
            }
        }
        // 首字先到时压缩开场，把时间留给打孔和写字。
        if (!pending && job.first && ['approach', 'send', 'dice', 'transfer'].includes(a.phase)) dt *= 1.85;
        a.time += dt;
        if (!pending && job.failed && !['oops', 'home'].includes(a.phase)) {
            a.point ??= home;
            cat.hideDie();
            change('oops');
        }
        const fly = (target, duration, next) => {
            a.from ??= home;
            const along = a.from.x >= target.left && a.from.x <= target.right;
            a.point = cat.flight(a.from, target, clamp(a.time / duration), size, top, along);
            if (a.time >= duration) {
                a.from = null;
                if (next) change(next);
                else if (!pending) reset(true, false, 'worked');
            }
        };
        const previous = a.phase;
        switch (a.phase) {
            case 'approach':
                fly(
                    job.kind === 'send' && cat.tracksCursor ? { ...map.work, x: map.work.x - size * 0.5 } : track.cat,
                    545,
                    job.kind,
                );
                break;
            case 'send':
                a.point = cat.render('send', map.work, size, { time: 4.9 * clamp(a.time / 1690) }) ?? map.work;
                if (a.time >= 1690) change('transfer');
                break;
            case 'dice':
                if (a.time >= a.stops[0]) a.time = a.stops.shift();
                a.lane = track;
                a.point = cat.roll(track, a.motion, a.time, size, top, dark);
                if (a.time >= 620 + a.motion.duration + 410) change('transfer');
                break;
            case 'transfer':
                a.from ??= a.point;
                cat.hideDie();
                fly(desk, 470, 'punch');
                break;
            case 'punch':
            case 'write': {
                a.point = desk;
                const advance = a.phase === 'punch' ? punch : cat.tracksCursor ? followCursor : write;
                if (!advance(a, desk, size, dt) && !pending) {
                    anchor = desk;
                    a.last = null;
                    return;
                }
                break;
            }
            case 'seal':
                a.point = cat.render('seal', desk, size, {
                    seal: a.time / 1000,
                    tokens: a.written - a.reel * 1500,
                    pen: a.pen,
                    open: 1 - ease((a.time - 1090) / 230),
                }) ?? desk;
                if (a.time >= (cat.tracksCursor ? 1920 : 1320)) change('home');
                break;
            case 'oops':
                cat.render('oops', a.point || home, size, { time: a.time / 1000 });
                if (a.time >= 370) change('home');
                break;
            case 'home':
                if (!a.returning) {
                    a.from = a.point;
                    a.returning = true;
                }
                fly(home, 560, null);
                break;
        }
        if (!action) return;
        anchor = a.point;
        if (pending && (previous !== a.phase || (previous === 'home' && a.time >= 560))) return start(pending);
        wake();
    }

    // 只有猫本身接收指针，选窝时临时捕获这一根手指，松开只保存视口比例。
    function place(command) {
        if (action?.job) {
            ui.status(false, temp);
            ui.waitForRest();
            return;
        }
        if (command === 'save' || command === 'clear') layout.stay(null);
        if (command === 'clear') {
            delete settings.home;
            ctx.saveSettingsDebounced();
        }
        placing = command === 'toggle' && !placing;
        host.toggleAttribute('data-placing', placing);
        ui.status(placing, temp);
        if (placing) {
            clear();
            sleeping = false;
            rest();
        } else {
            drag = null;
            layout.invalidate();
            rhythm.touch();
            rhythm.schedule();
            relocate();
        }
    }
    document.addEventListener('keydown', (event) => {
        if (placing && event.key === 'Escape') place('cancel');
    });
    let taps = [], grumpyUntil = 0;
    function petTap() {
        const now = performance.now();
        rhythm.touch();
        if (sleeping) {
            taps = [now];
            return play('poke', { mirror: sleepMirror });
        }
        if (now < grumpyUntil) {
            grumpyUntil = now + 3800;
            return play('away');
        }
        taps = taps.filter((time) => now - time <= 3000);
        taps.push(now);
        if (taps.length < 4) return play('meow');
        taps = [];
        grumpyUntil = now + 3100;
        play('angry');
    }
    function inHand(now) {
        const { point, size, mode, start } = drag;
        const time = Math.max(0, (now - start) / 1000);
        drag.elapsed = time;
        if (mode === 'rub' && drag.turns >= 2 && cat.tracksCursor) {
            drag.rollAt ??= Math.max(0.93, time);
            drag.belly = clamp((time - drag.rollAt) / 1.22);
        } else drag.belly = mode === 'rub' && drag.turns >= 2 ? ease((time - 1.82) / 0.44) : 0;
        drag.stroke += (drag.lean - drag.stroke) * 0.28;
        cat.render('life', point, size, {
            move: mode === 'place' ? 'awake' : mode, time, stroke: drag.stroke, belly: drag.belly,
        });
        clickable(point, size);
        if (mode !== 'place') wake();
    }
    const gestures = bindGestures(button, {
        start() {
            const wasAsleep = sleeping || action?.move === 'doze';
            if (action?.move === 'doze') sleepMirror = !!action.mirror;
            const at = anchor;
            if (action?.from && at) layout.stay(at);
            clear();
            sleeping = wasAsleep;
            return placing;
        },
        open() {
            if (!sleeping) rhythm.schedule();
            rest();
            openStats?.();
        },
        move(mode, dx, dy) {
            if (!drag) {
                const map = scene();
                const { home, view } = map;
                sleeping = false;
                taps = [];
                grumpyUntil = 0;
                drag = {
                    map, view, size: home.size, origin: home, point: home, mode,
                    start: performance.now(), stroke: 0, lean: 0, turns: 0, direction: 0, extreme: 0,
                };
                phase(mode);
            }
            const { origin, size, view } = drag;
            if (mode === 'rub') {
                const delta = dx - drag.extreme;
                if (Math.abs(delta) >= 6) {
                    if (drag.direction && drag.direction !== Math.sign(delta)) drag.turns++;
                    drag.direction = Math.sign(delta);
                    drag.extreme = dx;
                }
                drag.lean = clamp(dx / (size * 0.32), -1, 1);
            } else {
                anchor = drag.point = {
                    x: clamp(origin.x + dx, view.left + size * 0.54, view.right - size * 0.54),
                    y: clamp(origin.y + dy, view.top + size * 0.92, view.bottom - size * 0.1),
                };
            }
            wake();
        },
        end(mode, clean) {
            const grip = drag;
            drag = null;
            if (placing) {
                if (!clean || !grip || distance(grip.origin, grip.point) < 4) return place('cancel');
                const { view, point } = grip;
                settings.home = {
                    x: (point.x - view.left) / (view.right - view.left),
                    y: (point.y - view.top) / (view.bottom - view.top),
                };
                ctx.saveSettingsDebounced();
                return place('save');
            }
            if (!clean || mode === 'cancel') {
                anchor = null;
                if (!sleeping) rhythm.schedule();
                rest();
                return;
            }
            if (mode === 'tap') return petTap();
            rhythm.touch();
            if (mode === 'rub') {
                const { elapsed = 0, stroke, belly = 0 } = grip;
                return play('rubback', { elapsed, stroke, belly, duration: cat.tracksCursor && belly ? 1.32 : 0.64 });
            }
            const { point, size, map } = grip;
            layout.stay(point);
            const to = scene().home;
            const drop = Math.min(size * 0.23, Math.max(0, to.y - map.top - size * 0.9));
            play('land', { drop });
        },
    });
    document.addEventListener(
        'input',
        (event) => {
            if (event.target?.id === 'send_textarea') play('peek');
        },
        true,
    );
    // 挪动插入点只更新视线，既不算按键也不延长逗留。
    document.addEventListener('selectionchange', () => {
        if (cat.tracksCursor && action?.move === 'peek' && document.activeElement?.id === 'send_textarea')
            action.dirty = true;
    });
    const ui = controls(
        ctx,
        settings,
        (frequencyChanged = false) => {
            if (frequencyChanged && enabled() && !sleeping && !placing) {
                if (settings.idleMode === 'quiet' && action?.trip) reset();
                else if (!action) rhythm.schedule();
            }
            if (skin !== settings.skin) {
                cat.pause?.();
                skin = settings.skin;
                cat = selectSkin();
                reset();
            }
            if (!settings.visible || (host.hidden && !temp)) {
                temp = placing = false;
                host.removeAttribute('data-placing');
                reset();
            } else {
                layout.invalidate();
                reposition();
            }
            ui.status(placing, temp);
        },
        place,
        () => {
            temp = !temp;
            placing = false;
            host.removeAttribute('data-placing');
            reset();
            ui.status(placing, temp);
        },
        stats,
    );
    bindEvents(ctx, settings, begin, wake, () => reset(), ui.showCount);
    // 无需桌宠干活的新消息也能听见。正在追光标时，等收工后再抬头。
    ctx.eventSource.on(ctx.eventTypes.MESSAGE_RECEIVED, (_id, type) => {
        if (!action && !sleeping && !drag && !placing && enabled() && type !== 'first_message')
            cat.notice?.();
    });
    function reposition() {
        if (!enabled()) return;
        const map = scene();
        dark = isDark(map.chat || document.body);
        host.toggleAttribute('data-dark', dark);
        relocate();
    }
    document.addEventListener('visibilitychange', () => {
        placing = false;
        host.removeAttribute('data-placing');
        ui.status(false, temp);
        if (document.hidden) hiddenAt = Date.now();
        reset(false);
        if (!document.hidden) {
            if (cat.tracksCursor && enabled() && settings.idleMode !== 'quiet' && Date.now() - hiddenAt >= 180000) {
                // 页面真的离开了几分钟才上前打招呼，普通停顿不竖尾。
                rhythm.touch();
                sleeping = false;
                wander('walk', ['greet']);
            }
            hiddenAt = undefined;
        }
    });
    reset(true, true);
    reposition();
    // 单文件预览可以直接试日常动作，仍走同一套选位、打断和作息逻辑。
    return (move) => {
        if (!['walk', 'ledge', 'chase', 'doze'].includes(move) || action?.job || drag || placing || !enabled())
            return;
        rhythm.touch();
        sleeping = false;
        play(move);
    };
}
