import { later } from '../probe/timing.js';

// 触摸、键入和滚轮算活动，单纯把酒馆开着、鼠标路过或自动生成不续时。
// 给读一段回复留一分钟，超时后不再定时唤醒。收起页面或失焦立即结算。
export function playClock(commit) {
    let last = 0,
        until = 0,
        timer;
    function flush() {
        clearTimeout(timer);
        timer = null;
        if (!until) return;
        const now = Date.now();
        const end = Math.min(now, until);
        const start = last;
        last = now;
        if (now < until && now >= start && !document.hidden) {
            timer = later(flush, Math.min(10000, until - now));
        } else until = 0;
        // 后台挂起、时钟回拨或休眠的长空档不补记。
        if (end > start && now - start <= 30000) return commit({ interval: [start, end], at: now });
    }
    function discard() {
        clearTimeout(timer);
        timer = null;
        until = 0;
    }
    function pause() {
        const saved = flush();
        discard();
        return saved;
    }
    function interact(event) {
        // 酒馆和美化插件会自行触发输入事件来恢复控件值。只让浏览器的真实操作续时。
        if (!event.isTrusted || document.hidden) return;
        const now = Date.now();
        if (!until || now >= until || now < last) {
            pause();
            last = now;
        }
        until = now + 60000;
        timer ??= later(flush, 10000);
    }
    for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'input']) {
        document.addEventListener(type, interact, { passive: true, capture: true });
    }
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) pause();
    });
    window.addEventListener('blur', pause);
    window.addEventListener('pagehide', pause);
    return { flush, pause, discard };
}
