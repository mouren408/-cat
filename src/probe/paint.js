import { pageStructure, structureReport } from './structure.js';

// 只在小检查计时前取样。矩形用 CSS 像素，样式值和节点均不进入结果。
function clip(a,b) {
    const left = Math.max(a.left,b.left), right = Math.min(a.right,b.right);
    const top = Math.max(a.top,b.top), bottom = Math.min(a.bottom,b.bottom);
    return left < right && top < bottom ? {left,right,top,bottom} : null;
}

// 滤镜套在一起时，用矩形并集算覆盖范围，避免把一屏算成几屏。
export function coverage(rectangles) {
    const edges = [];
    for (const rect of rectangles) {
        edges.push([rect.left,1,rect], [rect.right,0,rect]);
    }
    edges.sort((a,b)=>a[0]-b[0]);
    let last = 0, area = 0;
    const active = new Set();
    for (const [x,enter,rect] of edges) {
        if (x>last && active.size) {
            let end = -Infinity, height = 0;
            for (const part of [...active].sort((a,b)=>a.top-b.top)) {
                height += Math.max(0, part.bottom - Math.max(end,part.top));
                end = Math.max(end,part.bottom);
            }
            area += height * (x-last);
        }
        if (enter) active.add(rect);
        else active.delete(rect);
        last = x;
    }
    return area;
}

// 仅辨认 CSS 背景格式，不请求资源，不碰 img/video 的 src。动图容器也可能是单帧。
export function backgroundType(image) {
    if (!image || !image.includes('url(')) return '';
    let kind = '';
    for (const part of image.split('url(').slice(1)) {
        const path = part.split(/[?#)]/,1)[0].replace(/^["']|["']$/g,'');
        if (/^data:image\/(?:gif|apng)[;,]|\.(?:gif|apng)$/i.test(path)) return 'gif';
        if (/^data:image\/(?:webp|avif)[;,]|\.(?:webp|avif)$/i.test(path)) kind='webp';
        else if (!kind && !/^data:image\/(?:png|jpe?g|svg\+xml)[;,]|\.(?:jpe?g|png|svg|bmp|ico)$/i.test(path)) kind='unknown';
    }
    return kind;
}

function cssMotion(roots,win) {
    const seen = new Set(), moving = new WeakSet();
    let animations=0, transitions=0;
    for (const root of roots) {
        if (!root.getAnimations) continue;
        for (const animation of root.getAnimations()) {
            if (animation.playState!=='running' || seen.has(animation)) continue;
            seen.add(animation);
            if (win.CSSAnimation && animation instanceof win.CSSAnimation) animations++;
            else if (win.CSSTransition && animation instanceof win.CSSTransition) transitions++;
            else continue; // 不把脚本调用 animate() 的动画算作 CSS。
            const target=animation.effect?.target;
            if (target) moving.add(target);
        }
    }
    const supported = !!(win.CSSAnimation && win.CSSTransition && roots[0].getAnimations);
    return {animations:supported?animations:null, transitions:supported?transitions:null, moving};
}

const effect = value => !!value && value!=='none';
function backdrop(css) {
    return effect(css.backdropFilter) ? css.backdropFilter :
        css.webkitBackdropFilter || css.getPropertyValue('-webkit-backdrop-filter');
}
function layerHint(css, tag, moving, back, front) {
    if (back) return '背景滤镜';
    if (front) return '普通滤镜';
    if (tag==='video' || tag==='canvas') return tag;
    if (moving) return '动画';
    if (effect(css.mixBlendMode) && css.mixBlendMode!=='normal') return '混合';
    if (css.willChange && css.willChange!=='auto') return 'will-change';
    if (effect(css.transform) || effect(css.translate) || effect(css.rotate) ||
        effect(css.scale) || effect(css.perspective)) return '变换';
    if (+css.opacity<1) return '透明';
    if (css.position==='fixed' || css.position==='sticky') return '固定';
    return '';
}

const zeroBlur = /^blur\(0(?:\.0+)?(?:px)?\)$/;
const percent = n=>Math.round(n*1000)/10;
const skip = new Set(['head','script','style','template','noscript','defs','clipPath','mask','symbol','pattern']);

// 伪元素没有独立的 DOM 矩形。普通伪元素按宿主估计，固定定位优先使用解析后的坐标。
function pseudoRect(css, rect, viewport) {
    if (css.position!=='fixed') return rect;
    const w=parseFloat(css.width), h=parseFloat(css.height);
    if (!(w>0 && h>0)) return rect;
    const x=parseFloat(css.left), y=parseFloat(css.top);
    const left=Number.isFinite(x)?x:viewport.right-(parseFloat(css.right)||0)-w;
    const top=Number.isFinite(y)?y:viewport.bottom-(parseFloat(css.bottom)||0)-h;
    return clip({left,top,right:left+w,bottom:top+h},viewport);
}

export function scanPaint(doc=document, attribution) {
    const win=doc.defaultView, view=win.visualViewport;
    const width=view?.width || win.innerWidth, height=view?.height || win.innerHeight;
    const left=view?.offsetLeft || 0, top=view?.offsetTop || 0;
    const viewport={left,top,right:left+width,bottom:top+height};
    const area=Math.max(1,width*height);
    const roots=[doc];
    let videos=0;
    // 即使隐藏中的邮票册也要纳入临时样式的作用范围。只查看元素，不遍历文本节点。
    for (const root of roots) {
        for (const el of root.querySelectorAll('*')) {
            if (el.shadowRoot) roots.push(el.shadowRoot);
            if (el.localName==='video') videos++;
        }
    }
    let structure;
    if (attribution) {
        try { structure=pageStructure(roots,attribution); }
        catch { /* 结构标记不可用时保留原来的样式统计和对照。 */ }
    }
    const {animations, transitions, moving}=cssMotion(roots,win);
    const back=[], front=[], layers=[];
    const media={videos,video:0,gif:0,webp:0,unknown:0};
    let zero=0, pseudo=0;
    function inspect(el, css, rect, tag, animated, generated) {
        if (!rect || css.visibility==='hidden' || css.visibility==='collapse' || +css.opacity===0) return;
        const bg=backdrop(css), fg=css.filter;
        const hasBack=effect(bg), hasFront=effect(fg);
        const size=(rect.right-rect.left)*(rect.bottom-rect.top);
        structure?.visible(el,css,size/area,hasFront,hasBack,generated,animated);
        if (hasBack) back.push(rect);
        if (hasFront) front.push(rect);
        if (hasBack || hasFront) {
            if (generated) pseudo++;
            if (zeroBlur.test(bg) || zeroBlur.test(fg)) zero++;
        }
        if (tag==='video') media.video++;
        const image=backgroundType(css.backgroundImage);
        if (image) media[image]++;
        const hint=layerHint(css,tag,animated,hasBack,hasFront);
        if (hint) {
            if (layers.length<4 || size>layers[3].size) {
                layers.push({hint,size});
                layers.sort((a,b)=>b.size-a.size);
                if (layers.length>4) layers.pop();
            }
        }
    }
    const todo=[[doc.documentElement,viewport]];
    while (todo.length) {
        const [el,bounds]=todo.pop();
        const tag=el.localName;
        if (skip.has(tag)) continue;
        const css=win.getComputedStyle(el);
        if (css.display==='none' || +css.opacity===0) continue;
        const box=el.getBoundingClientRect();
        const frame=css.position==='fixed' ? viewport : bounds;
        const rect=clip(box,frame);
        inspect(el,css,rect,tag,moving.has(el),false);
        if (tag==='dialog' && el.open) inspect(el,win.getComputedStyle(el,'::backdrop'),viewport,'',false,true);
        if (rect || el===doc.body || el===doc.documentElement) {
            for (const pseudo of ['::before','::after']) {
                const style=win.getComputedStyle(el,pseudo);
                // 不读取 content，即使其中嵌有用户自定义的字符串。
                if (style.display!=='none' && (effect(backdrop(style)) || effect(style.filter) ||
                        effect(style.backgroundImage) || effect(style.transform) || style.position==='fixed'))
                    inspect(el,style,pseudoRect(style,rect,viewport),'',false,true);
            }
        }
        if (css.contentVisibility==='hidden') continue;
        let childBounds=frame;
        if (css.display!=='contents' && (css.overflowX!=='visible' || css.overflowY!=='visible')) {
            childBounds={...frame};
            if (css.overflowX!=='visible') {
                childBounds.left=Math.max(frame.left,box.left);
                childBounds.right=Math.min(frame.right,box.right);
            }
            if (css.overflowY!=='visible') {
                childBounds.top=Math.max(frame.top,box.top);
                childBounds.bottom=Math.min(frame.bottom,box.bottom);
            }
        }
        for (const child of el.children) todo.push([child,childBounds]);
        if (el.shadowRoot) for (const child of el.shadowRoot.children) todo.push([child,childBounds]);
    }
    const group=rects=>({count:rects.length, percent:percent(coverage(rects)/area)});
    const stats={animations,transitions,back:group(back),front:group(front),zero,pseudo,media,
        layers:layers.map(({hint,size})=>({hint,percent:percent(size/area)}))};
    if (attribution) stats.structure = structure?.summary() || {failed:true};
    return {roots,stats};
}

export function paintReport(paint) {
    if (!paint) return [];
    const {base, after, missed}=paint;
    if (!base) return ['开测前样式扫描不可用，未更改页面样式'];
    const filters = group => group.count+' 个 / '+group.percent+'%';
    const motion = stats => '运行中 CSS 动画 '+(stats.animations ?? '未知')+'，过渡 '+(stats.transitions ?? '未知');
    const {media}=base;
    const lines = [
        '开测前样式快照　'+motion(base),
        '可见滤镜（数量 / 视口覆盖）backdrop-filter '+filters(base.back)+'，filter '+filters(base.front)+
            '，其中零模糊 '+base.zero+'，伪元素估计 '+base.pseudo,
        'video 可见/全部 '+media.video+'/'+media.videos+'，疑似动图背景 GIF/APNG '+media.gif+'，WebP/AVIF '+media.webp+'，格式未知 '+media.unknown,
        '合成层候选（估计占屏）'+(base.layers.map(layer=>layer.hint+' '+layer.percent+'%').join('　') || '无'),
    ];
    lines.push(...structureReport(base.structure));
    if (after) lines.push('临时关闭后　'+motion(after)+'，背景滤镜 '+filters(after.back)+'，普通滤镜 '+filters(after.front));
    if (paint.failed) lines.push('对照未能完成，已恢复原样');
    if (missed) lines.push('有 '+missed+' 个样式范围未能应用对照');
    return lines;
}
