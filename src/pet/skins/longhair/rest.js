// 每段是完整原画及停留毫秒数。起落走同一张过渡图，眼神和尾尖不用单独拼装。
const seated = {
    blink: [['sitHalf', 220], ['sitBlink', 320], ['sitHalf', 250]],
    ear: [['sitListen', 470]],
    tail: [['sitTip', 420]],
    turn: [['sitTurn', 360], ['sitBack', 1380], ['sitTurn', 410]],
    tilt: [['sitTilt', 1120], ['sitHalf', 320]],
    notice: [['sitGlance', 240], ['sitUp', 1090], ['sitGlance', 330]],
    paw: [['sitLower', 290], ['sitDown', 1280], ['sitLower', 330]],
    sniff: [['sitDown', 540], ['sitSniff', 420], ['sitDown', 370]],
    shift: [['sitLean', 350], ['sitHip', 1870], ['sitLean', 370]],
    lick: [['sitCup', 420], ['sitLick', 340], ['sitCup', 370], ['sitHalf', 390]],
    yawn: [['sitHalf', 360], ['sitYawn', 720], ['sitHalf', 560]],
};
const lying = {
    loaf: {
        blink: [['loafHalf', 230], ['loafBlink', 440], ['loafHalf', 260]],
        ear: [['loafListen', 510]],
        tail: [['loafTip', 490]],
        turn: [['loafTurn', 1250]],
        notice: [['loafUp', 1350]],
        sniff: [['loafDip', 720], ['tuck', 500]],
        shift: [['loafShift', 1500], ['tuck', 630]],
        yawn: [['loafHalf', 330], ['loafYawn', 630], ['loafHalf', 430]],
    },
    chin: {
        blink: [['chinBlink', 810]],
        ear: [['chinListen', 390]],
        tail: [['chinTip', 450]],
        turn: [['chinTurn', 1320]],
        notice: [['chinLook', 1180], ['chinLower', 390]],
        sniff: [['chinSniff', 640]],
        shift: [['chinLower', 590], ['chinBlink', 670]],
        yawn: [['chinLower', 370], ['chinYawn', 680], ['chinLower', 470]],
    },
    sideRest: {
        blink: [['sideBlink', 850]],
        ear: [['sideListen', 410]],
        tail: [['sideTip', 420]],
        turn: [['sideTurn', 1080]],
        notice: [['sideLook', 1280]],
        shift: [['sideLean', 1220], ['sideBlink', 600]],
        yawn: [['sideYawn', 730], ['side', 630]],
    },
};

export const accents = { sit: seated, ...lying };

// 轻微反应比打哈欠、舔毛常见。轮换动作种类，换了歇脚姿势也不连做同一个。
const weights = { blink: 5, ear: 4, tail: 4, turn: 4, tilt: 3, notice: 3, paw: 2, shift: 3, sniff: 2, lick: 2, yawn: 1 };
export function chooseAccent(pose, last, canYawn) {
    const choices = Object.keys(accents[pose]).filter(key => key !== last && (key !== 'yawn' || canYawn));
    let draw = Math.random() * choices.reduce((sum, key) => sum + weights[key], 0);
    return choices.find(key => (draw -= weights[key]) < 0) || choices[0];
}
