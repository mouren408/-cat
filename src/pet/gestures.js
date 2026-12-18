// 只捕获从猫身上按下的那一根手指。手势一旦分流，抬手不会再派发轻点。
export function bindGestures(button, handlers) {
    const key = 'little-study-pet:hold-tip';
    let press, timeout, hintTimer, seen = false, shown = false;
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
    ring.style.cssText = 'position:absolute;top:-8px;right:-5px;pointer-events:none;width:23px;height:23px';
    ring.innerHTML = '<svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="10" fill="#fff4e6" stroke="#855442" stroke-width="1.5"/>' +
        '<circle cx="12" cy="12" r="7.5" fill="none" stroke="#ec865d" stroke-width="3" stroke-linecap="round" ' +
        'transform="rotate(-90 12 12)" pathLength="100" stroke-dasharray="100"/></svg>';
    ring.hidden = true;
    button.append(hint, ring);

    function suggest(point, map) {
        if (seen || shown || button.hidden) return;
        clearTimeout(hintTimer);
        hintTimer = setTimeout(() => showTip(point, map), 260);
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
            hintTimer = setTimeout(hideTip, 5200);
            break;
        }
    }
    function hideTip() {
        clearTimeout(hintTimer);
        hint.hidden = true;
    }
    function remember() {
        if (seen) return;
        seen = true;
        try {
            localStorage.setItem(key, '1');
        } catch {}
    }
    function stopClock() {
        clearTimeout(timeout);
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
        remember();
        handlers.open();
    }
    // 移动浏览器可能在松手后向刚打开的弹窗补发一次点击。只在猫身上阻止合成点击。
    button.addEventListener('touchstart', (ev) => ev.preventDefault(), { passive: false });
    button.oncontextmenu = (ev) => ev.preventDefault();
    button.onpointerdown = (ev) => {
        if (!ev.isPrimary || ev.button !== 0 || press || button.hidden) return;
        ev.preventDefault();
        hideTip();
        const placing = handlers.start();
        button.setPointerCapture(ev.pointerId);
        press = {
            id: ev.pointerId, mode: placing ? 'place' : 'tap',
            start: performance.now(), x: ev.clientX, y: ev.clientY,
        };
        if (placing) return;
        timeout = setTimeout(hold, 600);
        ring.hidden = false;
        press.clock = ring.querySelector('circle:last-child').animate(
            { strokeDashoffset: [100, 0] }, { duration: 600, fill: 'forwards' },
        );
    };
    button.onpointermove = (ev) => {
        if (ev.pointerId !== press?.id || press.mode === 'held') return;
        const dx = ev.clientX - press.x, dy = ev.clientY - press.y;
        if (press.mode === 'tap') {
            if (Math.hypot(dx, dy) < 7) return;
            stopClock();
            if (performance.now() - press.start >= 200) press.mode = 'lift';
            else press.mode = Math.abs(dx) > Math.abs(dy) ? 'rub' : 'cancel';
        }
        if (press.mode !== 'cancel') handlers.move(press.mode, dx, dy);
    };
    function end(ev) {
        if (ev.pointerId !== press?.id) return;
        const mode = press.mode;
        const clean = ev.type === 'pointerup';
        if (clean && mode === 'tap' && performance.now() - press.start >= 600) hold();
        const held = press.mode === 'held';
        cancel();
        if (held) return;
        if (clean && mode === 'tap') remember();
        handlers.end(mode, clean);
    }
    button.onpointerup = button.onpointercancel = button.onlostpointercapture = end;
    button.onclick = (ev) => {
        // 键盘或辅助功能触发的点击没有配对的指针事件。
        if (ev.detail || press) return;
        hideTip();
        remember();
        handlers.end(handlers.start() ? 'place' : 'tap', true);
    };
    window.addEventListener('blur', () => {
        if (press) end({ pointerId: press.id });
    });
    return { cancel, suggest, hideTip };
}
