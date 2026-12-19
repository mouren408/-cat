import { later, measure } from '../probe/timing.js';
// 只捕获从猫身上按下的那一根手指。手势一旦分流，抬手不会再派发轻点。
export function bindGestures(button, handlers) {
    // 旧 hold-tip 也会在轻点时写入，不能当成已经打开过。
    const key = 'little-study-pet:journal-opened';
    const liftAt = 160, openAt = 800;
    let press, timeout, readyTimer, hintTimer, seen = false, shown = false;
    try {
        seen = localStorage.getItem(key) === '1';
    } catch {
        // 禁用网站存储时，只记到当前页面关闭。
    }
    const hint = document.createElement('span');
    hint.textContent = '长按我看聊天小记';
    hint.setAttribute('aria-hidden', 'true');
    hint.style.cssText = 'position:absolute;pointer-events:none;white-space:nowrap;padding:5px 9px;' +
        'font:600 12px/16px system-ui,sans-serif;border-radius:14px;border:1px solid #9c674b;' +
        'color:#714334;background:#fff5df;box-shadow:0 2px 0 #713e2626';
    hint.hidden = true;
    const ring = document.createElement('span');
    ring.setAttribute('aria-hidden','true');
    ring.style.cssText = 'position:absolute;pointer-events:none;width:114px;height:32px;white-space:nowrap;text-align:left';
    ring.innerHTML = '<svg viewBox="0 0 24 24" width="31" height="31" style="vertical-align:middle">' +
        '<circle cx="12" cy="12" r="10" fill="#fff4e6" stroke="#855442" stroke-width="1.5"/>' +
        '<circle cx="12" cy="12" r="7.5" fill="none" stroke="#ec865d" stroke-width="3" stroke-linecap="round" ' +
        'transform="rotate(-90 12 12)" pathLength="100" stroke-dasharray="100"/>' +
        '<path d="M17 10L21 9" stroke="#644036" stroke-width="1.8" stroke-linecap="round"/></svg>' +
        '<b style="vertical-align:middle;border-radius:12px;background:#fff6df;color:#623c29;' +
        'padding:5px 8px;font:600 13px/20px system-ui,sans-serif"></b>';
    const message = ring.querySelector('b');
    const progress = ring.querySelector('circle:last-of-type');
    ring.hidden = true;
    button.append(hint, ring);

    function suggest(point, map) {
        if (seen || shown || button.hidden) return;
        clearTimeout(hintTimer);
        hintTimer = later(() => showTip(point, map), 260);
    }
    function showTip(point, map) {
        if (seen || shown || button.hidden) return;
        const { x, y, size } = point;
        const top = y - size * 0.6;
        for (const left of [x + size * 0.51, x - size * 0.51 - 120]) {
            if (left < map.view.left || left + 120 > map.view.right) continue;
            if (map.avoid.some((r) => r.left < left + 120 && r.right > left && r.top < top + 29 && r.bottom > top))
                continue;
            hint.style.left = left - x + size / 2 + 'px';
            hint.style.top = size * 0.05 + 'px';
            hint.hidden = false;
            shown = true;
            hintTimer = later(hideTip, 5200);
            break;
        }
    }
    function hideTip() {
        clearTimeout(hintTimer);
        hint.hidden = true;
    }
    function remember() {
        hideTip();
        if (seen) return;
        seen = true;
        try {
            measure('storage', () => localStorage.setItem(key, '1'));
        } catch {}
    }
    function stopClock() {
        clearTimeout(timeout);
        clearTimeout(readyTimer);
        ring.hidden = true;
        press?.clock?.cancel();
    }
    function cancel() {
        stopClock();
        const id = press?.id;
        press = null;
        if (id != null && button.hasPointerCapture(id)) button.releasePointerCapture(id);
    }
    function hold() {
        if (press?.mode !== 'tap') return;
        press.mode = 'held';
        stopClock();
        handlers.open();
    }
    // 移动浏览器可能在松手后向刚打开的弹窗补发一次点击。只在猫身上阻止合成点击。
    button.addEventListener('touchstart', (ev) => ev.preventDefault(), { passive: false });
    button.oncontextmenu = (ev) => ev.preventDefault();
    button.onpointerdown = (ev) => {
        if (!ev.isPrimary || ev.button !== 0 || press || button.hidden) return;
        ev.preventDefault();
        hideTip();
        const placing = handlers.start(ev);
        button.setPointerCapture(ev.pointerId);
        press = {
            id: ev.pointerId, mode: placing ? 'place' : 'tap',
            start: performance.now(), x: ev.clientX, y: ev.clientY,
        };
        if (placing) return;
        const rect = button.getBoundingClientRect();
        button.style.clipPath = ''; // 手指已被捕获，临时让栏边探头的提示露出按钮外。
        ring.style.top = (rect.top > 53 ? -46 : rect.height + 13) + 'px';
        ring.style.left = Math.max(4-rect.left, Math.min(rect.width/2-55, innerWidth-rect.left-118)) + 'px';
        message.textContent = '按住';
        message.style.background = '#fff6df';
        progress.style.stroke = '#ec865d';
        readyTimer = later(() => {
            if (press?.mode !== 'tap') return;
            message.textContent = '可拖动';
            message.style.background = '#c9f3da';
            progress.style.stroke = '#338364';
            if (ev.pointerType === 'touch' && navigator.vibrate) navigator.vibrate(12);
        }, liftAt);
        timeout = later(hold, openAt);
        ring.hidden = false;
        press.clock = progress.animate(
            { strokeDashoffset: [100, 0] }, { duration: openAt, fill: 'forwards' },
        );
    };
    button.onpointermove = (ev) => {
        if (ev.pointerId !== press?.id || press.mode === 'held') return;
        const dx = ev.clientX - press.x, dy = ev.clientY - press.y;
        if (press.mode === 'tap') {
            // 起初轻轻横移也算摸摸的前奏。真正停住等到刻度亮起后仍优先拎起。
            if (performance.now() - press.start < liftAt && Math.abs(dx) >= 3 && Math.abs(dx) > Math.abs(dy))
                press.gliding = true;
            if (Math.hypot(dx, dy) < 7) return;
            stopClock();
            const lifting = (!press.gliding && performance.now() - press.start >= liftAt) || Math.abs(dy) >= Math.abs(dx);
            press.mode = lifting ? 'lift' : 'rub';
            press.extreme = dx;
        }
        // 快速单向长拖也能直接拎走。短距离往返一次后锁定摸摸，直到抬手。
        if (press.mode === 'rub' && !press.reversed) {
            const dir = Math.sign(press.extreme);
            if ((press.extreme - dx)*dir >= 8) press.reversed = true;
            else {
                if (Math.abs(dx) > Math.abs(press.extreme)) press.extreme = dx;
                if (Math.abs(dx) >= 40 || Math.abs(dy) >= 26) press.mode = 'lift';
            }
        }
        handlers.move(press.mode, dx, dy);
    };
    function end(ev) {
        if (ev.pointerId !== press?.id) return;
        if (ev.type === 'pointerup' && press.mode === 'tap') button.onpointermove(ev);
        const mode = press.mode;
        const clean = ev.type === 'pointerup';
        if (clean && mode === 'tap' && performance.now() - press.start >= openAt) hold();
        const held = press.mode === 'held';
        cancel();
        if (held) return;
        handlers.end(mode, clean, ev);
    }
    button.onpointerup = button.onpointercancel = button.onlostpointercapture = end;
    button.setAttribute('aria-keyshortcuts', 'Alt+Enter');
    button.onkeydown = ev => {
        if (ev.altKey && ev.key === 'Enter' && !press && !ev.repeat) {
            ev.preventDefault();
            handlers.open();
        }
    };
    button.onclick = (ev) => {
        // 键盘或辅助功能触发的点击没有配对的指针事件。
        if (ev.detail || press) return;
        hideTip();
        handlers.end(handlers.start() ? 'place' : 'tap', true);
    };
    window.addEventListener('blur', () => {
        if (press) end({ pointerId: press.id });
    });
    return { cancel, suggest, hideTip, remember, pressed: () => !!press };
}
