import { colors } from './between.js';
import { lineAt } from './pages.js';

// 沿用画册里的路径和用色。没有 SVG foreignObject，避免 WebKit 中带变换的画布错位。
const margin = 24, span = 240 + 2 * margin;

function paths(row, original, palette) {
    const shapes = [];
    let outline;
    function line(d, color, width) {
        // 末笔常沿着开头填色的边再勾一圈。首次转入新姿势也只解析一遍轮廓。
        const path = d === outline && shapes.length ? shapes[0].path : new Path2D(d);
        if (!shapes.length) outline = d;
        shapes.push({path, color: palette.get(color) || color, width, eye: color === 'var(--eye)'});
    }
    if (row) {
        for (let i = 0; i < row.length; i += 3) line(lineAt(row[i]), colors[row[i+1]], row[i+2]);
    } else {
        for (const node of original.children)
            line(node.getAttribute('d'), node.getAttribute('fill'), Number(node.getAttribute('stroke-width')));
    }
    return shapes;
}

function paint(ctx, shapes, dark, x, y, ink) {
    ctx.lineCap = ctx.lineJoin = 'round';
    // 和深底 SVG 的 rim 一样，白边在最底下，身体里每笔仍按原顺序叠。
    for (let edge = dark ? 5 : 0; edge >= 0; edge -= 5) {
        ctx.strokeStyle = edge ? '#fff4e6' : ink;
        for (const shape of shapes) {
            if (shape.eye) {
                ctx.save();
                ctx.translate(x, y);
            }
            if (shape.color !== 'none') {
                ctx.fillStyle = shape.color;
                ctx.fill(shape.path);
            }
            if (shape.width) {
                ctx.lineWidth = shape.width + edge;
                ctx.stroke(shape.path);
            }
            if (shape.eye) ctx.restore();
        }
    }
}

export function createInk(svg, refresh) {
    if (typeof Path2D !== 'function') return null;
    const tile = document.createElement('canvas');
    const view = tile.getContext('2d');
    if (!view) return null;
    // 一次取完画稿自身的色板，不在换帧时读取计算样式。
    const css = getComputedStyle(svg);
    const palette = new Map(colors.filter(c => c.startsWith('var(')).map(c =>
        [c, css.getPropertyValue(c.slice(4, -1)).trim()]));
    const ink = palette.get('var(--ink)');
    if (!ink) return null;
    const body = document.createElement('div');
    body.className = 'rag-paper';
    body.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;transform-origin:0 0;width:0;height:0';
    tile.style.cssText = 'position:absolute;left:-144px;top:-224px;width:288px;height:288px';
    body.append(tile);
    svg.before(body);

    // 小画布各自可复用。整张大图集被当作 drawImage 来源后再写入时，WebKit
    // 可能复制整块后备存储。按尺寸限制为最多 72 张、合计不超过 16 MiB 的 RGBA。
    const cells = new Map(), shapes = new Map();
    let last, side, capacity, previousDark, lost = false;
    function reset() {
        for (const cell of cells.values()) cell.canvas.width = 0;
        cells.clear();
        last = null;
    }
    tile.addEventListener('contextlost', () => {
        lost = true;
        reset();
        refresh();
    });
    tile.addEventListener('contextrestored', () => {
        lost = false;
        reset();
        refresh();
    });
    function draw(id, row, original, size, dark, x, y, point, s) {
        if (lost || view.isContextLost?.()) return false;
        // 和 SVG 的脚底原点相同。位置、转身、呼吸不动像素内容。
        const u = size / 240;
        body.style.transform = 'translate3d(' + (point.x + s.x*u) + 'px,' + (point.y + s.y*u) +
            'px,0) rotate(' + s.rot + 'deg) scale(' + (s.mirror ? -1 : 1)*s.w*u + ',' + s.h*u + ')';
        body.style.zIndex = s.writer || s.machine || s.print ? '1' : '';
        const px = Math.min(896, Math.ceil(span * u * Math.max(2, window.devicePixelRatio || 1)));
        if (side !== px) {
            side = px;
            capacity = Math.min(72, Math.floor(4194304 / (side * side)));
            tile.width = tile.height = side;
            reset();
        }
        if (previousDark !== dark) {
            previousDark = dark;
            reset();
        }
        const key = id + ':' + x + ':' + y;
        if (key === last) return true;
        let cell = cells.get(key);
        if (cell) {
            cells.delete(key);
            if (cell.isContextLost?.()) cell = null;
        }
        if (!cell) {
            let drawing = shapes.get(id);
            // 首次经过（特别是转身、起卧）直接画到前台，不给只用一次的图分配画布。
            // 再走到这一格才留副本。每个姿势沿用同一份 Path2D。
            const seen = !!drawing;
            if (!drawing) {
                drawing = paths(row, original, palette);
                if (shapes.size >= 96) shapes.delete(shapes.keys().next().value);
                shapes.set(id, drawing);
            }
            // 追视时每个视线偏移只画一次，不把连续的眼神塞进缓存。
            if (seen && !x && !y) {
                if (cells.size >= capacity) {
                    const first = cells.keys().next().value;
                    cell = cells.get(first);
                    cells.delete(first);
                } else {
                    const canvas = document.createElement('canvas');
                    canvas.width = canvas.height = side;
                    cell = canvas.getContext('2d');
                    canvas.addEventListener('contextlost', reset);
                }
            }
            const ctx = cell || view;
            const k = side / span;
            ctx.setTransform(k, 0, 0, k, k*margin, k*margin);
            ctx.clearRect(-margin, -margin, span, span);
            paint(ctx, drawing, dark, x, y, ink);
            ctx.resetTransform();
            ctx.canvas.outline = drawing[0].path;
        }
        if (cell) {
            cells.set(key, cell);
            view.clearRect(0, 0, side, side);
            view.drawImage(cell.canvas, 0, 0);
            tile.outline = cell.canvas.outline;
        }
        last = key;
        return true;
    }
    return {body, draw};
}
