import { colors, lines, transitions } from './between.js';

// 酒馆只画一只。固定复用同一组 path，避免每帧解析 HTML、建立 use 的影子树和回收旧图。
function painter(layer) {
    const paths=[];
    let previous=[];
    return (row, gaze) => {
        for(let i=0;i<row.length;i+=3) {
            let path=paths[i/3];
            if(!path) {
                path=document.createElementNS('http://www.w3.org/2000/svg','path');
                paths.push(path);
                layer.append(path);
            }
            if(i>=previous.length) path.style.display='';
            if(row[i]!==previous[i]) path.setAttribute('d',lines[row[i]]);
            const color=colors[row[i+1]];
            if(row[i+1]!==previous[i+1]) path.setAttribute('fill',color);
            if(row[i+2]!==previous[i+2]) {
                const w=row[i+2];
                path.style.stroke=w?'':'none';
                path.style.strokeWidth=w?'calc('+w+'px + var(--edge,0px))':'';
            }
            if(i>=previous.length || color==='var(--eye)' || colors[previous[i+1]]==='var(--eye)')
                path.style.transform=color==='var(--eye)'?gaze:'';
        }
        for(let i=row.length;i<previous.length;i+=3)paths[i/3].style.display='none';
        previous=row;
    };
}

// 小样每个画册一份，两个花色从 <use> 继承颜色。只展开经过的格子，不把几千张图塞进 DOM。
const books = new WeakMap();
export function pages(book, root, layer) {
    if (books.has(book)) return books.get(book);
    const paint = layer && painter(layer);
    const defs = root.querySelector('defs') || document.querySelector('defs');
    const recent = new Map();
    function page(from, to, progress, drawRow) {
        if (from === to || !from || !to || !(progress > 0 && progress <= 1)) return null;
        const reverse = from > to;
        const pair = reverse ? to + '/' + from : from + '/' + to;
        const samples = transitions[pair];
        if (!samples) return null;
        const i = Math.round((reverse ? 1-progress : progress)*(samples.length+1));
        if (!i) return '#' + (reverse ? to : from);
        if (i > samples.length) return '#' + (reverse ? from : to);
        const row = samples[i-1];
        const id = 'ink-' + pair.replace('/','-') + '-' + i;
        const peek = from.startsWith('peek') && to.startsWith('peek');
        if (drawRow) {
            drawRow(row, peek);
            return '#' + id;
        }
        const eyes = 'translate(var(--gaze,0px),' + (peek ? '1px' : 'var(--gaze-y,0px)') + ')';
        if(paint) {
            paint(row, eyes);
            return '#' + id;
        }
        let group = recent.get(row);
        if (group) {
            recent.delete(row);
        } else {
            group = document.createElementNS('http://www.w3.org/2000/svg','g');
            group.id = id;
            let html = '';
            for (let j=0; j<row.length; j+=3) {
                const color=colors[row[j+1]], width=row[j+2];
                const stroke=width ? 'style="stroke-width:calc('+width+'px + var(--edge,0px))"' : 'stroke="none"';
                const gaze=color==='var(--eye)' ? ' style="transform:'+eyes+'"' : '';
                html += '<path d="'+lines[row[j]]+'" fill="'+color+'" '+stroke+gaze+'/>';
            }
            group.innerHTML = html;
            defs.append(group);
            if (recent.size >= 128) {
                const oldest = recent.keys().next().value;
                recent.get(oldest).remove();
                recent.delete(oldest);
            }
        }
        recent.set(row,group);
        return '#' + group.id;
    }
    books.set(book, page);
    return page;
}
