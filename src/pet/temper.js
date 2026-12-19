import { clamp } from './motion.js';

const initial = { energy:75, curiosity:55, excitement:10, patience:85, sleepiness:20 };
const limit = x => clamp(x, 0, 100);

// 一个挂载实例一只猫。所有时间都按上次事件结算，读数频率不会改变结果。
export function wingStimulus(familiar) {
    return {curiosity:12-22*familiar,excitement:24-16*familiar};
}
export function createTemper(now = () => performance.now(), draw = () => Math.random()) {
    let last = now(), mode = 'sit', lastHand = -Infinity, lastWing = -Infinity;
    let shyUntil = 0, missed = -Infinity, caught = -Infinity, repeats = 0;
    const values = { ...initial };
    function settle(v=values) {
        const time = now();
        const seconds = Math.max(0,time-last) / 1000;
        if (v===values) last = time;
        if (!seconds) return;
        const rest = { sit:8, lie:4, sleep:2 }[mode];
        if (rest) {
            v.energy = limit(v.energy + seconds / rest);
            v.sleepiness = limit(v.sleepiness + (mode === 'sleep' ? -seconds / 1.5 : seconds / 5));
        }
        v.curiosity = 55 + (v.curiosity - 55) * 2 ** (-seconds/90);
        v.excitement *= 2 ** (-seconds/10);
        if (mode !== 'hand') v.patience = limit(v.patience + seconds / 4);
    }
    function read() {
        // 滑条每次刷新只投影到现在。这样看概率的次数连浮点舍入也不会影响。
        const view={...values};
        settle(view);
        return view;
    }
    function add(delta) {
        settle();
        for (const key in initial) if (Number.isFinite(delta[key])) values[key] = limit(values[key] + delta[key]);
    }
    function set(next) {
        settle();
        for (const key in initial) if (Number.isFinite(next[key])) values[key] = limit(next[key]);
    }
    function activity(next) {
        if (next === mode) return;
        settle();
        mode = next;
    }
    function memory() {
        const t = now();
        return {
            missed: clamp(1-(t-missed)/12000),
            caught: clamp(1-(t-caught)/18000),
            familiar: clamp(repeats * .22 * clamp(1-(t-lastWing)/60000)),
        };
    }
    function wings() {
        const { familiar } = memory();
        repeats = now()-lastWing < 60000 ? Math.min(4,repeats+1) : 1;
        lastWing = now();
        activity('busy');
        add(wingStimulus(familiar));
        return familiar;
    }
    function result(hit) {
        if (hit) { caught = now(); missed = -Infinity; }
        else { missed = now(); caught = -Infinity; }
    }
    function impulse(interest) {
        const intensity = clamp(.0037 * values.energy + .0034 * values.excitement + .29 * interest);
        return { pace:1.48 - .87*intensity, reach:.52 + .57*intensity };
    }
    function hand(x,y,touch) {
        const time = now();
        const familiar = Math.exp(-(time-lastHand)/7400);
        lastHand = time;
        const close = clamp(1.34-Math.hypot(x,y));
        add({ excitement:23*(1-familiar)+9*close });
        const interest = clamp(values.curiosity/100 + .18*close + .0021*values.excitement - .52*familiar);
        add({ curiosity:7-19*familiar });
        const mood = impulse(interest);
        const choice = draw();
        const attention = interest + .0028*values.patience - .88*choice;
        return {
            ...mood,
            level: attention < -.28 ? 0 : attention < -.04 ? 1 : attention < .19 ? 2 : 3,
            approach: time >= shyUntil && attention > .44 && values.patience >= 60 && values.energy >= 20,
            ear: (61 + 49*choice)*mood.pace,
            head: (148 + 470*choice**3)*mood.pace,
            wait: (touch ? 550 : 910)*mood.pace + 1150*choice**2,
            linger: 330 + 1460*interest*(1-choice),
        };
    }
    function drop(seconds, widths) {
        if (seconds > 3) shyUntil = now() + 5000;
        const strain = clamp((seconds-.6)/3.3 + Math.min(widths,3)*.075);
        const displaced = clamp(widths/2.2);
        add({ patience:seconds>3 ? -15 : -3, excitement:12+44*strain+20*displaced,
            curiosity:14*displaced-25*strain, energy:-1 });
        const { curiosity, patience } = values;
        const choice = draw();
        const mood = impulse(curiosity/100 + .3*(1-patience/100));
        const cross = patience < 25 || seconds >= 3.6 || (patience < 45 && choice > .55);
        const friendly = !cross && patience>=65 && choice < .0047*patience;
        const shake = Math.abs(choice-.45) + .18*strain + .12*displaced > .39;
        const reaction = cross ? 'sulk' : friendly ? 'nuzzle' : choice > .82-.2*displaced ? 'wash' : 'stay';
        return {
            ...mood, reaction, shake,
            pause: (cross ? 490 : 475 + 1960 * (1-Math.abs(2*choice-1))**2) * mood.pace,
            glance: (cross ? 160 : 380 + curiosity*19.2*(1-choice)) * mood.pace,
        };
    }
    return { read, add, set, activity, hand, drop, wings, memory, result };
}
