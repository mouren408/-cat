import { later } from '../probe/timing.js';
// 只约下一件事。长毛猫出门会顺便做一两件小事，歇脚期间不轮询。
export function createRhythm(play, settings = {}, refresh = () => {}) {
    const between = (a, b) => 1000 * (a + Math.random() * (b - a));
    const longhair = () => settings.skin !== 'dango';
    const rare = () => settings.idleMode === 'rare';
    const quiet = () => settings.idleMode === 'quiet';
    const interval = (a, b, c, d) => rare() ? between(c, d) : between(a, b);
    const periods = {
        walk: [30, 60, 60, 120],
        ledge: [120, 300, 300, 600],
        look: [30, 70, 60, 180],
        wash: [180, 360, 360, 720],
        play: [120, 240, 240, 480],
        scene: [150, 270, 360, 600],
    };
    const perches = ['sit', 'loaf', 'chin', 'sideRest'];
    let timer, napUntil = 0, sleepAt, mode, due, restPose = 'sit', lastMove = '', nextTrip = 'walk';
    function stop() {
        clearTimeout(timer);
    }
    function after(ms, run) {
        stop();
        timer = later(run, Math.max(0, Math.ceil(ms)));
    }
    function bedTime() {
        return Date.now() + (longhair() ? interval(180, 360, 120, 240) : 90000);
    }
    function touch() {
        stop();
        sleepAt = bedTime();
        napUntil = 0;
    }
    function nap(wake) {
        napUntil ||= Date.now() + between(180, 600);
        // 团睡不吞掉整轮玩耍。预留伸腰时间，安静档和团子仍可一觉睡足。
        if (longhair() && !quiet() && due?.play)
            napUntil = Math.min(napUntil, Math.max(Date.now(),due.play - 8000));
        after(napUntil - Date.now(), () => {
            touch();
            wake();
        });
    }
    function asleep() {
        if (napUntil && Date.now() >= napUntil) touch();
        return !!napUntil || Date.now() >= sleepAt;
    }
    function postpone(key) {
        due[key] = Date.now() + interval(...periods[key]);
    }
    function shiftRest() {
        restPose = perches[(perches.indexOf(restPose) + 1) % perches.length];
    }
    // 玩耍与散步共用一个定时器。这里只选玩法，见到蝴蝶再决定是否追逐。
    const toys = ['butterfly','leaf','sunspot','cricket','chase','tailGame'];
    let lastToy;
    function playTime() {
        const options = toys.filter(name => name !== lastToy);
        lastToy = options[Math.floor(Math.random()*options.length)];
        postpone('play');
        if (sleepAt - Date.now() < 30000) sleepAt = bedTime();
        return play(lastToy);
    }
    // 盯飞蛾和踩垫仍是散步后的收尾动作。
    const extras = ['moth', 'nesting'];
    let previous;
    function pickScene() {
        const available = extras.filter(name => name !== previous);
        previous = available[Math.floor(Math.random() * available.length)];
        return previous;
    }
    function outing() {
        if (!quiet() && Date.now() >= due.play) return playTime();
        if (quiet() || Date.now() >= sleepAt) return play('doze');
        const ready = (key) => Date.now() >= due[key];
        const take = (key) => {
            postpone(key);
            return key;
        };
        const trip = [take('walk')];
        if (ready('ledge')) trip.push(take('ledge'));
        // 不积压欠下的表演。一次散步最多三段，最后在新位置歇脚。
        const next = ['wash', 'look', 'scene'].filter(ready).sort((a, b) => due[a] - due[b]);
        const last = next.length ? take(next[0]) : 'sniff';
        trip.push(last === 'scene' ? pickScene() : last);
        // 从侧枕起来先舒展脊背再走。中途来活就直接取消剩下的行程。
        if (restPose === 'sideRest') play('stretch', { after: trip.shift(), trip });
        else play(trip.shift(), { trip });
    }
    function schedule(first = false, reason = '') {
        stop();
        if (!longhair()) return dango(first);
        const now = Date.now();
        if (!due || mode !== settings.idleMode || first) {
            mode = settings.idleMode;
            due = {};
            for (const key in periods) postpone(key);
            sleepAt = bedTime();
        }
        if (quiet()) {
            restPose = 'loaf';
            return after(sleepAt - now, () => play('doze'));
        }
        if (reason === 'woke' && Math.random() < 0.8) {
            restPose = 'loaf';
            return after(between(1, 3), () => play('stretch'));
        }
        // 从一趟散步到下一趟计时，中途可以在原地换一次姿势，不再一坐就是整段。
        const worked = reason === 'worked';
        const sleepy = worked && Math.random() < 0.32;
        // 工作期间错过的一轮就跳过，刚放下工具不急着扑出去。
        if (worked && due.play - now < 15000) postpone('play');
        if (sleepy) sleepAt = now + between(15, 29);
        if (first) {
            // 第一眼可以撞见它正把脸搁在爪上。坐姿还会细分成朝远看和偏着坐。
            const initial=Math.random();
            restPose=initial<.53?'sit':initial<.81?'loaf':'chin';
        }
        else if (reason === 'nesting') restPose = 'loaf';
        else if (reason === 'stretch' || reason === 'moth' || reason === 'tailGame' ||
            reason === 'butterfly' || reason === 'butterflyMiss') restPose = 'sit';
        else if (sleepy) restPose = 'loaf';
        else if (worked) restPose = perches[Math.floor(Math.random() * perches.length)];
        else if (reason) shiftRest();

        const pace = rare() ? 2 : 1;
        // 工作、睡眠打断的散步不追补。刚走完也要留足一段完整的歇脚时间。
        if (worked || due.walk - now < pace * 20000) postpone('walk');
        if (restPose === 'sideRest' && due.walk - now >= 40000 * pace)
            due.walk = now + between(30, 40) * pace;
        const walkAt = due.walk;
        const remaining = walkAt - now;
        // 即将开玩就留在原地，不让一次长散步或刚闭眼又起床挤过预约时间。
        const end = Math.min(due.play, walkAt + 20000 < due.play ? walkAt : Infinity,
            sleepAt + 28000 < due.play ? sleepAt : Infinity);
        if (remaining >= pace * 40000) {
            // 两段都至少 20 秒，留够 15 秒才值得另换一处落脚姿势。
            const split = between(20 * pace, remaining / 1000 - 20 * pace);
            if (now + split + 15000 <= end) return after(split, () => {
                if (Date.now() >= end) return outing();
                shiftRest();
                refresh();
                after(end - Date.now(), outing);
            });
        }
        after(end - now, outing);
    }
    // 团子沿用原有的节奏。
    function dango(first) {
        const rest = sleepAt - Date.now();
        const wait = quiet() ? rest : rare() ? between(36, 54) : first ? 4600 : between(13, 24);
        after(Math.min(wait, rest), () => {
            if (quiet() || Date.now() >= sleepAt) return play('doze');
            const next = ['lick', 'stretch', 'chase', 'wash', 'look', 'tidy'].filter((name) => name !== lastMove);
            if (first || rare() || (!['walk', 'ledge'].includes(lastMove) && Math.random() < 0.72)) {
                lastMove = nextTrip;
                nextTrip = nextTrip === 'walk' ? 'ledge' : 'walk';
            } else lastMove = next[Math.floor(Math.random() * next.length)];
            play(lastMove);
        });
    }
    touch();
    return { schedule, touch, stop, asleep, nap, after, pose: () => restPose };
}
