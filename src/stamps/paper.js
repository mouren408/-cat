import { pane, paperDefs } from './press.js';
import { lettering } from './style.js';
import { sheets } from './catalog.js';
import { later, measured } from '../probe/timing.js';

// 在本地用同一份版画压一张平面底图。只烘纸面和孔线，镭射、触区、新票落印仍是活的。
// 不序列化网页节点，来源只有画稿、邮票编号和收集日期。
function printPaper(svg, width, receive) {
    const height = Math.round(width * 464 / 408);
    const image = new Image();
    const art = svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" `)
        .replace('<defs>', () => '<style>'+lettering+'</style>'+paperDefs()+'<defs>');
    // 只量 onload 内实际执行的画布工作。等待浏览器解码的时间不计入同步开销。
    image.onload = measured('album', () => {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.setAttribute('aria-hidden','true');
        const ctx = canvas.getContext('2d');
        if (!ctx || ctx.isContextLost?.()) return;
        try {
            ctx.drawImage(image,0,0);
        } catch {
            // 解码失败或内存不足时原来的内联 SVG 一直可见。
            return;
        }
        receive(canvas);
    });
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(art);
    return () => { image.onload = null; };
}

export function paperCache() {
    let timer, width, active;
    const copies = new Map();
    function clear() {
        clearTimeout(timer);
        active = null;
        for (const item of copies.values()) {
            item.cancel?.();
            if (item.canvas) item.canvas.width = 0;
        }
        copies.clear();
    }
    function prepare(index, data, visible) {
        if (!sheets[index]) return;
        const key = index + ':' + sheets[index].ids.map(id => data[id]?.date || '').join(',');
        if (copies.has(key)) {
            const item = copies.get(key);
            copies.delete(key);
            copies.set(key,item);
            return item;
        }
        // 快速连翻直接用原画。没有位图时只给会持续反光的页主动绘一份。
        if (visible && sheets[index].finish !== 'holo') return;
        // 当前页、刚离开的页和顺着手势的下一页。最多 3 × 1024 × 1165 像素。
        if (copies.size >= 3) {
            const [old, item] = copies.entries().next().value;
            copies.delete(old);
            item.cancel?.();
            if (item.canvas) item.canvas.width = 0;
        }
        const item = {};
        copies.set(key, item);
        item.cancel = printPaper(pane(sheets[index],index,data,[]), width, canvas => {
            item.cancel = null;
            item.canvas = canvas;
            canvas.oncontextlost = () => {
                if (copies.get(key) === item) copies.delete(key);
                canvas.previousElementSibling?.style.removeProperty('opacity');
                canvas.remove();
            };
            item.ready?.();
            item.ready = null;
        });
        return item;
    }
    function place(el, index, data, step, animation) {
        const pixels = Math.min(1024, Math.ceil(Math.min(452, innerWidth) * (devicePixelRatio || 1)));
        if (width !== pixels) { clear(); width = pixels; }
        clearTimeout(timer);
        active = el;
        const current = () => el === active && el.isConnected;
        const foil = el.querySelector('.rainbow');
        const svg = el.firstElementChild;
        const item = prepare(index, data, true);
        function attach() {
            if (!current() || (!foil && animation?.playState !== 'running')) return;
            svg.after(item.canvas);
            svg.style.opacity = '0';
        }
        if (item?.canvas) attach();
        else if (item) item.ready = attach;
        function settled() {
            if (!current()) return;
            if (!foil) {
                svg.style.removeProperty('opacity');
                if (item?.canvas?.parentElement === el) item.canvas.remove();
            }
            // 连翻期间不与用户争用绘图时间。反光页还要跟手，连预热也不做。
            if (foil || !step) return;
            timer = later(() => {
                if (current() && !document.hidden) prepare(index + step, data, false);
            }, 180);
        }
        if (animation) animation.finished.then(measured('album',settled), () => {});
    }
    return {place,clear};
}
