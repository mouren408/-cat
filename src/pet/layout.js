import { later, measured } from '../probe/timing.js';
import { lastMessage } from './messages.js';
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
    return { x: clamp(end.right + 6, area.left + 6, area.right - 6), y: Math.max(area.top + 3, end.bottom - 3) };
}

// 只比较插入点的序号。浏览器给出 textarea 内部坐标时，先找行，再找这一行的光标。
// 不复制输入框、不读取输入字符串。缺少命中测试的浏览器按光标列数近似。
function caretX(field, box) {
    if (!field || !box) return null;
    const cursor = field.selectionDirection === 'backward' ? field.selectionStart : field.selectionEnd;
    if (cursor == null) return null;
    const css = getComputedStyle(field);
    const font = parseFloat(css.fontSize) || 16;
    const left = box.left + (parseFloat(css.paddingLeft) || 0) + field.clientLeft;
    const right = box.right - (parseFloat(css.paddingRight) || 0) - field.clientLeft;
    if (document.caretPositionFromPoint && right > left + 2 && css.direction !== 'rtl') {
        const hit = (x, y) => {
            const pos = document.caretPositionFromPoint(x, y);
            return pos?.offsetNode === field ? pos : null;
        };
        // normal 行高、半行滚动都不能按行号乘一个估值。用可见区整像素
        // 二分，找最靠下且行首插入点没有超过光标的那一行。
        let top = Math.ceil(box.top + field.clientTop + 1);
        let bottom = Math.floor(box.bottom - field.clientTop - 1);
        let rowStart = -1, firstY = top;
        while (top <= bottom) {
            const mid = (top + bottom) >> 1;
            const start = hit(left + 1, mid);
            if (!start || start.offset > cursor) bottom = mid - 1;
            else {
                // 软换行两边的序号相同，行首的 getClientRect 可能指回上一行末尾。
                // 保留实际命中这行的高度，避开行间的半个像素。
                if (start.offset !== rowStart) firstY = mid;
                rowStart = start.offset;
                top = mid + 1;
            }
        }
        const y = Math.floor((firstY + top - 1) / 2);
        if (rowStart === cursor) {
            // 末行下方的留白会在任意横坐标命中文本末端，不要把行尾当成下一行行首。
            const start = hit(left + 1, y);
            const bounds = start?.getClientRect?.();
            if (!bounds?.height) return left;
            if (bounds.bottom <= y && hit(right - 1, y)?.offset > rowStart) return left;
            return clamp(bounds.left, left, right);
        }
        let lo = left, hi = right;
        for (let i = 0; i < 11; i++) {
            const x = (lo + hi) / 2;
            const at = hit(x, y);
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

export function createLayout(settings, changed) {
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
        timer = later(() => {
            timer = null;
            invalidate();
            changed();
        }, Math.max(0, 85 - (performance.now() - last)));
    }
    // 滚动不搬动猫，也不读取消息矩形。追光标时才在滚动结束后更新目标。
    function scroll() {
        if (!task?.output) return;
        clearTimeout(scrolling);
        scrolling = later(schedule, 150);
    }
    const resize = new ResizeObserver(measured('resize', schedule));
    const attrs = new MutationObserver(measured('mutation', schedule));
    // 平时只守着三处布局节点及其祖先的替换。追光标时才听聊天区的排版变化。
    let watched, following;
    const output = new MutationObserver(measured('mutation', schedule));
    const structure = new MutationObserver(measured('mutation', records => {
        if (watched && !records.some(r => Array.from(r.removedNodes).some(node => watched.has(node)))) return;
        watched = null;
        schedule();
    }));
    function observe() {
        const nodes = [byId('chat'), byId('send_form'), byId('send_textarea')];
        const target = task?.output ? nodes[0] : null;
        if (target !== following) {
            output.disconnect();
            following = target;
            if (following) output.observe(following, { subtree: true, childList: true, characterData: true });
        }
        if (watched && chat === nodes[0] && form === nodes[1] && field === nodes[2]) return;
        chat?.removeEventListener('scroll', scroll);
        [chat, form, field] = nodes;
        attrs.disconnect();
        resize.disconnect();
        structure.disconnect();
        if (nodes.every(Boolean)) {
            watched = new Set();
            for (let node of nodes) {
                while (node.parentElement && !watched.has(node)) {
                    watched.add(node);
                    structure.observe(node.parentElement, { childList: true });
                    node = node.parentElement;
                }
            }
        } else {
            watched = null;
            structure.observe(document.documentElement, { subtree: true, childList: true });
        }
        chat?.addEventListener('scroll', scroll, { passive: true });
        for (const node of [document.documentElement, document.body, byId('sheld'), ...nodes]) {
            if (node)
                attrs.observe(node, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
        }
        for (const node of nodes) if (node) resize.observe(node);
    }
    function viewport() {
        const v = window.visualViewport;
        const left = v?.offsetLeft || 0, top = v?.offsetTop || 0;
        return { left, top, right: left + (v?.width || innerWidth), bottom: top + (v?.height || innerHeight) };
    }
    function resizeView() {
        if (document.hidden || !settings.visible) return;
        // 真转屏时，哪怕零毫秒的计时器也可能晚于下一次绘制。新可见区只处理一次。
        const view = viewport();
        if (cache && Object.keys(view).every(key => view[key] === cache.view[key])) return;
        clearTimeout(timer);
        timer = null;
        invalidate();
        changed(true);
    }
    window.addEventListener('resize', resizeView);
    window.visualViewport?.addEventListener('resize', resizeView);
    window.visualViewport?.addEventListener('scroll', resizeView);

    function measure() {
        last = performance.now();
        observe();
        const view = viewport();
        const { left, top, right, bottom } = view;
        const width = right - left, height = bottom - top;
        const fieldBox = rect(field);
        const bar = rect(form) || fieldBox;
        const input = fieldBox || bar;
        const size = Math.min(
            (clamp(innerWidth * 0.125, 64, 96) * settings.scale) / 100,
            width * 0.31,
            height * 0.34,
            bar?.width * 0.3 || Infinity,
        );
        const gap = size * 0.56;
        const floor = bottom - size * 0.1;
        const ceiling = top + size * 0.92;
        // 坐标保留在可见屏幕内。只有落在输入栏上的点才跟着输入栏走。
        function visiblePoint(point) {
            const x = clamp(point.x, left + size * 0.54, right - size * 0.54);
            const y = clamp(point.y, ceiling, floor);
            return x === point.x && y === point.y ? point : { ...point, x, y };
        }
        const visibleBar = bar && overlap(view, bar);
        const ground = clamp((visibleBar ? bar.top : bottom) - size * 0.1, ceiling, floor);
        // MovingUI 的表单不一定在屏幕中央。只在真正可见、两边都放得下猫的位置落脚。
        function span(box, margin = gap, exclude) {
            if (!box || !overlap(box, view)) return null;
            let min = Math.max(left, box.left) + margin;
            let max = Math.min(right, box.right) - margin;
            if (exclude) {
                if (exclude.left + exclude.right > min + max) max = Math.min(max, exclude.left - margin);
                else min = Math.max(min, exclude.right + margin);
            }
            return min <= max ? { min, max } : null;
        }
        const screen = { min: left + gap, max: right - gap };
        const sill = span(bar) || screen;
        const nest =
            Number.isFinite(settings.home?.x) && Number.isFinite(settings.home?.y)
                ? { x: left + width * settings.home.x, y: top + height * settings.home.y }
                : { x: input ? input.left + size * 0.51 : right - gap, y: ground, ground: true };
        const want = spot || nest;
        // 主题可能先拆掉输入栏、下一轮排版再挂回。沿用原来的支点，
        // 不把暂时缺失的输入框当成移到了屏幕最右侧。
        const replacing = !visibleBar || !fieldBox;
        const saved = want.ground && replacing ? cache?.home : null;
        const limits = want.ground && !saved ? sill : screen;
        const targetX = want.fraction == null ? want.x : sill.min + want.fraction * (sill.max - sill.min);
        // 手动放下的坐标只受可见视口限制。即使消息重新排版、滚走，落点也不依附消息节点。
        const home = {
            x: clamp(saved?.x ?? targetX, limits.min, limits.max),
            y: clamp(saved?.y ?? (want.ground ? ground : want.y), ceiling, floor),
            left,
            right,
            size,
        };
        function destination(mode, from) {
            const roaming = settings.skin !== 'dango' && (mode === 'walk' || mode === 'ledge');
            const onBar = Math.abs(from.y - ground) < 1;
            const path = onBar ? sill : screen;
            const room = Math.min(from.x - path.min, path.max - from.x);
            const direction =
                roaming && room > size * 1.75
                    ? Math.random() < 0.5
                        ? 1
                        : -1
                    : from.x < (path.min + path.max) / 2
                      ? 1
                      : -1;
            const stride = roaming
                ? Math.min(width * 0.46, size * (1.45 + Math.random() * 2.45))
                : size * (0.95 + Math.random() * (width < 600 ? 0.95 : 1.8));
            const x = clamp(from.x + stride * direction, path.min, path.max);
            const landing = { x: clamp(x, sill.min, sill.max), y: ground, ground: true };
            if (mode === 'ledge' || (mode === 'doze' && Math.random() < 0.44)) {
                // 只在自主起跳前看附近几条消息的上沿，落下后仍用屏幕坐标。
                const ledges = [];
                if (roaming && Math.abs(from.y - ground) > size * 0.4) ledges.push(landing);
                const area = rect(chat);
                let row = lastMessage(chat);
                for (let i = 0; row && i < (width < 600 ? 4 : 8); i++, row = row.previousElementSibling) {
                    if (!row.matches('.mes')) continue;
                    const edge = rect(row);
                    const range = span(edge);
                    if (
                        range &&
                        edge.top >= Math.max(ceiling + 2, area?.top ?? top) &&
                        edge.top < Math.min(ground, area?.bottom ?? bottom) &&
                        Math.abs(edge.top - from.y) > size * 0.4
                    ) {
                        const perch = { x: clamp(x, range.min, range.max), y: edge.top - 2 };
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
                return { x, y: from.y, ground: onBar };
            return landing;
        }
        // 脚底在表单边沿，只有探出的下巴和小爪越过这条线。发送按钮单独留出整块。
        const sendBox = rect(byId('send_but'));
        const pad = size * 0.54;
        const perch = span(input, pad, sendBox) || span(bar, pad, sendBox);
        // 换栏期间不能再去旧输入框量光标。保留上次探头的范围，键盘收放时仍按可见区裁剪。
        const previous = replacing && cache?.ledge;
        const ledge = previous ? {
            min: clamp(previous.min, screen.min, screen.max),
            max: clamp(previous.max, screen.min, screen.max),
            y: clamp(previous.y, ceiling, floor),
            cursor: () => null,
        } : {
            y: visibleBar && perch ? clamp(bar.top, ceiling, floor) : ground,
            ...(perch || sill),
            cursor: () => caretX(field, input) ?? home.x,
        };
        // 只在选落脚点时量一次翻页键。靠近原处歇脚，给左右箭头留出点击范围。
        function nearby(point) {
            const row = lastMessage(chat);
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
            sill,
            ground,
            home,
            view,
            visiblePoint,
            chat,
            top,
            destination,
            avoid: bar ? [bar] : [],
            aim: input ? input.left + input.width / 2 : width / 2,
        };
        if (!task) return info;

        // 道具的活动范围只取决于窗口、输入栏和末条消息的宽度。
        const tail = lastMessage(chat);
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
        // 已经落掌后只把原来的印子收进可见区。光标被键盘盖住时不要改去栏中央。
        const stampAt = point => seat(point.x, point.y, 1.75, 0.96);
        function watchAt(point) {
            // 锁住的一扑最多前后挪 54/240 猫宽。边沿还要留半个身位，光点跟爪一起移。
            const x = clamp(point.x, left + size * 0.74, right - size * 0.74);
            const y = clamp(point.y, ceiling, floor);
            const ratio = size / point.size;
            const cursor = point.cursor && {
                x: x + (point.cursor.x - point.x) * ratio,
                y: y + (point.cursor.y - point.y) * ratio,
            };
            return { x, y, left, right, cursor, size };
        }
        return { ...info, work, track, desk, stampAt, watchAt };
    }
    return {
        stay(point) {
            spot = point && { x: point.x, y: point.y, ground: point.ground };
            // 只有在输入栏上歇脚才跟着栏移动。玩家拎走或自己选窝后仍按屏幕定位。
            const sill = cache?.sill;
            if (point?.ground && sill && sill.max > sill.min)
                spot.fraction = clamp((point.x - sill.min) / (sill.max - sill.min));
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
            output.disconnect();
            following = null;
            timer = task = cache = null;
            invalidate();
        },
    };
}

export function clearZeroBlur(enabled) {
    // 1.19.1 的强度 0 仍会生成三个覆盖整栏的滤镜层。只标记实际为零的面板，
    // 不改酒馆设置、主题变量或内联样式。换栏、关猫、改花色时撤下标记。
    const panels = new Set();
    // 同权重的用户 CSS 在这条规则之后生效。酒馆没有这两个样式入口时不接管。
    const clearStyle = document.createElement('style');
    clearStyle.textContent = '#chat:where([data-study-clear]),#send_form:where([data-study-clear]),' +
        '#top-bar:where([data-study-clear]){-webkit-backdrop-filter:none;backdrop-filter:none}';
    const restoreBlur = new MutationObserver(measured('mutation', () => {
        if (document.documentElement.style.getPropertyValue('--blurStrength').trim() !== '0') syncPanels();
    }));
    function syncPanels() {
        const mark = 'data-study-clear';
        const active = enabled() &&
            document.documentElement.style.getPropertyValue('--blurStrength').trim() === '0';
        for (const node of panels) {
            if (active && node.isConnected && document.getElementById(node.id) === node) continue;
            node.removeAttribute(mark);
            panels.delete(node);
        }
        const fresh = ['chat', 'send_form', 'top-bar'].map(id => document.getElementById(id))
            .filter(node => node && !panels.has(node));
        for (const node of fresh) node.removeAttribute(mark);
        if (!active) {
            restoreBlur.disconnect();
            clearStyle.remove();
            return;
        }
        if (!clearStyle.isConnected) {
            const custom = document.head.querySelector('link[href*="css/user.css"],#custom-style');
            if (!custom) return;
            custom.before(clearStyle);
            restoreBlur.observe(document.documentElement, {attributes:true, attributeFilter:['style']});
        }
        const empty = fresh.filter(node => {
            const css = getComputedStyle(node);
            return (css.backdropFilter || css.webkitBackdropFilter) === 'blur(0px)';
        });
        for (const node of empty) {
            panels.add(node);
            node.setAttribute(mark, '');
        }
    }
    return syncPanels;
}
