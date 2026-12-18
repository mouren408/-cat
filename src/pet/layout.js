import { clamp, makeLane } from './motion.js';

const rect = (node) => {
    const r = node?.getBoundingClientRect();
    return r?.width && r.height ? r : null;
};
const overlap = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
// 只在布局快照里取光标位置。折叠范围在最后一个文字节点末端，不获取字符串。
function cursorPoint(row, area) {
    const box = row?.querySelector('.mes_text');
    if (!box || row.getAttribute('is_user') === 'true') return null;
    let end = rect(box.querySelector('.streaming_cursor, .typing_cursor, [data-stream-cursor]'));
    if (!end) {
        const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
        const last = walker.lastChild();
        if (last) {
            const range = document.createRange();
            range.selectNodeContents(last);
            range.collapse(false);
            end = range.getClientRects()[0];
        }
    }
    end = end || rect(box);
    if (
        !end ||
        end.bottom < area.top ||
        end.bottom > area.bottom ||
        end.right < area.left ||
        end.right > area.right
    )
        return null;
    return { x: clamp(end.right + 6, area.left + 6, area.right - 6), y: end.bottom - 3 };
}

// 只比较插入点的序号。浏览器给出 textarea 内部坐标时，先找行，再找这一行的光标。
// 不复制输入框、不读取输入字符串。缺少命中测试的浏览器按光标列数近似。
function caretX(field, box) {
    if (!field || !box) return null;
    const cursor = field.selectionDirection === 'backward' ? field.selectionStart : field.selectionEnd;
    if (cursor == null) return null;
    const css = getComputedStyle(field);
    const font = parseFloat(css.fontSize) || 16;
    const line = parseFloat(css.lineHeight) || font * 1.35;
    const left = box.left + (parseFloat(css.paddingLeft) || 0) + field.clientLeft;
    const right = box.right - (parseFloat(css.paddingRight) || 0) - field.clientLeft;
    const top = box.top + (parseFloat(css.paddingTop) || 0) + field.clientTop;
    if (document.caretPositionFromPoint && right > left + 2 && css.direction !== 'rtl') {
        const hit = (x, y) => {
            const pos = document.caretPositionFromPoint(x, y);
            return pos?.offsetNode === field ? pos : null;
        };
        const rows = Math.max(1, Math.ceil((box.bottom - top) / line));
        const center = (row) => clamp(top + (row + 0.5) * line - field.scrollTop % line, box.top + 2, box.bottom - 2);
        let first = 0, last = rows - 1;
        while (first < last) {
            const mid = (first + last + 1) >> 1;
            const start = hit(left + 1, center(mid));
            if (start && start.offset <= cursor) first = mid;
            else last = mid - 1;
        }
        let lo = left, hi = right;
        for (let i = 0; i < 11; i++) {
            const x = (lo + hi) / 2;
            const at = hit(x, center(first));
            if (!at) break;
            if (at.offset === cursor) {
                const bounds = at.getClientRect?.();
                if (bounds && bounds.height > 0) return clamp(bounds.left, left, right);
            }
            if (at.offset < cursor) lo = x;
            else hi = x;
            if (hi - lo < 1) return clamp(hi + font * 0.32, left, right);
        }
    }
    const width = Math.max(1, right - left);
    const col = cursor * font * 0.8;
    return left + (css.direction === 'rtl' ? width - col % width : col % width);
}

export function createLayout(settings, changed, host) {
    const byId = (id) => document.getElementById(id);
    let chat, form, field, cache, task, timer, scrolling;
    let dirty = true,
        last = 0,
        spot = null;
    function invalidate() {
        dirty = true;
    }
    function schedule() {
        if (timer || document.hidden || !settings.visible) return;
        timer = setTimeout(
            () => {
                timer = null;
                invalidate();
                changed();
            },
            Math.max(0, 85 - (performance.now() - last)),
        );
    }
    // 滚动不搬动猫，也不读取消息矩形。追光标时才在滚动结束后更新目标。
    function scroll() {
        if (!task?.output) return;
        clearTimeout(scrolling);
        scrolling = setTimeout(schedule, 150);
    }
    const resize = new ResizeObserver(schedule);
    const attrs = new MutationObserver(schedule);
    function observe() {
        const nodes = [byId('chat'), byId('send_form'), byId('send_textarea')];
        if (chat === nodes[0] && form === nodes[1] && field === nodes[2]) return;
        chat?.removeEventListener('scroll', scroll);
        [chat, form, field] = nodes;
        attrs.disconnect();
        resize.disconnect();
        chat?.addEventListener('scroll', scroll, { passive: true });
        for (const node of [document.documentElement, document.body, byId('sheld'), ...nodes]) {
            if (node)
                attrs.observe(node, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
        }
        for (const node of nodes) if (node) resize.observe(node);
    }
    const structure = new MutationObserver((records) => {
        if (
            !chat?.isConnected ||
            !form?.isConnected ||
            !field?.isConnected ||
            (task?.output && records.some(({ target }) => target !== host && chat.contains(target)))
        )
            schedule();
    });
    structure.observe(document.documentElement, { subtree: true, childList: true, characterData: true });
    window.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('scroll', schedule);

    function measure() {
        last = performance.now();
        observe();
        const v = window.visualViewport;
        const left = v?.offsetLeft || 0,
            top = v?.offsetTop || 0;
        const width = v?.width || innerWidth,
            height = v?.height || innerHeight;
        const right = left + width,
            bottom = top + height;
        const view = { left, right, top, bottom };
        const bar = rect(form) || rect(field);
        const input = rect(field) || bar;
        const size = Math.min(
            (clamp(innerWidth * 0.125, 64, 96) * settings.scale) / 100,
            width * 0.31,
            height * 0.34,
            bar?.width * 0.3 || Infinity,
        );
        const gap = size * 0.56;
        const floor = bottom - size * 0.1;
        const ceiling = top + size * 0.92;
        const ground = clamp((bar && overlap(view, bar) ? bar.top : bottom) - size * 0.1, ceiling, floor);
        const nest =
            Number.isFinite(settings.home?.x) && Number.isFinite(settings.home?.y)
                ? { x: left + width * settings.home.x, y: top + height * settings.home.y }
                : { x: input ? input.left + size * 0.51 : right - gap, y: ground };
        const want = spot || nest;
        // 手动放下的坐标只受可见视口限制。即使消息重新排版、滚走，落点也不依附消息节点。
        const home = {
            x: clamp(want.x, left + gap, right - gap),
            y: clamp(want.ground ? ground : want.y, ceiling, floor),
            left,
            right,
            size,
        };
        function destination(mode, from) {
            const roaming = settings.skin !== 'dango' && (mode === 'walk' || mode === 'ledge');
            const room = Math.min(from.x - left, right - from.x);
            const direction =
                roaming && room > size * 1.75
                    ? Math.random() < 0.5
                        ? 1
                        : -1
                    : from.x < left + width / 2
                      ? 1
                      : -1;
            const stride = roaming
                ? Math.min(width * 0.46, size * (1.45 + Math.random() * 2.45))
                : size * (0.95 + Math.random() * (width < 600 ? 0.95 : 1.8));
            const x = clamp(from.x + stride * direction, left + gap, right - gap);
            if (mode === 'ledge' || (mode === 'doze' && Math.random() < 0.44)) {
                // 只在自主起跳前看附近几条消息的上沿，落下后仍用屏幕坐标。
                const ledges = [];
                if (roaming && Math.abs(from.y - ground) > size * 0.4)
                    ledges.push({ x, y: ground, ground: true });
                let row = chat?.querySelector('.mes.last_mes') || chat?.lastElementChild;
                for (let i = 0; row && i < (width < 600 ? 4 : 8); i++, row = row.previousElementSibling) {
                    if (!row.matches('.mes')) continue;
                    const edge = rect(row);
                    if (
                        edge &&
                        edge.top >= ceiling &&
                        edge.top < ground &&
                        Math.abs(edge.top - from.y) > size * 0.4
                    ) {
                        const perch = { x, y: edge.top - 2 };
                        if (!roaming) return perch;
                        ledges.push(perch);
                    }
                }
                if (ledges.length) {
                    ledges.sort((a, b) => Math.abs(a.y - from.y) - Math.abs(b.y - from.y));
                    return ledges[Math.floor(Math.random() * Math.min(3, ledges.length))];
                }
            }
            if (mode === 'away' || mode === 'walk')
                return { x, y: from.y, ground: Math.abs(from.y - ground) < 1 };
            return { x, y: ground, ground: true };
        }
        // 脚底在表单边沿，只有探出的下巴和小爪越过这条线。发送按钮单独留出整块。
        const sendBox = rect(byId('send_but'));
        const pad = size * 0.54;
        let min = Math.max(left, input?.left ?? left) + pad;
        let max = Math.min(right, input?.right ?? right) - pad;
        if (sendBox) {
            if (sendBox.left + sendBox.width / 2 > (min + max) / 2) max = Math.min(max, sendBox.left - pad);
            else min = Math.max(min, sendBox.right + pad);
        }
        const ledge = {
            y: bar && overlap(view, bar) && min <= max ? clamp(bar.top, ceiling, floor) : ground,
            min: min <= max ? min : left + gap,
            max: min <= max ? max : right - gap,
            cursor: () => caretX(field, input) ?? home.x,
        };
        // 只在选落脚点时量一次翻页键。靠近原处歇脚，给左右箭头留出点击范围。
        function nearby(point) {
            const row = chat?.querySelector('.mes.last_mes') || chat?.lastElementChild;
            const prev = rect(row?.querySelector('.swipe_left'));
            const next = rect(row?.querySelector('.swipe_right'));
            const across = (r) => r && r.bottom > point.y - size * 0.72 && r.top < point.y + size * 0.1;
            const lo = (across(prev) ? prev.right : left) + gap;
            const hi = (across(next) ? next.left : right) - gap;
            if (lo <= hi) return { ...point, x: clamp(point.x, lo, hi) };
            return { ...point, y: Math.max(ceiling, Math.min(prev?.top ?? floor, next?.top ?? floor) - gap) };
        }
        const info = {
            nearby,
            ledge,
            home,
            view,
            chat,
            top,
            destination,
            avoid: bar ? [bar] : [],
            aim: input ? input.left + input.width / 2 : width / 2,
        };
        if (!task) return info;

        // 道具的活动范围只取决于窗口、输入栏和末条消息的宽度。
        const tail = chat?.querySelector('.mes.last_mes') || chat?.querySelector('.mes:last-of-type');
        const row = rect(tail);
        const anchor = row && overlap(row, view) ? row : bar || rect(chat);
        const usable = anchor && Math.min(right, anchor.right) - Math.max(left, anchor.left) > 2.5 * size;
        const lo = usable ? Math.max(left, anchor.left) + 3 : left + 3;
        const hi = usable ? Math.min(right, anchor.right) - 3 : right - 3;
        const mid = (lo + hi) / 2;
        const seat = (x, y, w, h) => ({
            x: clamp(x, lo + (size * w) / 2, hi - (size * w) / 2),
            y: clamp(y, Math.min(ground, top + h * size), ground),
            left: lo,
            right: hi,
            size,
        });
        const send = task.kind === 'send';
        const work = seat(
            send ? (rect(byId('send_but'))?.right ?? hi) - size * 1.06 : mid,
            ground,
            send ? 2.06 : 2.45,
            1.45,
        );
        const track = send ? { cat: work } : makeLane(lo, hi, work.y, size, task);
        let desk = seat(mid, ground, 1.62, 1.74);
        if (task.output) {
            const cursor = cursorPoint(tail, view);
            if (cursor && task.output === 'write') {
                const side = cursor.x < lo + size * 1.12 ? 1 : -1;
                desk = seat(cursor.x + side * size * 0.47, cursor.y + size * 0.055, 1.36, 0.94);
                desk.cursor = cursor;
            } else if (cursor) desk = seat(cursor.x, cursor.y + size * 0.87, 1.75, 0.96);
        }
        return { ...info, work, track, desk };
    }
    return {
        stay(point) {
            spot = point && { x: point.x, y: point.y, ground: point.ground };
            invalidate();
        },
        invalidate,
        get(job) {
            if (dirty || job !== task) {
                task = job;
                cache = measure();
                dirty = false;
            }
            return cache;
        },
        clear() {
            clearTimeout(scrolling);
            clearTimeout(timer);
            timer = task = cache = null;
            invalidate();
        },
    };
}
