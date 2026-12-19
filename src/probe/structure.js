import { extensionName } from './trace.js';

// 只用酒馆装载的本地扩展目录作字典。页面上的 id、类和标记只能命中字典，不能生成新名字。
const normalize = key=>key.toLowerCase().replace(/[-_. ]+/g,'-');
const markers = ['data-extension','data-extension-id','data-extension-name','data-plugin','data-plugin-id'];
function registry(doc,root) {
    const names = new Map();
    for (const tag of doc.head.querySelectorAll('script[src],link[rel~="stylesheet"][href]')) {
        const raw = tag.getAttribute(tag.localName==='script' ? 'src' : 'href');
        if (!raw) continue;
        let url;
        try { url = new URL(raw,doc.baseURI); } catch { continue; }
        const path = url.pathname;
        if (url.host!==doc.location.host || url.protocol!==doc.location.protocol || (root && path.startsWith(root))) continue;
        const match = path.match(/^\/scripts\/extensions\/third-party\/([^/]+)\/.+\.(?:[cm]?js|ts|css)$/i);
        const name = match && extensionName(match[1]);
        if (!name) continue;
        const key = normalize(name);
        names.set(key, names.has(key) && names.get(key)!==name ? null : name);
    }
    return names;
}

function marked(el,names) {
    for (const attr of markers) {
        const tag = el.getAttribute(attr);
        const name = tag && names.get(normalize(tag.replace(/^third-party\//i,'')));
        if (name) return {name,via:'标记'};
    }
}

// 只认带边界的长前缀。短通用字、多个方向的匹配都不猜。
function prefix(el,names) {
    let found;
    for (const token of [el.id,...el.classList]) {
        if (!token || token.length>160) continue;
        const key = normalize(token);
        for (let n=key.length; n>=6; n=key.lastIndexOf('-',n-1)) {
            const part = key.slice(0,n);
            if (/^(?:extension[s]?|setting[s]?|plugins?|button|container|content|dialog|sillytavern|character|message)$/.test(part)) continue;
            const name = names.get(part);
            if (!name) continue;
            if (found && found!==name) return;
            found = name;
        }
    }
    if (found) return {name:found,via:'前缀推测'};
}

function counts(name) {
    return {name,sources:new Set(),nodes:0,visible:0,canvas:0,iframe:0,shownCanvas:0,shownFrame:0,
        filter:0,backdrop:0,will:0,moving:0,fixed:0,largest:0};
}

// 快照前按文档顺序划子树。实际插入点优先，新标记可另起一组，开放 shadow root 跟随宿主。
// 只计元素，不读节点文本、输入值、媒体地址、iframe 内部或 CSS content。
export function pageStructure(roots,{root,owners,existing}) {
    const doc=roots[0], names=registry(doc,root);
    const source = new WeakMap(), excluded = new WeakSet();
    const groups = new Map(), other = counts('');
    for (const tree of roots) {
        for (const el of tree.querySelectorAll('*')) {
            const tag = el.localName;
            const parent = el.parentElement || tree.host;
            if (/^(head|script|style|template|noscript|link|meta)$/.test(tag)) continue;
            // 聊天区和可编辑区域只计匿名几何量，连后代的标记也不查。宿主根不参与归属。
            const skip = excluded.has(parent) || el.id==='chat' || el.isContentEditable ||
                el.classList.contains('mes_text');
            if (skip) excluded.add(el);
            const host = el===doc.body || el===doc.documentElement;
            const direct = owners?.get(el);
            let from;
            if (!skip && !host) from = direct ? {name:direct,via:'插入'} : marked(el,names);
            if (!skip && !host && !from) {
                const inherited = source.get(parent);
                if (inherited?.via==='前缀推测') from = prefix(el,names) || inherited;
                else if (inherited && !(inherited.via==='插入' && existing?.has(el))) from = inherited;
                else from = prefix(el,names);
            }
            let row = other;
            if (from) {
                source.set(el,from);
                if (!groups.has(from.name)) groups.set(from.name,counts(from.name));
                row = groups.get(from.name);
                row.sources.add(from.via);
            }
            row.nodes++;
            if (tag==='canvas') row.canvas++;
            if (tag==='iframe') row.iframe++;
        }
    }
    return {
        visible(el,css,area,front,back,pseudo,animated) {
            const row = groups.get(source.get(el)?.name) || other;
            if (!pseudo) {
                row.visible++;
                if (animated) row.moving++;
                if (el.localName==='canvas') row.shownCanvas++;
                if (el.localName==='iframe') row.shownFrame++;
            }
            if (front) row.filter++;
            if (back) row.backdrop++;
            if (css.willChange && css.willChange!=='auto') row.will++;
            if (css.position==='fixed' && area>=.25) {
                row.fixed++;
                row.largest = Math.max(row.largest,Math.round(area*1000)/10);
            }
        },
        summary() {
            // 普通滤镜、可见画布等线索优先，隐藏的设置项再多也不挤掉它们。
            const hints = r=>r.filter+r.backdrop+r.shownCanvas+r.shownFrame+r.fixed+r.will+r.moving;
            const rows = [...groups.values()].sort((a,b)=>Number(!!b.filter)-Number(!!a.filter) ||
                hints(b)-hints(a) || b.visible-a.visible || b.nodes-a.nodes);
            const compact = row=>({...row,sources:[...row.sources]});
            return {rows:rows.slice(0,6).map(compact),omitted:Math.max(0,rows.length-6),other:compact(other)};
        },
    };
}

export function structureReport(data) {
    if (!data) return [];
    if (data.failed) return ['扩展页面结构未能识别'];
    const render = r=>[
        r.name ? r.name+'（'+r.sources.join('、')+'）' : '其余（含酒馆）',
        '元素 '+r.visible+'/'+r.nodes,'canvas '+r.shownCanvas+'/'+r.canvas,'iframe '+r.shownFrame+'/'+r.iframe,
        '滤镜 '+r.filter,'背景滤镜 '+r.backdrop,'will-change '+r.will,'动画或过渡 '+r.moving,
        '大固定层 '+r.fixed+(r.fixed?'（最大 '+r.largest+'%）':''),
    ].join('　');
    return [
        '扩展页面结构（含子树，元素和画布、框架为可见/全部，样式只计可见，大固定层≥25%）',
        ...data.rows.map(render),render(data.other),
        (data.omitted ? '另 '+data.omitted+' 个扩展未列出。' : '')+'仅开测前快照，前缀可能误认，数量不代表耗时。',
    ];
}
