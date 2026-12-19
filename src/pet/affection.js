// 每次按下只记一个落点。摸的次数按手势阶段结算，帧率、触摸采样率都不参与加减分。
export function createAffection(temper, now = () => performance.now(), draw = () => Math.random()) {
    let lastBelly = -Infinity;
    function reach() {
        temper.add({ excitement: 16 });
        const { energy, excitement } = temper.read();
        if (energy < 15 || excitement < 45) return false;
        temper.add({ energy: -2, curiosity: 5 });
        return true;
    }
    function tap(gap, canAnswer) {
        const repeat = gap < 1800;
        // 戳得又急又密才额外消耗耐心。连点变慢时，猫有时间缓过来。
        if (repeat) temper.add({ excitement: 9, patience: -6 * Math.max(0, 1-gap/1100) });
        const { patience, excitement } = temper.read();
        if (repeat && patience < 25) {
            temper.add({ energy: -3, excitement: -5 });
            return 'leave';
        }
        if (repeat && patience < 45) {
            temper.add({ patience: -7, excitement: 5 });
            return 'slap';
        }
        if (repeat && patience >= 65 && excitement >= 25) {
            temper.add({ patience: -5, excitement: 6 });
            return 'bunt';
        }
        if (!repeat && canAnswer && patience >= 55 && draw() < .32) {
            temper.add({ excitement: 3 });
            return 'answer';
        }
        if (!repeat && patience >= 45) temper.add({ patience: 1 });
        return patience < 55 ? 'ear' : 'blink';
    }
    function belly(atX) {
        const tooMuch = now()-lastBelly < 4800;
        lastBelly = now();
        // 越靠近柔软的肚子正中，突然碰到手时的反应越大。
        temper.add({ excitement: 34 - 50*Math.abs(atX) });
        const { patience, excitement } = temper.read();
        if (tooMuch || patience < 50) {
            temper.add({ patience: -6 });
            return 'guard';
        }
        if (excitement >= 30) {
            temper.add({ excitement: 6 });
            return 'nibble';
        }
        return 'rest';
    }
    function stroke(grip, time, hand) {
        const moving = time - grip.movedAt < .32;
        if (grip.bellyTouch) {
            grip.belly = 1;
            if (!grip.contact && time > .12) grip.contact = belly(grip.atX);
            if (grip.contact === 'nibble' && time >= 1.14 && moving) {
                grip.contact = 'guard';
                temper.add({ patience: -6 });
            }
            if (grip.contact === 'guard' || grip.contact === 'shielded') {
                // 手还没松也要能翻回去，松手后由 rubback 从此刻的侧卧程度接着起身。
                grip.guardedAt ??= time;
                const past = time-grip.guardedAt;
                if (past < .32) return 'bellyGuard';
                grip.contact = 'shielded';
                grip.belly = past < .46 ? .58 : .25;
                return past < .46 ? 'halfRoll' : 'side';
            }
            if (grip.contact === 'nibble') return time > .35 && time < .61 ? 'bellyNibble' : 'bellyCatch';
            return 'bellyRest';
        }
        if (!grip.response && time >= .14 && moving) {
            const back = grip.atX <= .09;
            const { patience } = temper.read();
            if (back && patience >= 45) {
                grip.response = 'arch';
                temper.add({ patience: 4, sleepiness: 3 });
            } else if (patience >= 30) {
                grip.response = 'lean';
                temper.add({ patience: 5, excitement: -3 });
            } else grip.response = 'ear';
        }
        if (grip.response === 'ear') return 'ear';
        if (time >= .93 && moving && grip.turns >= 2 && !grip.choice) {
            const { patience, excitement } = temper.read();
            // 慢而稳的来回抚摸、尤其从后背开始，容易让它踩奶。一次摸摸里只决定一次。
            const calm = grip.atX < -.07 || grip.turns <= 4 || patience < 70;
            if (patience >= 65 && excitement < 55 && calm) {
                grip.choice = 'knead';
                grip.period = .92 - .0045 * excitement;
                grip.kneadAt = time;
                temper.add({ patience: 6, sleepiness: 5 });
            } else if (patience >= 70) {
                grip.choice = 'roll';
                grip.rollAt = time;
                temper.add({ patience: 5, excitement: -6 });
            } else grip.choice = 'stay';
        }
        if (grip.choice === 'knead') {
            if (!moving) return 'mat';
            const stride = ((time-grip.kneadAt)/grip.period) % 1;
            return stride < .12 || stride > .48 && stride < .62 ? 'mat' : stride < .5 ? 'kneadSoftL' : 'kneadSoftR';
        }
        if (grip.choice === 'roll') {
            grip.belly = Math.min(1, (time - grip.rollAt) / 1.22);
            return;
        }
        if (!moving) return 'purr';
        if (grip.response === 'arch')
            return grip.atX + .32*hand < .075 ? 'rubArch' : 'rubLift';
        return hand > .24 ? 'bunt' : hand < -.24 ? 'cheek' : 'purr';
    }
    function offer(grip) {
        if (!['arch', 'lean'].includes(grip.response) || grip.choice || grip.elapsed < .31 ||
            grip.elapsed - grip.movedAt > .42 || temper.read().patience < 75) return;
        temper.add({ curiosity: 3 });
        return grip.atX + .32 * grip.lean * (grip.mirror ? -1 : 1) < 0 ? 'offerBack' : 'offerHead';
    }
    return { reach, tap, belly, stroke, offer };
}
