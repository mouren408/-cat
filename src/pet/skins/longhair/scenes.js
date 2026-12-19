import { games, game } from './play.js';
import { ease, mix } from '../../motion.js';

// 各段从稳定支撑位开始，最后一张直接留给作息。单位毫秒，左右对称播放。
export const scenes = {
    ...games,
    shake: [
        ['stand0', 120], ['shakeHead', 96], ['shakeRuff', 92], ['shakeBack', 97],
        ['shakeHip', 105], ['shakeTip', 145], ['stand0', 160], ['lookBack', 620],
    ],
    bristle: [['flat', 220], ['swish', 220], ['stand0', 165]],
    nuzzle: [
        ['stand0', 140], ['sniff', 205], ['nose', 300], ['sniff', 140], ['nose', 190],
        ['bunt', 380], ['purr', 145], ['cheek', 370], ['purr', 245], ['stand0', 420],
    ],
    quickWash: [
        ['stand0', 370], ['sit', 890], ['sitCup', 320], ['sitLick', 260],
        ['sitCup', 210], ['sitLick', 220], ['sitCup', 300], ['sit', 620],
    ],
    nibble: [
        ['bellyRest', 100], ['bellyCatch', 175], ['bellyNibble', 195],
        ['bellyCatch', 210], ['bellyRest', 510],
    ],
    tailGame: [
        ['sit', 250], ['sitFlick', 120], ['sitTip', 160], ['tailSpy', 400], ['tailCurl', 540],
        ['tailReady', 200], ['tailPin', 520], ['tailEscape', 170], ['tailPin', 340],
        ['tailEscape', 160], ['tailFree', 220], ['tailCurl', 460], ['tailSpy', 270],
        ['sitLower', 260], ['sit', 270], ['sitHalf', 240], ['sit', 350],
    ],
    nesting: [
        ['stand0', 170], ['sniff', 320], ['mat', 420], ['matLeft', 240], ['matPatL', 310],
        ['matRight', 220], ['matPatR', 340], ['matLeft', 190], ['matPatL', 250],
        ['matRight', 230], ['matPatR', 420], ['mat', 250],
        ['bend', 175], ['haunch', 210], ['sweep', 130], ['gather', 150], ['lower', 200],
        ['prone', 320], ['foldFar', 160], ['onePaw', 220], ['foldNear', 170],
        ['nestle', 170], ['loaf', 260], ['loafHalf', 310], ['loaf', 320],
    ],
    moth: [
        ['sit', 300], ['sitTune', 100], ['sitListen', 200], ['sitTune', 90], ['sit', 110],
        ['mothLeft', 340], ['mothHigh', 370], ['mothRight', 300], ['mothFar', 550],
        ['mothRight', 180], ['mothHigh', 170], ['mothLeft', 290], ['mothWait', 620],
        ['mothLeft', 190], ['sit', 260], ['sitHalf', 190], ['sit', 350],
    ],
};
export const sceneTimes = Object.fromEntries(Object.entries(scenes).map(([name, steps]) =>
    [name, steps.reduce((total, [,ms]) => total + ms, 0) / 1000]));

// 先从左耳外飞过头顶，在右边悬一瞬，再忽然折回。眼睛略晚半拍追上。
function flutter(t, mirror) {
    const drift = ease((t - 0.45) / 1.62);
    const turn = ease((t - 2.24) / 0.92);
    const x = mix(-103, 94, drift) - 204 * turn + 5 * Math.sin(11 * t);
    const y = -145 - 58 * Math.sin(Math.PI * drift) - 48 * Math.sin(Math.PI * turn) + 5 * Math.sin(17 * t);
    return {
        x: mirror ? -x : x, y, angle: (mirror ? -1 : 1) * (14 * Math.sin(t * 7) + 20 - 40 * turn),
        k: ease((t - 0.36) / 0.28) * (1 - ease((t - 3.08) / 0.31)),
        wing: 0.63 + 0.37 * Math.sin(43 * t),
    };
}
export function scene(s, name, t, state) {
    let elapsed = t * 1000;
    const steps = scenes[name];
    s.pose = (steps.find(([,ms]) => (elapsed -= ms) < 0) || steps.at(-1))[0];
    if (name === 'shake') {
        const mood = state.landingMood;
        if (mood) {
            // 抖毛收进尾尖后，眼睛先去找原来的落脚点。有时只回头，省掉整段抖毛。
            const looking = t >= .815;
            const onset = mood.shake ? .705 : .815;
            s.gaze = (state.ahead ? 1 : -1) * mood.reach * ease((t - onset) / .065);
            s.timing = { ms: (looking ? 55 : 76) * mood.pace, planted: true };
            if (looking && t < onset + .093) s.pose = 'stand0';
        }
        if (s.pose === 'lookBack' && state.ahead) s.pose = 'look';
    }
    if (Object.hasOwn(games, name)) game(s, name, t, state);
    if (name === 'moth') s.moth = flutter(t, s.mirror);
}
