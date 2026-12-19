import { clamp } from '../../motion.js';

// 场景坐标和画稿偏移必须合起来看。例如拍完拉杆，下一段的出发点
// 已经包含爪子走过的距离。只平滑其中一个坐标会让猫往回弹一次。
export function footing() {
    let last;
    function reset() {
        last = null;
    }
    // 窗口或键盘挪走了整块支撑面时，沿用猫相对它的位置和正在做的动作。
    // 只补坐标系的变化，不拿平滑走步去追已经移出屏幕的旧位置。
    function rebase(from, to) {
        if (!last) return;
        last.x += to.x - from.x;
        last.y += to.y - from.y;
    }
    function follow(frame, point, size, now) {
        const unit = size / 240;
        const goal = { x: point.x + frame.x * unit, y: point.y + frame.y * unit };
        const before = last;
        const dt = before ? clamp(now - before.now, 0, 34) : 0;
        const change = Math.min(0.22, dt * 0.012);
        const k = before ? clamp(frame.w, before.k - change, before.k + change) : frame.w;
        const dx = before ? goal.x - before.x : 0;
        const dy = before ? goal.y - before.y : 0;
        const distance = Math.hypot(dx, dy);
        // 普通走步、触键、扑击保持原时序。换站、换行和拖放跨度大时，
        // 先加速追上新的位置，接近时减速。只追最新目标，不回放积压的指针。
        const far = distance > size * 0.1 || (before?.catching && distance > size * 0.012);
        let step = distance;
        // 打孔台的起落弧线已经按时间给出。低帧率时一拍可能跨过 0.1 猫宽，
        // 不当成突然换了目标再缓动一次，否则前掌已经压下，脚底还在追压板。
        if (far && !frame.travel && !frame.machine) {
            const speed = Math.min(0.0078, (before.speed || 0) + dt * 0.0001);
            step = Math.min(distance * (1 - Math.exp(-dt / 44)), size * dt * speed);
        }
        // 远行中只有完全缩成球的一段按抛物线走。起落时仍受猫身的速度限制。
        const airborne = frame.travel && before?.k === 0 && k === 0;
        if (before && !airborne) step = Math.min(step, size * Math.min(0.15, dt * 0.008));
        // 同一时刻转屏会再画一次。坐标加减的尾差不能把下帧正在扑的猫误判为追赶中。
        const remaining = distance - step > 1e-7 ? 1 - step / distance : 0;
        const x = goal.x - dx * remaining;
        const y = goal.y - dy * remaining;
        const catching = remaining > 0;
        last = { x, y, now, k, catching, speed: dt ? step / size / dt : before?.speed };
        const drawn = { ...frame, x: frame.x - dx * remaining / unit, y: frame.y - dy * remaining / unit, w: k, h: k };
        if (frame.travel || (k < 1 && !frame.ball)) {
            // 变球时让球心跟着实际落脚点，不在目标处提前出现第二个球。
            drawn.ball = { angle: frame.ball?.angle || 0, x: drawn.x, y: drawn.y - 40, k: 1 - k };
        }
        return { drawn, moving: catching || k !== frame.w };
    }
    function arrived(point, size) {
        return last && last.k === 1 && Math.hypot(last.x - point.x, last.y - point.y) < size * 0.025;
    }
    return { reset, rebase, follow, arrived, point: () => last && { x: last.x, y: last.y } };
}
