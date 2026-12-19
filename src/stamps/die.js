import { skins } from '../pet/skins/index.js';

// 暂时在渲染器的公开 roll 接口旁听落定的点数。三种花色共享出爪前的 620 ms。
// 同一次抛掷只算一次，提前收工、切换聊天和减少动态时不推测点数。
export function observeDie(commit) {
    const settled = new WeakSet();
    for (const skin of Object.values(skins)) {
        const create = skin.create;
        skin.create = (...args) => {
            const actor = create(...args);
            const roll = actor.roll;
            actor.roll = function (track, motion, elapsed, ...rest) {
                const point = roll.call(this, track, motion, elapsed, ...rest);
                if (motion.n === 6 && !motion.close && elapsed >= 620 + motion.duration && !settled.has(motion)) {
                    settled.add(motion);
                    commit({ die: 6, at: Date.now() });
                }
                return point;
            };
            return actor;
        };
    }
}
