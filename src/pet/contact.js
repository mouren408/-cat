import { later, onFrame } from '../probe/timing.js';
// 一次靠近只决定一次。等指针在小范围内停稳，再让眼、耳、头依次跟上。
export function watchHand(host, available, follow, approach, decide, depart) {
    let near, frame, wait, release, next = 0, reachAt = 0;
    let ignored, scrollingUntil = 0;
    function leave() {
        clearTimeout(wait);
        clearTimeout(release);
        cancelAnimationFrame(frame);
        frame = 0;
        const looking = near?.mood?.level;
        near = null;
        if (looking) follow(null);
    }
    function lookAway() {
        // 先移开目光。手仍在旁边时，读字的小幅挪动不能再叫它回头。
        if (near) ignored = near.id;
        leave();
    }
    function look() {
        frame = 0;
        if (!near || !available()) return leave();
        const { mood } = near;
        const elapsed = performance.now() - near.start;
        const phase = Math.min(mood.level, elapsed < mood.ear ? 1 : elapsed < mood.head ? 2 : 3);
        follow({ ...near, phase });
        if (phase < mood.level) frame = onFrame(look);
    }
    function notice() {
        const { x, y, mood } = near;
        const beside = Math.abs(x) > .5 && Math.abs(x) < 1.03 && Math.abs(y) < .31;
        if (!beside || !near.beside || Math.hypot(x - near.originX, y - near.originY) > .08) {
            clearTimeout(wait);
            Object.assign(near, { originX: x, originY: y, beside });
            if (beside && mood.approach && performance.now() >= next) {
                wait = later(() => {
                    if (!near || !available()) return leave();
                    const dx = near.x;
                    next = performance.now() + 24000;
                    lookAway();
                    approach(dx, mood);
                }, mood.wait);
            }
        }
        if (!frame) frame = onFrame(look);
    }
    function settle() {
        if (!near || !available()) return leave();
        const mood = near.mood = decide(near.x, near.y, near.touch);
        if (!mood.level) return lookAway();
        near.start = performance.now();
        // 从第一次注意到手开始计时。允许慢转头，之后最多看一秒半。
        const turn = mood.level === 3 ? mood.head : mood.level === 2 ? mood.ear : 0;
        const hold = Math.min(1500, Math.max(500, mood.linger + 300*(mood.level-1)));
        release = later(lookAway, turn + hold);
        notice();
    }
    function watch(e) {
        const touch = e.pointerType === 'touch';
        if (!e.isPrimary || touch && e.type !== 'pointerdown' && near?.id !== e.pointerId) return;
        const at = available();
        if (!at || touch && e.target === host || !touch && e.buttons) return leave();
        const x = (e.clientX - at.x) / at.size, y = (e.clientY - at.y) / at.size + .34;
        const distance = Math.hypot(x, y);
        const now = performance.now();
        if (near && near.id !== e.pointerId) leave();
        // 边界留一小圈余量，避免鼠标在一个像素内反复进出。
        if (distance > (near || ignored === e.pointerId ? 1.32 : 1.24)) {
            if (ignored === e.pointerId) ignored = undefined;
            // 看了片刻，手从身边突然抽走。慢慢挪开、掠过、抬指和滚动都不算。
            const reach = !touch && near?.mood?.level >= 2 && now >= reachAt &&
                now-near.start >= 175 && near.close != null &&
                (now-near.close < 165 || near.close === near.updated);
            leave();
            if (reach) {
                reachAt = now+10000;
                depart?.(x);
            }
            return;
        }
        if (now < scrollingUntil) {
            ignored = e.pointerId;
            return;
        }
        if (ignored === e.pointerId) return;
        if (!near || !near.mood && Math.hypot(x-near.originX,y-near.originY) > .12) {
            // 略过快速掠过和触屏起滚前的一瞬，不消耗心情，也不打断正在做的小动作。
            clearTimeout(wait);
            near = { id: e.pointerId, touch, originX:x, originY:y };
            wait = later(settle, 70);
        }
        if (distance < .87) near.close = now;
        near.updated = now;
        if (near.mood && Math.hypot(x-near.x,y-near.y) < .02) return;
        near.x = x;
        near.y = y;
        if (near.mood) notice();
    }
    function scroll(e) {
        // 只给真实滚轮、正在靠近的手势及其惯性留空档。初次定位聊天也会触发 scroll。
        const now = performance.now();
        if (e.type === 'wheel' || near || now < scrollingUntil) scrollingUntil = now + 220;
        lookAway();
    }
    function end(e) {
        // 鼠标松键后仍停在那里，只有手指抬起才算真正离开。
        if (e.pointerId === ignored && (e.pointerType === 'touch' || e.type === 'pointercancel')) ignored = undefined;
        if (e.pointerId === near?.id) leave();
    }
    function reset() {
        ignored = undefined;
        leave();
    }
    const passive = { passive: true, capture: true };
    document.addEventListener('pointermove', watch, passive);
    document.addEventListener('pointerdown', watch, passive);
    document.addEventListener('pointercancel', end, passive);
    document.addEventListener('pointerup', end, passive);
    document.addEventListener('wheel', scroll, passive);
    document.addEventListener('scroll', scroll, passive);
    document.addEventListener('pointerleave', reset);
    window.addEventListener('blur', reset);
    return leave;
}
