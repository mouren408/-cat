import { later, onFrame, measure } from '../probe/timing.js';
import { createHunt } from './skins/longhair/hunt.js';
import { createTemper } from './temper.js';
import { createAffection } from './affection.js';
import { watchHand } from './contact.js';
import { bindGestures } from './gestures.js';
import { bindEvents } from './generation.js';
import { skins } from './skins/index.js';
import { clamp, ease, toss } from './motion.js';
import { createLayout, clearZeroBlur } from './layout.js';
import { createRhythm } from './rhythm.js';
import { controls } from './settings.js';
import { probe } from '../probe/link.js';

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
    function openStats() {
        if (stats.open()) gestures.remember();
    }
    const settings = (ctx.extensionSettings.littleStudy.pet ??= {});
    settings.visible ??= true;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const stay = () => reduced.matches || settings.replyMode === 'edge';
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
        actor.bindFrame?.(moveButton, tick => !!frameId || !catFrame(tick), probe);
        if (actor.yarn) {
            actor.yarn.onpointerdown = (ev) => {
                if (!ev.isPrimary || ev.button !== 0 || action?.move !== 'chase') return;
                ev.preventDefault();
                rhythm.touch();
                // 从手指碰到的那一格加快追球，不把球倒回到出掌前。
                if (actor.batAt) {
                    action.caught ??= action.time;
                    phase('catch');
                    return wake();
                }
                play('catch');
            };
        }
        root.append(button);
        return actor;
    }
    document.body.append(host);
    const temper = createTemper();
    let skin = settings.skin;
    let cat = selectSkin();

    let frameId = 0,
        action = null,
        pending = null,
        dark = false,
        temp = false,
        placing = false,
        drag = null;
    let settling = false, sleeping = false,
        sleepMirror = false,
        anchor = null,
        peekTimer,
        nextPat = 0,
        hiddenAt,
        burst = 0,
        lastRequest = -Infinity;
    let paused = false, nextFrame = 0;
    const visible = () => settings.visible && !temp && !document.hidden;
    const enabled = () => visible() && !paused;
    // 主流程与收脚、闲时补间共用一个限频时钟。保留真实时间戳，不限页面的 rAF，
    // 偶尔晚一帧也不补画欠下的格子。1.5 ms 余量兼容取整的 16/17 ms 间隔。
    function catFrame(now) {
        if (skin !== 'ragdoll' || !probe.flags.fps30) return true;
        if (now + 1.5 < nextFrame) return false;
        nextFrame = (nextFrame && now - nextFrame < 16 ? nextFrame : now) + 1000 / 30;
        return true;
    }
    const layout = createLayout(settings, reposition);
    const syncPanels = clearZeroBlur(() => visible() && skin === 'ragdoll');
    // 顶层弹窗可能在另外两个影子根中。拖动镭射时不要让猫对票面下的手作反应，
    // 也不要在每个 pointermove 上遍历整个酒馆去找 :modal。
    const dialogs = document.getElementsByTagName('dialog');
    let albumDialog, statsDialog;
    function dialogOpen() {
        if (!albumDialog?.isConnected)
            albumDialog = document.getElementById('little-study-album')?.shadowRoot?.querySelector('dialog');
        if (!statsDialog?.isConnected)
            statsDialog = document.getElementById('little-study-stats')?.shadowRoot?.querySelector('dialog');
        if (document.fullscreenElement || albumDialog?.open || statsDialog?.open) return true;
        for (const dialog of dialogs) if (dialog.open && dialog.matches(':modal')) return true;
        return false;
    }
    // 借用本来就要出门的一趟。没有新的轮询，睡着、阅读或工作时不会为了找人醒来。
    const visitTime = () => Date.now() + (settings.idleMode === 'rare' ? 2 : 1) * (240000 + 120000 * Math.random());
    let visitAt = visitTime();
    const rhythm = createRhythm((move, options) => {
        if (move !== 'walk' || !cat.tracksCursor || Date.now() < visitAt || reduced.matches ||
            settings.idleMode === 'quiet' || dialogOpen()) return play(move, options);
        visitAt = visitTime();
        return wander('visit');
    }, settings, rest);
    const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const scene = () => layout.get(action?.task);
    function phase(name) {
        temper.activity(name === 'idle' ? 'sleep' : name === 'awake'
            ? (settling || rhythm.pose()==='sit' ? 'sit' : 'lie')
            : name==='lift' || name==='rub' ? 'hand' : 'busy');
        if (host.dataset.phase === (name ?? undefined)) return;
        if (name==='walk' || name==='hop' || name==='dash') temper.add({energy:name==='walk'?-2:-5});
        if (name) host.dataset.phase = name;
        else delete host.dataset.phase;
    }
    function moveButton(p, size) {
        if (!button.hidden)
            button.style.transform = 'translate3d(' + (p.x - size * 0.5) + 'px,' + (p.y - size * 0.65) + 'px,0)';
    }
    function labelButton() {
        button.setAttribute(
            'aria-label',
            placing ? '拖动猫猫选窝' : '摸摸' + skins[skin].name + '，长按或按 Alt 加回车打开聊天小记',
        );
    }
    function clickable(p, size) {
        labelButton();
        button.hidden = !!(action?.job || action?.onLand?.job);
        // 探头时碰到输入框的部分完全穿透；上方的背部仍能摸、拖和长按。
        button.style.clipPath = action?.move === 'peek' && cat.tracksCursor ? 'inset(0 0 12% 0)' : '';
        button.style.width = size + 'px';
        button.style.height = size * 0.68 + 'px';
        moveButton(cat.point?.() || p, size);
        button.style.cursor = placing ? 'grab' : 'pointer';
    }
    function noticeMessage() {
        if (!cat.notice || reduced.matches) return;
        const {chat,home}=scene();
        const box=chat?.lastElementChild?.getBoundingClientRect();
        cat.notice(box?.width ? box.left+box.width/2 : (home.left+home.right)/2);
    }
    function rest() {
        if (!enabled() || action || drag) return;
        const map = scene();
        const { home } = map;
        const mode = sleeping ? 'idle' : 'awake';
        phase(mode);
        anchor = home;
        // 朝左走到窝里时沿用入睡朝向，免得团好又起身转向。
        if (settling) {
            cat.render('pose', home, home.size, { mirror: cat.facing(), pose: 'stand0' });
            return clickable(home, home.size);
        }
        cat.render(mode, home, home.size, {
            mirror: sleeping ? sleepMirror : cat.facing?.(), pose: rhythm.pose(), idleMode: settings.idleMode, readMood:temper.read,
        });
        if (sleeping && cat.restPlan) {
            rhythm.nap(() => {
                sleeping = false;
                rhythm.schedule(false, 'woke');
                rest();
            });
        }
        clickable(home, home.size);
        if (!sleeping && !placing && stats.open) gestures.suggest(home, map);
    }
    function wake() {
        if ((action || drag) && !frameId && enabled()) frameId = onFrame(frame);
    }
    function stopMotion() {
        leaveHand();
        voice.getAnimations().forEach(animation => animation.cancel());
        gestures.cancel();
        gestures.hideTip();
        cancelAnimationFrame(frameId);
        frameId = 0;
        clearTimeout(peekTimer);
        rhythm.stop();
        cat.pause?.();
    }
    function clear() {
        settling = false;
        stopMotion();
        cat.hideDie();
        cat.hurry?.(false);
        pending = action = drag = null;
    }
    function reset(touch = true, first = false, reason = '') {
        clear();
        ui.status(placing, temp);
        host.hidden = !visible();
        syncPanels();
        anchor = null;
        delete host.dataset.busy;
        if (touch) rhythm.touch();
        sleeping = rhythm.asleep();
        if (host.hidden || paused) {
            phase(null);
            layout.clear();
            return;
        }
        layout.invalidate();
        if (!sleeping && !placing) rhythm.schedule(first, reason);
        rest();
        if (reason === 'worked' && !sleeping) noticeMessage();
    }
    function change(name) {
        if (name === 'write' && stay()) name = 'reading';
        if (name === 'reading') {
            action.task.output = null;
            action.point = cat.point?.() || action.point;
            action.readAt = action.point;
            // 栏边和打孔台可能相隔好几个身位。离开文字时也先收爪，再走过去。
            // 已经回复完就直接回出发点。减少动态仍在原地歇着。
            if (cat.tracksCursor && !reduced.matches && action.phase !== 'perch') {
                action.from = action.point;
                action.keepHome = true;
                name = action.job.done ? 'home' : 'perch';
            }
            delete action.pageJump;
            layout.invalidate();
        }
        if (name === 'home' && !action.keepHome && !pending && !action.onLand?.back && settings.idleMode !== 'quiet') {
            const map = scene();
            if (cat.tracksCursor && action.point) layout.stay(map.nearby(action.point));
            else layout.stay(map.destination(Math.random() < 0.44 ? 'ledge' : 'walk', action.point || map.home));
        }
        if (action.task.follows && ['write', 'seal'].includes(name)) {
            action.task.output = name;
            delete action.pageJump;
            layout.invalidate();
        }
        action.prepared = false;
        action.platform = null;
        action.travel = 0;
        action.phase = name;
        action.time = 0;
        phase(name);
    }
    // 小跑腾空时手指落下或下一份工作到了，把当前横坐标投到支撑面，不能把半空当成新窝。
    function stoppingPoint() {
        const at = cat.point?.() || anchor;
        return action?.support != null ? { ...at, y: action.support } : at;
    }
    // 高低台之间的空中点不能当窝。让当前抛物线走完，只留最后一次请求。
    // 拎起来时手指的起点仍是按下那一刻，脚下的支点则是刚落稳的台面。
    function finishLanding(a) {
        const { job, move, extra } = a.onLand;
        if (a.onLand.back) {
            // 旧聊天已经不在眼前。不再去追它的末行，从实际落脚点走回换聊天前的窝。
            a.point = cat.point() || a.point || anchor;
            cat.hideDie();
            change('home');
            delete a.onLand;
            return wake();
        }
        if (job) {
            if (a.job && burst >= 3 && !job.failed) {
                delete a.onLand;
                pending = job;
                anchor = cat.point() || anchor;
                dizzy(a, performance.now());
                return wake();
            }
            return start(job);
        }
        if (a.encounter && cat.point()) layout.stay(cat.point());
        action = null;
        anchor = scene().home;
        if (drag) {
            drag.start = performance.now();
            drag.origin = anchor;
            if (drag.mode === 'rub') drag.point = anchor;
            phase(drag.mode);
            return wake();
        }
        if (move) return play(move, extra);
        rhythm.schedule();
        rest();
    }
    function wander(mode, trip) {
        const map = scene();
        const from = action?.support != null ? stoppingPoint() : anchor || map.home;
        const returning = mode === 'doze' && settings.home;
        if (mode === 'doze' && cat.tracksCursor && (!returning || settings.idleMode === 'quiet'))
            return play('sleep');
        if (mode === 'visit') {
            const { sill, ground, home } = map;
            const x = clamp(from.x < (sill.min + sill.max)/2 ? sill.min + home.size*.4 : sill.max - home.size*.4,
                sill.min, sill.max);
            layout.stay({x, y:ground, ground:true});
            trip = ['look', 'stretch'];
        } else if (returning) layout.stay(null);
        else if (mode === 'doze' && settings.idleMode === 'quiet') return play('sleep');
        else layout.stay(map.destination(mode === 'dash' ? 'walk' : mode, from));
        const to = scene().home;
        let after = 'look';
        if (trip) after = trip.shift();
        else if (mode === 'doze') after = 'sleep';
        else if (mode === 'away') after = cat.tracksCursor ? 'look' : 'angry';
        else if (cat.tracksCursor && Math.random() < 0.55) after = 'sniff';
        const length = distance(from, to);
        if (length < to.size * 0.25 && mode === 'visit') return play(after, { after: trip.shift() });
        if (length < to.size * 0.25) return play(after || 'sniff', { trip });
        const level = Math.abs(to.y - from.y) < 3 && from.x >= to.left + to.size * 0.56 &&
            from.x <= to.right - to.size * 0.56;
        const walk = level && (mode !== 'away' || cat.tracksCursor);
        const widths = length / to.size, strolling = trip && mode === 'walk';
        if (walk && mode === 'dash' && cat.dash) return play('dash', {
            from, after: 'look', duration: cat.dash.duration(widths),
        });
        const duration = !walk ? (cat.leap?.duration(widths) ?? 0.82)
            : cat.gait?.duration(widths, strolling) ?? (strolling
                ? clamp(widths * 1.42, 3.1, 6.5) : clamp(widths * 0.98, 0.93, 2.95));
        play(walk ? 'walk' : 'hop', { from, after, duration, trip });
    }
    function play(move, extra = {}) {
        if (!enabled() || action?.job || action?.onLand?.job || placing || drag) return;
        if (action?.airborne && !(move === 'peek' && action.move === 'peek')) {
            action.onLand = { move, extra };
            return wake();
        }
        leaveHand();
        settling = false;
        if (action?.playAt) restByBall(action);
        if (['walk', 'dash', 'ledge', 'doze', 'away'].includes(move) && !extra.from) {
            return wander(move, extra.trip);
        }
        if (move === 'look' && extra.trip?.[0] === 'stretch') extra.after = extra.trip.shift();
        if (move === 'sleep') move = 'doze';
        if (action?.support != null && !extra.from) anchor = stoppingPoint();
        if ((action?.from || action?.support != null) && !extra.from && !extra.trip) layout.stay(anchor);
        gestures.hideTip();
        clearTimeout(peekTimer);
        rhythm.stop();
        const now = performance.now();
        const prev = action;
        if (move === 'peek' && cat.tracksCursor && prev?.move === 'peek') {
            prev.withdrawing = false;
            prev.keys = now - prev.key < 285 ? prev.keys + 1 : 1;
            prev.key = now;
            prev.dirty = true;
            return wake();
        }
        if (move === 'peek' || move === 'poke') {
            visitAt = visitTime();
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
        if (cat.tracksCursor && move === 'butterfly' && !extra.scripted) {
            const mirror = cat.facing();
            const base = cat.perch() || 'stand0';
            extra = { ...extra, encounter:createHunt(temper,{base,mirror,entry:cat.landing(),ragdoll:skin==='ragdoll'}) };
        }
        action = {
            move, mirror: cat.facing?.(), keys: 1, time: 0, key: now, side: 1, point: anchor,
            hold: cat.restPlan?.(move, extra), bedtime: move === 'doze' ? cat.sleepStart?.() : null, ...extra,
        };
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
    const peekDelay = 3200;
    function peekAtInput(a, map, now, dt) {
        const { home, ledge } = map;
        const size = home.size;
        if (a.ledge && a.ledge !== ledge) {
            const old = a.ledge;
            const u = old.max > old.min ? clamp((a.perch - old.min) / (old.max - old.min)) : 0.5;
            const x = ledge.min + (ledge.max - ledge.min) * u;
            const delta = { x: x - a.perch, y: ledge.y - old.y };
            a.perch = x;
            const origin = map.visiblePoint(a.origin);
            // 转身时还站在原处，跳到半路只跟随部分位移。键盘不能把睡在高处的猫推离屏幕。
            const k = a.near ? 1 : (a.progress || 0);
            if (a.near) a.origin = { x: a.origin.x + delta.x, y: a.origin.y + delta.y };
            else {
                delta.x = (origin.x - a.origin.x) * (1 - k) + delta.x * k;
                delta.y = (origin.y - a.origin.y) * (1 - k) + delta.y * k;
                a.origin = origin;
            }
            const at = cat.point();
            if (at) {
                const shifted = { x: at.x + delta.x, y: at.y + delta.y };
                cat.rebase(at, a.approached ? shifted : map.visiblePoint(shifted));
            }
        }
        if (a.ledge !== ledge || (a.dirty && now >= a.measureAt)) {
            a.ledge = ledge;
            a.dirty = false;
            a.measureAt = now + 95;
            a.cursor = ledge.cursor() ?? a.cursor ?? home.x;
        }
        if (!a.origin) {
            a.origin = anchor || home;
            a.dir = a.cursor < (ledge.min + ledge.max) / 2 ? -1 : 1;
            a.perch = clamp(a.cursor - a.dir * size * 0.22, ledge.min, ledge.max);
            a.widths = distance(a.origin, { x: a.perch, y: ledge.y }) / size;
            a.near = a.widths < 0.4;
            a.jumping = Math.abs(a.origin.y - ledge.y) > size * 0.4 ? cat.leap
                : cat.dash.needed(a.widths) && cat.dash;
            a.heading = Math.abs(a.perch - a.origin.x) < size * 0.4 ? a.dir : Math.sign(a.perch - a.origin.x);
            a.enter = a.near ? 240 : a.jumping ? 1000 * a.jumping.duration(a.widths) : 780;
            a.nextTilt = 1750 + Math.random() * 1400;
            a.nextBlink = 3500 + Math.random() * 2200;
            a.gaze = 0;
        }
        // 本来就趴在输入栏边，只需对准光标俯身。不要向右蹭两像素再转一整圈朝左。
        if (preparing(a, a.origin, size, a.heading < 0, a.near ? 'watch' : a.jumping ? 'coil' : 'stand0')) return;
        const t = a.time, since = now - a.key;
        const target = { x: a.perch, y: ledge.y + size * 0.026 };
        const atBar = cat.arrived(target, size);
        if (t >= a.enter && atBar) a.approached = true;
        if (a.approached && a.onLand) {
            layout.stay(map.nearby({ ...target, ground: true }));
            return finishLanding(a);
        }
        const approaching = !a.near && !a.approached;
        const step = !approaching ? null : a.jumping
            ? a.jumping(t / 1000, a.enter / 1000, a.origin, target, size, map.top, atBar)
            : cat.gait(t / 1000, a.enter / 1000, a.widths);
        const u = step?.progress ?? ease(t / a.enter);
        a.airborne = a.jumping === cat.leap && approaching && u > 0;
        a.progress = u;
        // 远处睡着时，单次按键的 3.2 秒可能全花在醒来和赶路上。
        // 看见光标后至少再看一会儿。收爪中又来输入时，从当前进度俯回去。
        const retreat = a.withdrawing || (since >= peekDelay && a.seenAt != null && now - a.seenAt >= 850);
        a.back = clamp((a.back || 0) + (retreat ? dt : -dt) / 540);
        const back = ease(a.back);
        const dx = a.cursor - a.perch - a.dir * size * 0.22;
        // 小范围只转眼睛，光标走远才跟着挪。换行时也不瞬间翻面。
        if (!approaching && Math.abs(dx) > size * 0.23)
            a.perch += clamp(dx * (1 - Math.exp(-dt / 430)), -dt * 0.13, dt * 0.13);
        a.perch = clamp(a.perch, ledge.min, ledge.max);
        const goal = clamp(a.dir * dx / (size * 0.27), -1, 1);
        a.gaze += (goal - a.gaze) * (1 - Math.exp(-dt / 265));
        const point = {
            x: a.origin.x + (a.perch - a.origin.x) * u,
            y: a.origin.y + (target.y - a.origin.y) * u - (step?.rise || 0) - size * 0.126 * back,
        };
        a.support = step?.rise && a.jumping === cat.dash ? ledge.y - size * 0.1 : null;
        if (t > a.nextBlink + 440) a.nextBlink = t + 6000 + Math.random() * 6000;
        if (t > a.nextTilt + 1250) a.nextTilt = t + 4200 + Math.random() * 4200;
        if (t > a.enter + 500 && a.keys >= 8 && since < 260 && now >= nextPat && Math.abs(dx) < size * 0.31) {
            a.patEnd = now + 360;
            nextPat = now + 6000 + Math.random() * 3500;
            a.keys = 0;
        }
        anchor = a.point = point;
        cat.render('life', point, size, {
            move: 'peek', time: t / 1000, approach: approaching, step: step?.pose, stride: step, withdraw: back > 0,
            aim: approaching ? a.heading : a.dir, gaze: a.gaze,
            blink: t >= a.nextBlink, tilt: t >= a.nextTilt, pat: now < a.patEnd,
        });
        clickable(point, size);
        if (!approaching && a.seenAt == null && cat.pose().startsWith('peek') && cat.arrived(point, size))
            a.seenAt = now;
        if (a.back >= 1) {
            layout.stay(map.nearby({ ...point, ground: true }));
            action = null;
            rhythm.touch();
            rhythm.schedule();
            return rest();
        }
        wake();
    }
    function preparing(a, from, size, mirror, pose) {
        if (a.prepared || !cat.prepare) return false;
        if (!cat.prepare(from, size, mirror, pose)) {
            a.prepared = true;
            return false;
        }
        if (!a.job) clickable(from, size);
        a.time = 0;
        wake();
        return true;
    }
    // 球和猫共用一条窄跑道。贴着屏边时先转向有空位的一边，转屏后只重排跑道。
    function playWithBall(a, { home, ground, sill }, dt) {
        const { size, left, right } = home;
        if (!a.playAt) {
            const bar = Math.abs(home.y - ground) < 1;
            const min = bar ? sill.min - size * 0.56 : left;
            const max = bar ? sill.max + size * 0.56 : right;
            if (home.x - min < size * 0.96) a.mirror = false;
            if (max - home.x < size * 0.96) a.mirror = true;
            a.turnFirst = a.mirror !== cat.facing();
        }
        const x = clamp(home.x, left + size * (a.mirror ? 0.96 : 0.56), right - size * (a.mirror ? 0.56 : 0.96));
        const origin = { x, y: home.y, size, ground: Math.abs(home.y - ground) < 1 };
        if (a.playAt) shiftTogether(a.playAt, origin);
        a.playAt = origin;
        if (a.turnFirst && preparing(a, origin, size, a.mirror, 'watch')) return true;
        if (a.caught != null) a.time += dt * 0.4 * ease((a.time - a.caught) / 210);
        if (!a.patted && a.time >= cat.batAt) {
            a.time = cat.batAt;
            a.patted = cat.pose() === 'bat' && cat.arrived(origin, size);
        }
        return false;
    }
    function restByBall(a) {
        const { y, ground } = a.playAt;
        anchor = { x: cat.point().x, y, ground };
        layout.stay(anchor);
    }
    function leisure(a, map, now, dt) {
        if (a.move === 'peek' && cat.tracksCursor) return peekAtInput(a, map, now, dt);
        if (linger(a, map.home, now)) return;
        const { home, aim } = map;
        if (a.move === 'chase' && cat.batAt && playWithBall(a, map, dt)) return;
        const jumping = a.move === 'hop' ? cat.leap : a.move === 'dash' && cat.dash;
        if (a.from && preparing(a, a.from, home.size, home.x < a.from.x, jumping ? 'coil' : 'stand0')) return;
        const playing = cat.game?.(a.move);
        if (playing && !a.encounter && !a.prepared) a.mirror = home.x > (home.left + home.right) / 2;
        const entry = a.encounter ? a.encounter.entry : a.bedtime?.pose || a.entry || cat.entry?.(a.move);
        if (entry && preparing(a, home, home.size, a.mirror, entry)) return;
        const t = (a.time + (a.bedtime?.at || 0)) / 1000;
        const beat = (now - a.key) / 1000;
        const move = a.move;
        const span = a.duration ?? cat.durations?.[move] ?? (cat.tracksCursor && move === 'angry' ? 1.2 : durations[move]) ?? 2.16;
        if (a.encounter ? a.encounter.done : move === 'peek' ? beat >= 1.59 : t >= span && (!jumping || cat.arrived(home, home.size))) {
            if (a.onLand) return finishLanding(a);
            if (a.playAt) restByBall(a);
            action = null;
            if (a.from) anchor = home;
            if (move === 'land' && a.landingMood) {
                // 用原有的可撤销计时器站稳。工作、重新拎起或轻点都会取消后半段。
                const mood = a.landingMood;
                settling = true;
                rest();
                return rhythm.after(mood.pause, () => {
                    const duration = (mood.shake ? .815 * mood.pace : 0) + mood.glance / 1000;
                    play(mood.shake ? 'shake' : 'glance', {
                        landingMood: mood, toward: a.toward, duration, mirror: cat.facing(),
                    });
                });
            }
            if (a.landingMood) {
                const mood = a.landingMood;
                if (mood.reaction === 'sulk' && move !== 'bristle') {
                    return play('bristle', { landingMood: mood, toward: a.toward, pace: mood.pace,
                        duration: cat.durations.bristle * mood.pace });
                }
                if (mood.reaction !== 'stay') {
                    const friendly = mood.reaction === 'nuzzle';
                    const dir = friendly ? a.toward : -a.toward;
                    const widths = friendly ? .39 : mood.reaction === 'sulk' ? .81 : .6;
                    return stepClose(dir * widths * mood.reach,
                        friendly ? 'nuzzle' : mood.reaction === 'sulk' ? 'sniff' : 'quickWash', friendly, mood);
                }
            }
            if (a.after) return play(a.after, { ...a.afterExtra, trip: a.trip, mirror: a.afterMirror ?? (cat.tracksCursor && !!a.from && home.x < a.from.x) });
            if (cat.tracksCursor && move === 'angry' && settings.idleMode !== 'quiet') return wander('away');
            if (move === 'doze') {
                sleeping = true;
                sleepMirror = !!a.mirror;
            }
            // 看蝶没起身，仍歇在原来的那一面。
            if (!sleeping) rhythm.schedule(false, a.encounter || a.hello ? '' : move);
            relocate();
            return;
        }
        let point = a.playAt || home;
        const state = { time: t / (a.pace || 1), move, beat, mirror: a.mirror, fast: a.fast, side: a.side, aim: aim >= home.x ? 1 : -1 };
        if (move === 'meow') Object.assign(state, { mood: a.mood, hello:a.hello, gaze: a.gaze, gazeY: a.gazeY });
        if (move === 'shake' || move === 'glance') {
            state.ahead = a.toward === (a.mirror ? -1 : 1);
            if (a.landingMood) {
                state.move = 'shake';
                state.landingMood = a.landingMood;
                state.time = (move === 'glance' ? .815 : 0) + t / a.landingMood.pace;
            }
        }
        if (playing) {
            // 朝开阔的一边玩。键盘挤上来就收低跳高，仍以原来的台面为落点。
            const left = (home.x - home.left) * 240 / home.size;
            const right = (home.right - home.x) * 240 / home.size;
            state.room = a.mirror ? left : right;
            state.rear = a.mirror ? right : left;
            state.height = (home.y - map.top) * 240 / home.size;
            if (a.encounter) {
                const frame = a.encounter.step(t,state);
                cat.render('pose',home,home.size,frame);
                a.point = anchor = { ...home,...cat.point() };
                a.support = home.y;
                a.airborne = frame.inFlight;
                if (a.onLand && !a.airborne) return finishLanding(a);
                clickable(anchor,home.size);
                return wake();
            }
        }
        if (a.caught != null) state.caught = true;
        if (a.from) {
            const walk = move === 'walk';
            const gait = jumping
                ? jumping(t, span, a.from, home, home.size, map.top, cat.arrived(home, home.size))
                : walk && cat.gait?.(t, span, distance(a.from, home) / home.size);
            if (move === 'dash') a.support = gait.rise ? home.y : null;
            state.step = gait?.pose;
            state.stride = gait;
            const u = gait?.progress ?? (walk ? ease(t / span) : ease((t - 0.15) / 0.33));
            a.airborne = move === 'hop' && !!jumping && u > 0;
            const height = walk ? 0 : Math.min(home.size * 0.54, Math.max(0, Math.min(a.from.y, home.y) - map.top - home.size));
            point = {
                x: a.from.x + (home.x - a.from.x) * u,
                y: a.from.y + (home.y - a.from.y) * u - (gait?.rise ?? height * 4 * u * (1 - u)),
            };
            state.mirror = home.x < a.from.x;
        } else if (move === 'land') {
            state.heldTime = a.heldTime;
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
        const step = cat.render(move === 'poke' ? 'poke' : 'life', point, home.size, state);
        if (playing) {
            if (step.inFlight) a.landing = t + .1;
            a.airborne = t < a.landing;
            if (a.onLand && !a.airborne) return finishLanding(a);
        }
        clickable(playing ? cat.point() : point, home.size);
        if (move === 'peek' && beat > 0.38 && beat < 1.23) {
            clearTimeout(peekTimer);
            peekTimer = later(wake, 1250 - 1000 * beat);
            return;
        }
        wake();
    }
    const dismount = 720;
    function midStep(a) {
        if (a.phase === 'send') return cat.tracksCursor && !!a.platform;
        if (a.phase === 'dice') return a.crossing || a.dieTime != null;
        if (a.phase === 'punch') return cat.tracksCursor && a.time > 120 &&
            (a.eject == null || a.time < a.eject + dismount);
        return a.travel > 0 || a.pageJump?.time != null ||
            (a.phase === 'write' && a.pounce != null && a.time < a.pounce + cat.pounceSpan);
    }
    function dizzy(a, now) {
        a.dizzy = now;
        a.dizzyFacing = cat.facing?.();
        cat.hurry?.(false);
        cat.hideDie();
        host.dataset.busy = 'dizzy';
        phase('dizzy');
    }
    // 最多保留一个待办。空中先落地，台上只快放当前段，不再演失效的下一段。
    function begin(job) {
        if (!enabled()) return;
        if (placing) place('cancel');
        const now = performance.now();
        burst = now - lastRequest < 1700 ? burst + 1 : 1;
        lastRequest = now;
        if (action?.airborne || (action?.job && !pending && (action.onLand || midStep(action)))) {
            gestures.cancel();
            drag = null;
            button.hidden = true;
            action.onLand = { job };
            return wake();
        }
        if (action?.job) {
            delete action.peekAt;
            pending = job;
            if (burst >= 3 || action.dizzy) {
                if (!action.dizzy) dizzy(action, now);
            } else {
                action.rushing = now;
                host.dataset.busy = 'hurry';
                cat.hurry?.(true);
            }
            wake();
        } else start(job);
    }
    function start(job) {
        const from = stoppingPoint();
        visitAt = visitTime();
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
        const motion = job.kind === 'dice' && !reduced.matches ? toss(track) : null;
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
        change(reduced.matches ? 'reading' : 'approach');
        wake();
    }
    // 杆还没碰到就沿抬腕路线收爪。碰到以后滑架才弹开，等爪子落下再收走机器。
    function putAway(a, work, size, dt) {
        const hand = cat.pose();
        const close = a.closing ??= { time: a.leverTime, pressed: a.tapped, mirror: cat.facing(), fade: 0 };
        if (hand === 'tap') close.pressed = true;
        if (close.pressed && close.time < 1.89)
            close.time = Math.min(1.89, close.time + dt * 4.9 / 1690);
        if (!['keyLift', 'raise', 'tap', 'retract', 'keyDown'].includes(hand) &&
            (!close.pressed || close.time >= 1.89)) close.fade = clamp(close.fade + dt / 180);
        a.point = cat.render('send', work, size, { time: close.time, close });
        if (close.fade === 1) a.platform = null;
    }
    // 以刚画完的那帧为准。没碰到时停在原地，拍出去后沿原轨迹滚，等前掌收回再淡出。
    function putDownDie(a, track, size, top, dt) {
        const close = a.motion.close ??= {
            hit: a.dieTime > 620 || cat.pose() === 'swat',
            other: a.dieSide === 'other',
            age: 0,
        };
        close.age += dt;
        const time = a.dieTime + (close.hit ? close.age : 0);
        const wait = close.hit ? Math.max(0, 780 - a.dieTime) : 0;
        close.fade = clamp((close.age - wait) / 180);
        close.time = time;
        a.point = cat.roll(track, a.motion, time, size, top, dark);
        a.platform = cat.dieBase(track, a.dieSide, time, size, close);
        if (close.fade === 1) a.dieTime = null;
    }
    function punch(a, point, size, dt, leaving) {
        if (leaving) {
            // 先踩上台面，再沿原轨迹跳下来。取消后不补打孔，也不等下一包字唤醒。
            a.eject ??= Math.max(500, a.time);
            cat.render('punch', point, size, {
                time: a.time / 1000, progress: a.punched, rush: -1, out: (a.time - a.eject) / 1000,
            });
            return true;
        }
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
        if (out >= dismount / 1000) change('write');
        return rush >= 0 || a.time <= feed || a.punched < job.holes || a.time < a.settle;
    }
    function cursorAim(point, size, x = point.x, y = point.y) {
        const c = point.cursor;
        return c && { x: (c.x - x) * 240 / size, y: (c.y - y) * 240 / size };
    }
    function watching(point) {
        return /^watch/.test(cat.pose()) && cat.facing() === (point.cursor?.x < point.x);
    }
    // 只用累计长度变化估计节奏，停流后收住动作，等下一次事件唤醒。
    function followCursor(a, desk, size, dt) {
        const { job, watch: point } = a;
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
        if (!job.done && quiet < 350 && a.time >= a.nextPounce && watching(point)) {
            a.pounce = a.time;
            a.nextPounce = a.time + 3000 + 5000 * Math.random() * (1 - speed * 0.24);
        }
        const beat = a.pounce === undefined ? 0 : clamp((a.time - a.pounce) / cat.pounceSpan);
        // 同一行里很小的位置变化仍由脚底平滑跟随。
        const cursor = point.cursor;
        const last = a.trail;
        let x = point.x;
        if (cursor && last && last.y === point.y && Math.abs(last.x - x) < size * 0.65) {
            const gap = size * 0.65;
            x = clamp(x + (last.x - x) * Math.exp(-dt / 60), point.left + gap, point.right - gap);
        }
        a.trail = { x, y: point.y };
        const aim = cursorAim(point, size, x);
        // 分片停了可以等，正在扑的这一拍仍要落稳。最后一包也不能让猫在半空收爪。
        const landing = a.pounce === undefined ? 0 : a.pounce + cat.pounceSpan;
        if (job.done) a.landing ??= Math.max(560, a.time, landing);
        const settle = job.done ? clamp((a.time - a.landing) / 240) : 0;
        const free = !job.done && a.time >= landing && a.chasing !== a.nextPounce && point !== desk;
        const dot = free && cursorAim(desk, size, x, point.y);
        const target = dot ? clamp(((aim?.x < 0 ? -1 : 1) * dot.x - 112) / 220, -0.55, 0.55) : 0;
        a.gaze = target + ((a.gaze || 0) - target) * Math.exp(-dt / 130);
        cat.render('write', a.trail, size, { time: a.time / 1000, beat, speed, aim, settle, dot, gaze: a.gaze });
        if (settle === 1) change('seal');
        else if (!job.done && quiet > 350 && a.time >= landing && desk === point) return false;
        return true;
    }
    // 打孔台、最后一行和留印处常在三个高度，短聊天尤其明显。
    // 上下都要先蹬地。守候按爪子到光点的距离落脚，留印则瞄准步态的第一脚。
    function reachPage(a, desk, size, top, dt) {
        const writing = a.phase === 'write';
        if (writing && a.pageJump === null) {
            // 扑出以后只认这一爪的落点。已经收尾时直接从这里去留印。
            if (a.job.done || midStep(a) || a.watch === desk || !watching(a.watch)) return false;
            // 刚拍到光点时先伏下看看。停流前最后几包也会换行，不能一收爪就被拽去折返。
            if (a.pounce != null && a.time < a.pounce + cat.pounceSpan + 1500) return false;
            // 连续换行时，下一扑之前只跑一趟。光点和眼神仍追最新位置。
            // 分片停下后就可以跟过去，不必为走完旧行再等几秒。
            const active = a.time - a.arrival < 240 || a.seen !== a.job.chars;
            if (active && (a.chasing === a.nextPounce || a.time < a.nextPounce - 1600)) return false;
            if (watching(desk) && Math.abs(desk.y - a.watch.y) < size * 0.15 &&
                Math.abs(desk.x - a.watch.x) < size * 0.75) {
                a.watch = desk;
                return false;
            }
            a.chasing = a.nextPounce;
            delete a.pageJump;
            delete a.trail;
        }
        const to = a.pageJump?.target ?? (writing
            ? cat.watchFrom(desk, size, cursorAim(desk, size))
            : cat.printFrom(desk, size));
        if (a.pageJump === undefined) {
            const from = cat.point() || a.point;
            const widths = distance(from, to) / size;
            // 近处可朝着光点后跳。只为横跨长距离转身，避免落地时马上反向再转一次。
            const line = writing && !!a.watch;
            const across = Math.abs(from.x - to.x) / size;
            const run = line && cat.dash.needed(across) && Math.abs(from.y - to.y) < size * 0.45;
            const mirror = run || across > 1.5 ? to.x < from.x : cat.facing();
            const span = run ? cat.dash.duration(across) : Math.max(0.56, 0.29 + widths * 0.19);
            // 近处折返也要先踩住再转头。否则这点位移会落在原地转身的几帧里。
            const reverse = line && cat.facing() !== (desk.cursor?.x < desk.x);
            a.pageJump = Math.abs(from.y - to.y) > size * 0.14 || widths > (reverse ? 0.14 : 0.45)
                ? { from, span, mirror, run, line }
                : null;
        }
        const step = a.pageJump;
        if (writing && !step?.target) a.watch = desk;
        // 起跑后固定这一趟的方向和步数，下一次换行不会把猫往反方向拖。
        if (step?.line) step.target = to;
        if (!step) return !writing && preparing(a, to, size, false);
        const from = step.from;
        // 红点和猫都在同一个 SVG 里。换行时扣掉身体的行程，把光点留在目标行。
        const mark = p => step.line && cat.light(a.time / 1000, cursorAim(a.watch, size, p.x, p.y));
        if (step.time != null || !cat.prepare(from, size, step.mirror, 'coil', mark(from))) {
            step.time = (step.time || 0) + dt / 1000;
            const stride = step.run ? cat.dash : cat.leap;
            const gait = stride(step.time, step.span, from, to, size, top, cat.arrived(to, size), 0.045);
            const { progress, rise, pose } = gait;
            // 光标仍向前走时也要能落稳。触地后才沿着行追，不让下一包字把猫拽回半空。
            if (progress === 1) step.target = to;
            anchor = a.point = {
                x: from.x + (to.x - from.x) * progress,
                y: from.y + (to.y - from.y) * progress - rise,
            };
            cat.render('life', a.point, size, {
                move: step.run ? 'dash' : 'hop', mirror: step.mirror, time: step.time, step: pose, stride: gait, dot: mark(a.point),
            });
            if (pose === 'watch' && cat.pose() === 'watch') a.pageJump = null;
        }
        if (!writing || (!step.line && step.time == null)) a.time = 0;
        wake();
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

    function readingSpot({ home, ledge }) {
        return { ...home, x: clamp(home.x, ledge.min, ledge.max), y: ledge.y };
    }
    function station(map, a) {
        if (!a?.job || a.phase === 'home' || a.phase === 'reading') return map.home;
        if (a.phase === 'approach' || a.phase === 'send' || a.phase === 'dice') {
            if (a.task.kind === 'send') return map.work;
            const side = map.track[a.dieSide || 'cat'];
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
        if (!catFrame(now)) return wake();
        if (drag && !action?.airborne) return inHand(now);
        const a = action;
        const map = scene();
        const { home, top, desk } = map;
        const track = map.track;
        if (!a) return rest();
        const elapsed = clamp(now - (a.last ?? now), 0, 50);
        let dt = elapsed;
        a.last = now;
        if (!a.job) {
            a.time += dt;
            return leisure(a, map, now, dt);
        }
        if (a.onLand && !midStep(a)) return finishLanding(a);
        const { job } = a;
        // 系统减少动态时不出发。中途改为栏边看，等爪子落地再离开文字。
        if (!pending && stay() && a.phase === 'write' && !midStep(a)) change('reading');
        if (!pending && reduced.matches && !midStep(a) && !['reading','home','oops'].includes(a.phase)) {
            cat.hideDie();
            change('reading');
        }
        if (a.phase === 'reading') {
            if (pending) return start(pending);
            if (job.done || job.failed) {
                if (!cat.tracksCursor || reduced.matches) return reset(true, false, 'worked');
                // 不能带着揣手的姿势平移到高处睡窝。沿用正常收工的起身、转向和落地。
                a.point = cat.point() || a.point;
                a.keepHome = true;
                change('home');
                return wake();
            }
            if (!stay() && job.first) {
                a.keepHome = false;
                change('write');
                return wake();
            }
            // 安静等待时由耳朵和眨眼计时器接管。
            const at = reduced.matches ? map.visiblePoint(a.readAt || home) : readingSpot(map);
            anchor = a.point = at;
            cat.render('awake', at, home.size, { pose: 'loaf', idleMode: 'quiet', mirror: cat.facing?.() });
            a.last = null;
            return;
        }
        // 停止生成和重抽都要先落脚。按本帧推进前的状态判断，着地这一帧也要画完。
        const landing = !!a.onLand || (job.failed && !pending && a.phase !== 'home' && midStep(a));
        const point = station(map, a);
        const size = point.size;
        if (pending) {
            if (pending.failed) {
                pending = null;
                delete host.dataset.busy;
                cat.hurry?.(false);
                cat.hideDie();
                a.point = anchor;
                change('oops');
            } else if (a.dizzy !== undefined) {
                const time = (now - a.dizzy) / 1000;
                if (time >= 0.54) return start(pending);
                cat.render('life', anchor || home, size, { move: 'dizzy', time, mirror: a.dizzyFacing });
                return wake();
            } else {
                const budget = pending.first ? 210 : 440;
                if (now - a.rushing >= budget) return start(pending);
                // 还没出发就换了工作，不能为快放旧动作再起跳一次。
                if (cat.tracksCursor && (['approach', 'send', 'dice', 'transfer', 'perch', 'home', 'punch'].includes(a.phase) ||
                    (a.phase === 'write' && a.pageJump !== null)))
                    return start(pending);
                if (cat.tracksCursor && a.phase === 'seal') {
                    // 印子在脚下，快放四倍会把收脚变成滑行。保持步速，只把旧印淡去。
                    if (!a.prepared) return start(pending);
                    a.fade = clamp((now - a.rushing) / 210);
                } else dt *= 4.6;
            }
        }
        // 首字先到时压缩开场，把时间留给打孔和写字。
        if (!pending && job.first && ['approach', 'send', 'dice', 'transfer'].includes(a.phase)) dt *= 1.85;
        a.time += dt;
        if (!pending && !landing && job.failed && !['oops', 'home'].includes(a.phase)) {
            a.point = cat.point?.() || a.point || home;
            cat.hideDie();
            change('oops');
        }
        // 换工作台时先就位再开动道具，不能让加速的首字吞掉出爪。
        if (cat.prepare && !pending && !a.prepared) {
            if (a.phase === 'send' && preparing(a, a.point, size, false)) return;
            if (a.phase === 'dice' && preparing(a, track.cat, size, track.direction > 0, 'watch')) return;
            if (a.phase === 'punch' && preparing(a, desk, size, false, 'coil')) return;
            if ((a.phase === 'write' || a.phase === 'seal') && reachPage(a, desk, size, top, dt)) return;
        }
        const fly = (target, duration, next) => {
            a.from ??= home;
            const along = a.from.x >= target.left && a.from.x <= target.right;
            const near = along && Math.abs(a.from.y - target.y) < size * 0.25 &&
                Math.abs(a.from.x - target.x) < size * 2.5;
            const across = Math.abs(a.from.x - target.x) / size;
            const dash = near && cat.dash?.needed(across);
            const mirror = near && across >= 0.15 ? target.x < a.from.x : cat.facing?.();
            if (!pending && preparing(a, a.from, size, mirror, near && !dash ? 'stand0' : 'coil'))
                return;
            // 首字加速不能缩短猫收成球、展开与站稳所需的实际时间。
            let u = clamp(a.time / duration);
            if (cat.arrived && !pending) {
                const widths = distance(a.from, target) / size;
                const minimum = !near ? Math.max(500, 300 + 62 * widths)
                    : dash ? cat.dash.duration(across) * 1000
                    : across < 0.15 ? 270 : 230 + cat.gait.steps(across) * 52;
                u = a.travel = Math.min(u, a.travel + elapsed / minimum);
            }
            a.point = cat.flight(a.from, target, u, size, top, along);
            if (u === 1 && (!cat.arrived || pending || cat.arrived(target, size))) {
                // 落地后一帧交接。这里不能先进入旧工作的打孔、探头或休息。
                if (landing) {
                    a.travel = 0;
                    return;
                }
                a.from = null;
                if (next) change(next);
                else if (!pending && a.peekAt != null) {
                    // 收纸、转身、返回可能比 3.2 秒还长。空闲时限只管看多久，
                    // 落稳后至少要有一次真正的探头。换工作、换聊天或隐藏都会清掉这次请求。
                    clear();
                    delete host.dataset.busy;
                    anchor = target;
                    play('peek', { key: a.peekAt });
                } else if (!pending) reset(true, false, 'worked');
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
                a.platform = map.work;
                if (landing) {
                    putAway(a, map.work, size, elapsed);
                    break;
                }
                if (cat.pose && !pending) {
                    const reach = 1690 * 1.2 / 4.9;
                    const contact = 1690 * 1.45 / 4.9;
                    if (!a.raised && a.time >= reach) {
                        a.time = reach;
                        a.raised = cat.pose() === 'raise';
                    } else if (!a.tapped && a.time >= contact) {
                        a.time = contact;
                        a.tapped = cat.pose() === 'tap';
                    }
                }
                a.leverTime = 4.9 * clamp(a.time / 1690);
                a.point = cat.render('send', map.work, size, { time: a.leverTime }) ?? map.work;
                if (a.time >= 1690) change('transfer');
                break;
            case 'dice':
                if (landing && !a.crossing) {
                    putDownDie(a, track, size, top, elapsed);
                    break;
                }
                if (a.time >= a.stops[0]) {
                    a.time = a.stops[0];
                    if (a.time !== 620 || !cat.pose || pending || cat.pose() === 'swat') a.stops.shift();
                }
                // 快回时，骰子停稳后剩下的时间可能还不够猫把尾巴竖起来。
                // 只停在六点已经朝上的一刻，保留随后原有的展示和淡出时间。
                if (cat.pose && !pending && a.motion.n === 6 && !a.raised && a.time >= 621 + a.motion.duration) {
                    a.time = 621 + a.motion.duration;
                    a.raised = cat.pose() === 'alert';
                }
                a.point = cat.roll(track, a.motion, a.time, size, top, dark);
                a.dieSide = a.point === track.other ? 'other' : 'cat';
                // 骰子弹回第二次，猫会卷成球横穿。必须在另一端展开以后再响应。
                a.crossing = cat.arrived && a.motion.double && a.point !== track.cat && !cat.arrived(track.other, size);
                if (cat.tracksCursor) {
                    a.dieTime = a.time;
                    a.platform = a.crossing ? null : cat.dieBase(track, a.dieSide, a.time, size);
                }
                if (a.time >= 620 + a.motion.duration + 410) change('transfer');
                break;
            case 'perch':
                fly(readingSpot(map), 490, 'reading');
                break;
            case 'transfer':
                a.from ??= a.point;
                cat.hideDie();
                fly(desk, 470, 'punch');
                break;
            case 'punch':
            case 'write': {
                if (a.phase === 'punch') a.platform = desk;
                a.point = desk;
                const advance = a.phase === 'punch' ? punch : cat.tracksCursor ? followCursor : write;
                if (!advance(a, desk, size, dt, landing) && !pending && !landing) {
                    anchor = desk;
                    a.last = null;
                    return;
                }
                break;
            }
            case 'seal':
                if (cat.tracksCursor) a.platform ??= desk;
                a.point = cat.render('seal', a.platform || desk, size, {
                    seal: a.time / 1000, fade: a.fade,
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
        if (action?.job || action?.onLand?.job) {
            ui.status(false, temp);
            ui.waitForRest();
            return;
        }
        const returning = placing || (command === 'clear' && !action && !drag);
        const from = returning && cat.leap ? cat.point() : null;
        if (command === 'save' || command === 'clear') layout.stay(null);
        if (command === 'clear') {
            delete settings.home;
            measure('settings', () => ctx.saveSettingsDebounced());
        }
        placing = command === 'toggle' && !placing;
        host.toggleAttribute('data-placing', placing);
        ui.status(placing, temp);
        if (placing) {
            clear();
            sleeping = false;
            rest();
        } else {
            gestures.cancel();
            drag = null;
            layout.invalidate();
            rhythm.touch();
            // 取消选窝或重置旧窝时，从最后画出的地方起步，不能躺着滑回去。
            if (from) {
                const { home } = scene();
                const widths = distance(from, home) / home.size;
                if (widths > 0.25) {
                    const level = Math.abs(from.y - home.y) < home.size * 0.25;
                    const duration = level ? Math.max(0.93, widths * 0.25) : cat.leap.duration(widths);
                    return play(level ? 'walk' : 'hop', { from, duration });
                }
            }
            rhythm.schedule();
            relocate();
        }
    }
    document.addEventListener('keydown', (event) => {
        if (placing && event.key === 'Escape') place('cancel');
    });
    const affection = createAffection(temper);
    const leaveHand = watchHand(host, () => {
        if (!cat.attend || !anchor?.size || action || drag || placing || settling || sleeping || !enabled() ||
            gestures.pressed() || settings.idleMode === 'quiet' || reduced.matches || dialogOpen())
            return null;
        return anchor;
    }, hand => cat.attend?.(hand), (dx, mood) => {
        visitAt = visitTime();
        rhythm.touch();
        stepClose(dx - Math.sign(dx) * .37, 'nuzzle', false, mood);
    }, temper.hand, dx => {
        if (!affection.reach()) return;
        rhythm.touch();
        play('askHand', { entry: 'sit', mirror: dx < 0 });
    });
    let taps = [], grumpyUntil = 0, answerAt = 0;
    const voice = document.createElement('span');
    voice.setAttribute('aria-hidden','true');
    voice.style.cssText = 'position:absolute;pointer-events:none;padding:2px 7px;border:1px solid #895944;' +
        'font:600 12px/16px system-ui;border-radius:48% 52% 48% 30%;background:#fff8eb;color:#633e32;opacity:0';
    voice.textContent = '喵';
    button.append(voice);
    function petTap(event) {
        const now = performance.now();
        rhythm.touch();
        if (sleeping) {
            taps = [now];
            return play('poke', { mirror: sleepMirror });
        }
        if (!cat.tracksCursor) {
            if (now < grumpyUntil) {
                grumpyUntil = now + 3800;
                return play('away');
            }
            taps = taps.filter(time => now-time <= 3000);
            taps.push(now);
            if (taps.length < 4) return play('meow');
            taps = [];
            grumpyUntil = now + 3100;
            return play('angry');
        }
        const rect = button.getBoundingClientRect();
        const facing = cat.facing() ? -1 : 1;
        const gaze = event ? clamp(((event.clientX - rect.left) / rect.width - .5) * 3 * facing, -1, 1) : 0;
        const gazeY = event ? clamp(((event.clientY - rect.top) / rect.height - .5) * 3, -1, 1) : 0;
        const choice = affection.tap(now - (taps.at(-1) ?? -Infinity),
            now >= answerAt && !reduced.matches && settings.idleMode !== 'quiet');
        taps = [now];
        if (choice === 'leave') {
            const dir = Math.abs(gaze) > .12 ? -Math.sign(gaze)*facing : -facing;
            return stepClose(.56*dir, 'tapBack');
        }
        if (choice === 'slap') return play('slap', { entry: 'flat' });
        if (choice === 'answer') {
            answerAt = now + 12000;
            voice.style.left = (facing < 0 ? 7 : 69) + '%';
            voice.style.top = rect.top < 32 ? '0' : '-24px';
            voice.animate([{opacity:0,transform:'translateY(4px)'},{opacity:1,offset:.24},
                {opacity:1,offset:.65},{opacity:0,transform:'translateY(-4px)'}], {duration:790,delay:160});
        }
        const mood = choice === 'bunt' ? 2 : choice === 'ear' ? 3 : 1;
        // 点一下或键盘叫它时才短暂正视。还在趴着就不为打个招呼专门站起来。
        const hello = mood===1 && pressedRest && ['sit','loaf'].includes(pressedRest) ? pressedRest : null;
        play('meow', { gaze, gazeY, mood, hello, entry:hello, duration: 1.3 + Math.random() * .3 });
    }
    // 借用行走的起停和转身，只走几掌远。栏边不能跨出台面，贴屏边时就地回应。
    function stepClose(widths, after, turnBack = false, mood) {
        const { home, ground, sill } = scene();
        const { x, y, size, left, right } = home;
        const bar = Math.abs(y - ground) < 1 && x >= sill.min && x <= sill.max;
        const pace = mood?.pace || 1;
        const afterExtra = { pace, duration: cat.durations[after] * pace };
        const min = bar ? sill.min : left + .56 * size, max = bar ? sill.max : right - .56 * size;
        let target = clamp(x + widths * size, min, max);
        if (after === 'tapBack' && Math.abs(target-x) < .3*size) {
            const other = clamp(x - widths * size, min, max);
            if (Math.abs(other-x) > Math.abs(target-x)) target = other;
        }
        const length = Math.abs(target - x) / size;
        if (length < .12 || settings.idleMode === 'quiet' || reduced.matches)
            return play(after, { ...afterExtra, mirror: widths < 0 });
        layout.stay({ x: target, y, ground: bar });
        play('walk', { from: home, after, afterExtra, afterMirror: turnBack ? widths > 0 : undefined,
            duration: .31 + pace * cat.gait.steps(length) / 15 });
    }
    function putDown(grip) {
        const { point, size, map } = grip;
        if (!grip.cancelled) layout.stay(point);
        const to = scene().home;
        const drop = cat.tracksCursor ? grip.drop : Math.min(size * 0.23, Math.max(0, to.y - map.top - size * 0.9));
        const toward = Math.sign(grip.origin.x - point.x) || (grip.mirror ? -1 : 1);
        const landingMood = cat.tracksCursor && !grip.cancelled && !reduced.matches
            ? temper.drop(grip.seconds ?? grip.elapsed, distance(grip.origin, point) / size)
            : null;
        if (grip.stayOnLanding && landingMood) landingMood.reaction = 'stay';
        play('land', { drop, heldTime: grip.elapsed, landingMood, toward });
    }
    function returnGrip(grip) {
        const { home, top } = scene();
        drag = grip;
        drag.point = home;
        drag.drop = clamp(home.y - top - home.size * 0.92, 0, home.size * 0.18);
        drag.cancelled = drag.released = true;
        wake();
    }
    function inHand(now) {
        const { point, size, mode, start } = drag;
        if (mode === 'lift' && preparing(drag, drag.origin, size, drag.mirror, 'rise')) return;
        const time = Math.max(0, (now - start) / 1000);
        drag.elapsed = time;
        drag.stroke += (drag.lean - drag.stroke) * 0.28;
        const stroke = drag.stroke * (drag.mirror ? -1 : 1);
        let petting;
        if (mode === 'rub' && cat.tracksCursor) petting = affection.stroke(drag, time, stroke);
        else drag.belly = mode === 'rub' && drag.turns >= 2 ? ease((time - 1.82) / 0.44) : 0;
        const held = mode === 'lift' && cat.tracksCursor;
        const lifted = held ? { x: point.x, y: point.y - drag.drop } : point;
        cat.render('life', lifted, size, {
            move: mode === 'place' ? 'awake' : mode, mirror: drag.mirror, time, stroke, petting, belly: drag.belly,
        });
        clickable(point, size);
        // 抬指可能比猫起身还快。等后爪真正离地、身体到达手指松开的位置再落下。
        if (drag.released && cat.arrived(lifted, size) && cat.pose().startsWith('held')) {
            const grip = drag;
            drag = null;
            return putDown(grip);
        }
        if (mode !== 'place') wake();
    }
    let caughtAt = null, onBelly = false, atX = 0, pressedRest;
    const gestures = bindGestures(button, {
        start(event) {
            visitAt = visitTime();
            pressedRest = cat.perch?.();
            onBelly = cat.tracksCursor && /^belly/.test(cat.pose());
            const rect = button.getBoundingClientRect();
            atX = event ? ((event.clientX-rect.left) / rect.width - .5) * (cat.facing?.() ? -1 : 1) : 0;
            caughtAt = action?.airborne ? cat.point() : null;
            if (caughtAt) {
                action.onLand = {};
                return false;
            }
            const wasAsleep = sleeping || action?.move === 'doze';
            if (action?.move === 'doze') sleepMirror = !!action.mirror;
            const landing = action?.support != null;
            const at = stoppingPoint();
            if (at && (action?.from || (cat.tracksCursor && (action || drag?.released)))) layout.stay(at);
            clear();
            if (landing) {
                anchor = at;
                cat.prepare(at, scene().home.size, cat.facing(), 'watch');
            }
            sleeping = wasAsleep;
            return placing;
        },
        open() {
            if (!sleeping && !action) rhythm.schedule();
            rest();
            openStats();
        },
        move(mode, dx, dy) {
            if (!drag) {
                const map = scene();
                const { home, view } = map;
                sleeping = false;
                taps = [];
                grumpyUntil = 0;
                drag = {
                    map, view, size: home.size, origin: home, point: home, mode, mirror: cat.facing?.(),
                    atX, bellyTouch: onBelly && Math.abs(atX) < .26, movedAt: 0,
                    start: performance.now(), stroke: 0, lean: 0, turns: 0, direction: 0, extreme: 0,
                };
                if (!action?.airborne) phase(mode);
            }
            if (drag.mode === 'rub' && mode === 'lift') {
                drag.mode = 'lift';
                drag.start = performance.now();
                if (!action?.airborne) phase(mode);
            }
            const { origin, size, view } = drag;
            if (mode === 'rub') {
                const delta = dx - drag.extreme;
                if (Math.abs(delta) >= 6) {
                    if (drag.direction && drag.direction !== Math.sign(delta)) drag.turns++;
                    drag.direction = Math.sign(delta);
                    drag.extreme = dx;
                    drag.movedAt = (performance.now()-drag.start)/1000;
                }
                drag.lean = clamp(dx / (size * 0.32), -1, 1);
            } else {
                const base = caughtAt || origin;
                anchor = drag.point = drag.map.visiblePoint({ x: base.x + dx, y: base.y + dy });
                drag.drop = Math.min(size * 0.18, Math.max(0, drag.point.y - view.top - size * 0.92));
            }
            wake();
        },
        end(mode, clean, event) {
            const grip = drag;
            drag = null;
            if (placing) {
                if (!clean || !grip || distance(grip.origin, grip.point) < 4) return place('cancel');
                const { view, point } = grip;
                settings.home = {
                    x: (point.x - view.left) / (view.right - view.left),
                    y: (point.y - view.top) / (view.bottom - view.top),
                };
                measure('settings', () => ctx.saveSettingsDebounced());
                return place('save');
            }
            if (!clean || mode === 'cancel') {
                if (action?.airborne) return wake();
                // 系统收回触摸或窗口失焦。已经拎起来的猫先送回原处，再落地。
                // 一次取消不记新窝，也不打断原来在输入栏上跟随布局的规则。
                if (mode === 'lift' && grip?.prepared && cat.arrived) return returnGrip(grip);
                anchor = null;
                if (!sleeping) rhythm.schedule();
                rest();
                return;
            }
            if (mode === 'tap') {
                if (onBelly && event && Math.abs(atX) < .26) {
                    rhythm.touch();
                    const response = affection.belly(atX);
                    const extra = { belly: 1, elapsed: 3, stroke: 0, duration: 1.32 };
                    if (response === 'guard') return play('guard', { entry: 'bellyFold' });
                    if (response === 'nibble')
                        return play('nibble', { after: 'rubback', afterExtra: extra, afterMirror: cat.facing() });
                    return play('rubback', extra);
                }
                return petTap(event);
            }
            rhythm.touch();
            if (mode === 'rub') {
                const { elapsed = 0, stroke, belly = 0 } = grip;
                // 在落地前已经摸完了，仍要闭眼回应一下，不能只演收尾。
                if (caughtAt && elapsed < 0.18) return play('rub', { duration: 0.48 });
                if (grip.contact === 'guard') return play('guard');
                const offer = cat.tracksCursor && affection.offer(grip);
                if (offer) return play(offer, { entry: 'purr' });
                return play('rubback', { elapsed, stroke: stroke * (grip.mirror ? -1 : 1), belly, duration: cat.tracksCursor && belly ? 1.32 : 0.64 });
            }
            if (mode === 'lift' && cat.arrived) {
                grip.seconds = (performance.now() - grip.start) / 1000;
                drag = grip;
                drag.released = true;
                return wake();
            }
            putDown(grip);
        },
    });
    document.addEventListener(
        'input',
        (event) => {
            if (event.target?.id !== 'send_textarea') return;
            // 收纸和回窝时已经可以打下一句了。只暂留最后一次事件的时间，随任务一起清掉。
            if (cat.tracksCursor && action?.job && !pending && ['seal', 'home'].includes(action.phase)) {
                action.peekAt = performance.now();
                return;
            }
            play('peek');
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
                else if (!action && !settling) rhythm.schedule();
            }
            if (skin !== settings.skin) {
                skin = settings.skin;
                syncPanels();
                if (cat.recolor?.(skin)) {
                    syncProbe();
                    labelButton();
                    return;
                }
                cat.pause?.();
                cat = selectSkin();
                syncProbe();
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
        { ...stats, open: openStats },
    );
    ui.motion(reduced.matches);
    reduced.addEventListener('change', () => {
        ui.motion(reduced.matches);
        if (action?.job) wake();
    });
    function changeChat() {
        if (!cat.tracksCursor || !enabled()) return reset();
        layout.invalidate();
        if (placing && drag) return place('cancel');
        // 松开了就让它在已选的位置落下。还拎在手里，按取消触摸的路线送回原处。
        if (drag?.mode === 'lift' && !action?.airborne) {
            gestures.cancel();
            if (drag.released) {
                // 松手已选好落点，切聊天后只在原地收势，不再往旧手势的方向走。
                drag.stayOnLanding = true;
                return wake();
            }
            if (drag.prepared) return returnGrip(drag);
        }
        if (!action) return reset();
        // 界面解锁常比动画收完早。取消旧的待办，但要先放回拉杆、跳下台或落稳。
        // 若刚切过去就发送，begin 会用这次新工作接替回窝。
        if (action.job) {
            pending = null;
            burst = 0;
            lastRequest = -Infinity;
            delete action.peekAt;
            delete action.dizzy;
            delete host.dataset.busy;
            cat.hurry?.(false);
            action.onLand = action.phase === 'home' ? null : { back: true };
            return wake();
        }
        if (action.move === 'land') {
            if (action.landingMood) action.landingMood.reaction = 'stay';
            return wake();
        }
        if (action.move === 'peek' && action.approached) {
            action.withdrawing = true;
            return wake();
        }
        if (action.airborne || action.from || (action.move === 'peek' && action.progress)) {
            gestures.cancel();
            drag = null;
            action.onLand = {};
            return wake();
        }
        if (action.playAt) restByBall(action);
        reset();
    }
    bindEvents(ctx, settings, begin, wake, changeChat, ui.showCount);
    // 无需桌宠干活的新消息也能听见。正在追光标时，等收工后再抬头。
    ctx.eventSource.on(ctx.eventTypes.MESSAGE_RECEIVED, (_id, type) => {
        if (!action && !sleeping && !drag && !placing && enabled() && type !== 'first_message')
            noticeMessage();
    });
    let previousView;
    function shiftTogether(from, to) {
        const at = cat.point();
        if (!at || (from.x === to.x && from.y === to.y && from.size === to.size)) return;
        const scale = to.size / from.size;
        cat.rebase(at, {
            x: to.x + (at.x - from.x) * scale,
            y: to.y + (at.y - from.y) * scale,
        });
    }
    function reposition(viewChanged = false) {
        if (!enabled()) return;
        const map = scene();
        const view = map.view;
        const resized = !previousView || previousView.size !== map.home.size ||
            Object.keys(view).some(key => view[key] !== previousView[key]);
        previousView = { ...view, size: map.home.size };
        // 正踩着打孔器或拍着拉杆时，整套道具一起换坐标系。只裁脚底会把台子挪到猫头顶。
        // 留印时不追着聊天滚动，只在视口或猫的尺寸改变时带上脚印。
        if (action?.platform && cat.rebase && (resized || action.phase !== 'seal')) {
            const from = action.platform;
            const to = action.phase === 'seal' ? map.stampAt(from)
                : action.phase === 'dice' ? cat.dieBase(map.track, action.dieSide,
                    action.motion.close?.time ?? action.dieTime, map.home.size, action.motion.close)
                : action.phase === 'send' ? map.work : map.desk;
            shiftTogether(from, to);
            action.platform = to;
        }
        if (resized && action?.phase === 'write' && action.pageJump === null && action.trail) {
            // 已经瞄准后转屏，旧坐标会让光点跨过猫背。保留这一扑的朝向和爪距再接新行。
            const from = { ...action.watch, ...action.trail };
            action.watch = map.watchAt(from);
            shiftTogether(from, action.watch);
            action.trail = null;
        }
        if (action?.phase === 'reading' && cat.rebase && action.point) {
            // 揣好爪后，键盘和 MovingUI 搬动的是整块支撑面。跟栏一起走，保留眨眼和转耳的进度。
            const from = action.point;
            const to = reduced.matches ? map.visiblePoint(action.readAt || map.home) : readingSpot(map);
            if (cat.arrived(from, from.size || map.home.size)) {
                cat.rebase(from, to);
                action.point = anchor = to;
            }
        }
        if (!action && !drag && anchor && cat.rebase) {
            // 已经踩在栏边才跟着栏一起挪。还在追落点时不能叠加整个目标的位移。
            const at = cat.point();
            if (at && cat.arrived(anchor, anchor.size)) cat.rebase(anchor, map.home);
            else if (at) cat.rebase(at, map.visiblePoint(at));
        }
        if (resized && (drag || action) && action?.move !== 'peek') {
            const at = cat.point?.();
            // 追球这一帧会连脚底和球场一起换位置，不能先把旧脚底裁到屏内，再加一次位移。
            if (at && !action?.playAt) cat.rebase(at, map.visiblePoint(at));
            if (drag) {
                drag.map = map;
                drag.view = map.view;
                drag.size = map.home.size;
                drag.point = map.visiblePoint(drag.point);
                drag.origin = map.visiblePoint(drag.origin);
                drag.drop = clamp(drag.point.y - map.top - drag.size * 0.92, 0, drag.size * 0.18);
                wake();
            } else {
                for (const key of ['from', 'point', 'trail', 'watch']) {
                    if (action[key]) action[key] = map.visiblePoint(action[key]);
                }
                if (action.pageJump) {
                    action.pageJump.from = map.visiblePoint(action.pageJump.from);
                    delete action.pageJump.target;
                }
            }
        }
        syncPanels();
        dark = isDark(map.chat || document.body);
        host.toggleAttribute('data-dark', dark);
        // 动作中也和窗口一起挪。撤下上一帧约好的回调，当前画面沿用动作进度和脚底。
        if (viewChanged && resized && (action || drag)) {
            cancelAnimationFrame(frameId);
            return frame(performance.now());
        }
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
    function syncProbe() {
        nextFrame = 0;
        const freeze = skin === 'ragdoll' && probe.flags.pause;
        if (freeze === paused) return;
        paused = freeze;
        host.toggleAttribute('data-probe-paused', paused);
        button.disabled = paused;
        if (paused) {
            // 保留刚画出的姿势、工作和道具，也不切换宿主滤镜。计数仍走原来的事件。
            stopMotion();
            drag = null;
        } else if (visible()) {
            if (!action) return reset(false);
            action.last = null;
            layout.invalidate();
            reposition();
        }
    }
    // 小检查和单文件预览共用正常的选位、打断和作息逻辑。
    function tryMove(move) {
        const sample = cat.sample?.(move);
        const free = move === 'noticeButterfly';
        if (free) move = 'butterfly';
        if ((!sample && !cat.entry?.(move) && !['walk', 'dash', 'ledge', 'chase', 'doze'].includes(move)) || action?.job || drag || placing || !enabled())
            return;
        rhythm.touch();
        sleeping = false;
        play(move, { scripted: !free, ...sample?.cue });
    }
    probe.catChanged = syncProbe;
    probe.walk = () => {
        if (skin !== 'ragdoll' || !enabled() || action?.job || action?.onLand?.job ||
            drag || placing || gestures.pressed()) return false;
        if (action?.move !== 'walk' && action?.move !== 'hop') tryMove('walk');
        return true;
    };
    reset(true, true);
    reposition();
    return tryMove;
}
