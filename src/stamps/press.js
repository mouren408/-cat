import { stamps } from './catalog.js';
import { scene, paw, svg, at, dot, line, box, ring, repeat } from './art.js';
import { finishes, stock } from './finishes.js';

const ivory = '#fff6d7';
const use = id => `<use href="#${id}"/>`;
const tint = (color, art) => `<g color="${color}">${art}</g>`;
const type = (x,y,text,size,fill,font='mono') =>
    `<text class="${font}" text-anchor="middle" x="${x}" y="${y}" font-size="${size}" fill="${fill}">${text}</text>`;

// 小块纹理在首次翻开时生成一次。纤维和墨斑固定在纸上，翻页时无需逐帧滤镜。
let grain;
function texture() {
    if (grain) return grain;
    const tile = document.createElement('canvas');
    tile.width = tile.height = 256;
    const ctx = tile.getContext('2d');
    if (!ctx) return '';
    let seed = 983;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pixels = ctx.createImageData(256,256);
    const bytes = pixels.data;
    for (let i=0;i<bytes.length;i+=4) {
        const light = random() > .55;
        const n = random();
        // 不为每个像素单独分配数组。仍按同一种子、同一顺序写入四个通道。
        bytes[i] = light ? 255 : 68;
        bytes[i+1] = light ? 251 : 39;
        bytes[i+2] = light ? 222 : 12;
        bytes[i+3] = (light ? 108 : 80)*n*n;
    }
    ctx.putImageData(pixels,0,0);
    for (let i=0;i<1750;i++) {
        const x=random()*256, y=random()*256, length=random()**3*18;
        const a=random()*Math.PI;
        ctx.strokeStyle = random()<.45 ? '#72441f47' : '#fffde38c';
        ctx.lineWidth = .25+random()*.85;
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.quadraticCurveTo(x+length*.3*Math.cos(a),y-1+length*.3*Math.sin(a),
            x+length*Math.cos(a),y+length*Math.sin(a));
        ctx.stroke();
    }
    return grain = tile.toDataURL();
}

// 以圆孔中心为准排齿，横竖交点共用圆孔。复用孔线做凹边、透光的纸毛和阴影。
// 直接裁纸，不为每张纸绘整幅亮度蒙版。偶奇规则下，纵排跳过已由横排打过的 9 个交点。
const perforated = new Map();
function sheetClip(holes,r) {
    const key = holes + ':' + r;
    if (perforated.has(key)) return perforated.get(key);
    const arc = 'm-'+r+' 0a'+r+' '+r+' 0 1 0 '+(2*r)+' 0a'+r+' '+r+' 0 1 0 -'+(2*r)+' 0Z';
    let d = 'M0 0H408V464H0Z';
    for (let band=0; band<3; band++) {
        for (let i=0; i<=2*holes; i++) {
            const t = i*180/holes;
            d += 'M'+(+(24+t).toFixed(3))+' '+(52+band*180)+arc;
            if (i%holes) d += 'M'+(24+band*180)+' '+(+(52+t).toFixed(3))+arc;
        }
    }
    const svg = '<clipPath id="perforated" clipPathUnits="userSpaceOnUse"><path clip-rule="evenodd" fill-rule="evenodd" d="'+d+'"/></clipPath>';
    perforated.set(key,svg);
    return svg;
}
function perforations({holes, radius:r, rim, edge, fuzz}) {
    const row = repeat(2*holes+1, i => {
        const x = +(i*180/holes).toFixed(3);
        return `M${x} 0m-${r} 0a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 -${2*r} 0Z`;
    });
    const cross = repeat(3,i => at(24,52+i*180,use('row')) + at(24+i*180,52,use('row'),1,90));
    return `<path id="row" d="${row}"/>
        <g id="cuts">${cross}</g>
        ${sheetClip(holes,r)}
        <g id="rims" fill="none">
          <use href="#cuts" stroke="${rim}" stroke-width="1.38" opacity=".71" y=".48"/>
          <use href="#cuts" stroke="${edge}" stroke-width="1.25" opacity=".94" y="-.45"/>
          <use href="#cuts" stroke="#fffae8" stroke-width="2" stroke-dasharray=".16 2.1 .35 5.6" opacity="${fuzz}"/>
        </g>`;
}

const petal = line('currentColor','M0 -4C-13 -15 1 -26 4 -15S-2 -8 0 -4Z',.53);
const rosette = ring(32,petal) + ring(16,dot(0,-11,.65,'currentColor'));
const target = line('currentColor','M-7 0H7M0 -7V7M-4 0a4 4 0 1 1 8 0a4 4 0 1 1 -8 0',.68);
const ribbon = repeat(7,i=>at(0,i*1.35,line('currentColor','M0 0Q10 -10 20 0T40 0',.48)));
function patterns(plain) {
    return `<pattern id="pulp" patternUnits="userSpaceOnUse" width="152" height="152">
        ${!plain && texture() ? `<image width="152" height="152" href="${grain}"/>` : ''}
    </pattern>
    <pattern id="screen" patternUnits="userSpaceOnUse" width="3.35" height="3.35" patternTransform="rotate(27)">
        ${dot(.85,.85,.69,'#30180e47')}${dot(2.5,2.5,.55,'#ffedb74f')}
    </pattern>
    <pattern id="hatch" patternUnits="userSpaceOnUse" width="10" height="3.1" patternTransform="rotate(-29)">
        ${line('#3b1e19','M0 .3H10',.54)}${line(ivory,'M0 1H10',.48)}
    </pattern>
    <pattern id="lathe" patternUnits="userSpaceOnUse" width="40" height="18">
        ${tint('#fff6cd',at(0,5,ribbon))}
    </pattern>
    <pattern id="weave" patternUnits="userSpaceOnUse" width="40" height="18">
        ${tint('#85633e',at(0,5,ribbon))}
    </pattern>
    <linearGradient id="light" x2=".92" y2=".28">
        <stop stop-color="#753800" stop-opacity=".06"/><stop offset=".1" stop-color="#fffde8" stop-opacity=".06"/>
        <stop offset=".29" stop-color="#fffade" stop-opacity=".16"/><stop offset=".56" stop-color="#fffade" stop-opacity="0"/>
        <stop offset=".92" stop-color="#6f4116" stop-opacity=".08"/><stop offset="1" stop-color="#fff8dc" stop-opacity=".21"/>
    </linearGradient>
    <g id="rosette">${rosette}</g>`;
}

function blank(f) {
    return `<g id="blank">
        ${box(0,0,180,180,'url(#blind)')}
        <g opacity=".12">${box(0,0,180,180,'url(#weave)')}</g>
        <g opacity=".17">${at(90,90,tint(f.edge,use('rosette')),3.8)}${at(90,89,tint(f.rim,use('rosette')),3.8)}</g>
        <rect x="6" y="6" width="168" height="168" fill="none" stroke="${f.edge}" opacity=".68" stroke-width="1.6"/>
        <rect x="5" y="5" width="168" height="168" fill="none" stroke="#74604355" stroke-width=".8"/>
    </g>`;
}

// 轻轻错开红版，深色轮廓留出一丝青红套色。只作用在当前一张静态画稿上。
const register = `<filter id="register" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">
    <feOffset dx=".62" dy="-.35" result="offset"/>
    <feColorMatrix in="offset" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0 1" result="red"/>
    <feColorMatrix in="SourceGraphic" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0 1"/>
    <feComposite in2="red" operator="arithmetic" k2="1" k3="1"/>
</filter>`;

// 整版和单枚共用一枚日期戳，先压下浅色纸边，再拓不均匀的印泥。
function cancellation(date) {
    const arcs = line('currentColor','M-39 -11a40 40 0 0 1 78 0M-39 11a40 40 0 0 0 78 0',2.5)+
        line('currentColor','M-34 -11a35 35 0 0 1 68 0M-34 11a35 35 0 0 0 68 0M-42 -10H42M-42 10H42',1.25);
    const waves = repeat(4,i=>at(38,i*6-8,line('currentColor','M0 0q11 -6 22 0t22 0t22 0',1.6)));
    return arcs + waves + paw(0,-21,.48,0,'currentColor') +
        box(-36,-9,72,18,'#fff4d14a')+
        type(0,4,date.replaceAll('-','.'),12,'currentColor')+
        type(0,25,'小书房',10,'currentColor','serif');
}
function impression(date, finish) {
    const image = cancellation(date);
    return `<g class="imprint">
        ${at(.3,1.1,tint(finish==='cyan'?'#142650':'#fff5d9c2',image))}
        <g mask="url(#dry)">${tint(({cyan:'#d6feff',holo:'#292550',gold:'#6d2a22',watercolor:'#465c86'})[finish]||'#843327',image)}</g>
    </g>`;
}

export function plates(plain = false) {
    return `<svg aria-hidden="true" width="0" height="0" style="position:absolute">${paperDefs(plain)}</svg>`;
}

export function paperDefs(plain = false) {
    return `<defs>
        ${patterns(plain)}${register}
        <mask id="dry" maskUnits="userSpaceOnUse" x="-48" y="-48" width="165" height="96">
            ${box(-48,-48,165,96,'#dbdbdb')}
            ${box(-48,-48,165,96,'url(#pulp)')}
            <path stroke="#262626" stroke-width=".85" stroke-dasharray="2 3 .3 7 1 4"
                d="${repeat(52,i=>'M-46 '+(i*2-53)+'l160 12')}"/>
        </mask>
    </defs>`;
}

// 同一画稿用于版纸、单枚放大和整版放大。只在可见页面装载对应的插画。
function plate(sheet) {
    const f=finishes[sheet.finish];
    const overprint = {
        engraved:box(0,0,360,360,'url(#screen)'),
        screen:box(0,0,360,360,'url(#linen)'),
    }[sheet.finish] || '';
    const art = scene(sheet.art);
    const print = overprint ? `<g filter="url(#register)">${art}</g>` : art;
    return `<defs>${stock(sheet)}${perforations(f)}${blank(f)}
        <g id="illustration">
            <svg width="360" height="360" viewBox="0 0 360 360" overflow="hidden">${print}${overprint}</svg>
        </g></defs>`;
}

function imprint(sheet, page, data) {
    const {palette,ink,name,label}=finishes[sheet.finish];
    const gold=sheet.finish==='gold';
    const title=gold?'url(#bronze)':palette[1];
    const code=String(page+1).padStart(2,'0');
    const emblem=tint(palette[0],use('emblem'));
    const rails=[12,396].map((x,i)=>at(x,232,
        at(-173,0,use('band'))+at(83,0,use('band'))+
        type(0,3,'LITTLE STUDY POST  ·  '+code,8.5,palette[i],'micro'),1,i?90:-90)).join('');
    const names = sheet.ids.map((id,i)=>{
        const x=24+i%2*180, y=i<2?44:429;
        const item=data[id];
        if (!item) return stamps[id][2] ? '' : type(x+90,y,'№ '+id.padStart(4,'0'),10,ink,'micro');
        return type(x+45,y,stamps[id][0],stamps[id][0].length>5?12:14,gold?title:palette[i],'serif')+
            type(x+134,y,item.date.replaceAll('-','.'),12.6,ink);
    }).join('');
    return rails+tint(ink,at(12,52,target)+at(396,52,target)+at(12,412,target)+at(396,412,target))+
        type(63,20,'№ LS–'+code,11,palette[0])+
        type(204,21,sheet.title,14.5,title,'serif')+
        at(136,15,emblem,.56)+at(272,15,emblem,.56)+
        palette.map((c,i)=>box(310+i*11,12,9,8,c)).join('')+
        line(gold?'url(#gilt)':ink,'M24 28H384M24 436H384',gold?1.4:.58)+
        paw(35,448,.36,-15,palette[1])+
        type(102,451,'酒馆小书房制版',10,ink,'serif')+
        type(255,451,name,10,title,'serif')+
        type(331,451,label,9,ink,'micro')+names;
}

// 色层上保留纸基的纤维和斜射光，光膜不跟着画稿重新栅格化。
function surface(f,w,h) {
    return `<g opacity="${f.light}">${box(0,0,w,h,'url(#light)')}</g>
        <g opacity="${f.grain}">${box(0,0,w,h,'url(#pulp)')}</g>`;
}

export function pane(sheet, page, data, delays) {
    const f=finishes[sheet.finish];
    const blanks = sheet.ids.map((id,i)=>{
        if (data[id] && !delays[i]) return '';
        // 即使关闭动效，也仅给未收到的位置保留素版。
        const cover = delays[i] ? `<g class="reveal" style="--delay:${delays[i]}ms">${use('blank')}</g>` : use('blank');
        return at(i%2*180,Math.floor(i/2)*180,cover);
    }).join('');
    const dates = sheet.ids.map(id=>data[id]?.date).filter(Boolean);
    const mark = dates.length===sheet.ids.length ? at(341,370,impression(dates.sort().at(-1),sheet.finish),.86,-18) : '';
    const artwork = at(24,52,use('illustration')+blanks+line(f.rim,'M0 0H360V360H0Z',.9));
    return svg('0 0 408 464',plate(sheet)+
        `<g clip-path="url(#perforated)">
            ${box(0,0,408,464,'url(#paper)')}
            ${artwork}
            ${surface(f,408,464)}
            ${imprint(sheet,page,data)}${mark}${use('rims')}
            <rect x=".5" y=".5" width="407" height="463" fill="none" stroke="${f.rim}" opacity=".5"/>
        </g>
        <use href="#cuts" fill="none" stroke="${f.rim}" opacity=".5" stroke-width=".8" y=".28"/>`);
}

export function picture(sheet) {
    return svg('0 0 360 360',use('illustration')+surface(finishes[sheet.finish],360,360));
}

// 放大票沿四条边撕开，孔距随版张变化。
function torn({holes,radius}) {
    const r=radius*1.6;
    const edge=(n,length,x,y)=>repeat(n,()=>{
        const step=length/n/2-r;
        return `l${step*x} ${step*y}a${r} ${r} 0 0 0 ${2*r*x} ${2*r*y}l${step*x} ${step*y}`;
    });
    return 'M3 3'+edge(holes,214,1,0)+edge(holes+4,250,0,1)+
        edge(holes,214,-1,0)+edge(holes+4,250,0,-1)+'Z';
}
export function print(sheet, i, item) {
    const f=finishes[sheet.finish], teeth=torn(f);
    const id=sheet.ids[i], color=sheet.finish==='cyan'?'#0d2951':f.palette[i];
    // 水彩纸留白，不压原来的深底扭索纹。票名和细框用同一色墨。
    const water = sheet.finish==='watercolor';
    const border = water
        ? line(color,'M13 13H207V243H13Z',.7)
        : box(11,11,198,234,sheet.finish==='holo'?'url(#grooves)':'url(#lathe)');
    const accent=({gold:'url(#gilt)',holo:'url(#prism)',cyan:f.ink,watercolor:color})[sheet.finish]||ivory;
    const view=[i%2*180,Math.floor(i/2)*180,180,180].join(' ');
    const trim = at(36,221,use('emblem'),.78)+at(184,221,use('emblem'),.78);
    // 单枚的右下角给「顺毛」的脸和「回邮」的火漆多留些空白。
    const [postX,postY,postScale] = id==='22' || id==='25' ? [172,174,.73] : [163,160,.86];
    const motif = item ? `
        ${box(11,11,198,234,water ? color+'20' : color)}
        ${border}
        <svg x="20" y="20" width="180" height="180" viewBox="${view}">${use('illustration')}</svg>
        ${line(accent,'M20 20H200V200H20Z',water ? .85 : 1.3)}
        ${line(water ? f.edge : accent,'M24 24H196V196H24Z',.55)}
        ${box(20,20,56,20,color)}
        ${type(48,34,'№ '+id.padStart(4,'0'),11,ivory)}
        ${water ? '' : box(52,204,116,35,color)}
        ${tint(water ? color : ivory,trim)}
        ${type(110,228,stamps[id][0],stamps[id][0].length>5?16:19,accent,'serif')}
        ${at(postX,postY,impression(item.date,sheet.finish),postScale,-16)}` : at(20,32,use('blank'));
    return svg('0 0 220 256',`<defs><clipPath id="torn"><path d="${teeth}"/></clipPath></defs>
        <g clip-path="url(#torn)">
            ${box(0,0,220,256,'url(#paper)')}${motif}
            ${surface(f,220,256)}
            ${line(f.rim,teeth,.84)}
            <path d="${teeth}" stroke="${f.edge}" opacity="${f.fuzz}" stroke-width="2.6" stroke-dasharray=".4 1.5 .3 4" fill="none"/>
        </g>`);
}
