import { at, dot, line, box, ring, repeat } from './art.js';

// 工艺是版张的印刷参数，和收集编号、解锁、存档分开。
// holes 是每枚一边的孔距数，ink 用于版铭和日期，paper 是纸基，blank 是未印区。
export const finishes = {
    engraved: {
        name:'凹版胶印', label:'INTAGLIO', ink:'#644c36', rim:'#654522', edge:'#fffce7',
        palette:['#a14a36','#34536c','#23675e','#93532e','#d8a657','#453833'],
        holes:24, radius:1.68, grain:.62, light:1, fuzz:.68,
        paper:['#f3dfb6','#fffae7','#f9edce','#fff7dc','#ebd4a9'],
        blank:['#fff8e5','#f3e7cb','#e2d4b6'],
    },
    screen: {
        name:'丝网套色', label:'SCREEN', ink:'#243f42', rim:'#8e572c', edge:'#ffefce',
        palette:['#bc4126','#065c60','#6c4429','#ae3125','#ffae1d','#173d43'],
        holes:19, radius:2.35, grain:.86, light:.42, fuzz:.98,
        paper:['#dcbf80','#fff0c4','#ffe9b8','#fff2cf','#ddbe85'],
        blank:['#ffefc6','#f9e3b4','#e4c783'],
    },
    gold: {
        name:'金箔烫印', label:'GOLD FOIL', ink:'#673933', rim:'#9a5f1d', edge:'#fffef9',
        palette:['#852f39','#572636','#285654','#7f3032','#e7b145','#b78435'],
        holes:24, radius:1.76, grain:.23, light:.38, fuzz:.48,
        paper:['#ede3d0','#fffefd','#fffdf6','#ffffff','#e1d7c4'],
        blank:['#fffefa','#fffaf0','#eee4d3'],
    },
    holo: {
        name:'镭射全息', label:'HOLO', ink:'#263865', rim:'#344576', edge:'#efffff',
        palette:['#503478','#174c64','#74365e','#243762','#72e6de','#ea8ad5'],
        holes:30, radius:1.33, grain:.115, light:.28, fuzz:.09,
        paper:['#acb8eb','#f9e4ff','#b2f2f2','#f7fbd2','#c1bcf3','#ffe2f7','#b0e7fa','#faf6ff','#bac2ed'],
        blank:['#f6fcff','#d8e4f4','#a6b7d6'],
    },
    cyan: {
        name:'蓝晒夜光', label:'CYANOTYPE', ink:'#c8e8f9', rim:'#020e37', edge:'#87dfff',
        palette:['#aae8ff','#defcff','#98dadb','#d9f4ff','#4887b2','#365782'],
        holes:22, radius:1.63, grain:.36, light:.13, fuzz:.53,
        paper:['#0c1a3c','#264a73','#102c58','#244571','#0c1942'],
        blank:['#204270','#1a3461','#0e2046'],
    },
    emboss: {
        name:'素纸压凸', label:'BLIND RELIEF', ink:'#665649', rim:'#927d6c', edge:'#fff',
        palette:['#976257','#6e584b','#775e52','#556677','#dab1a5','#c1b6a6'],
        holes:20, radius:2.04, grain:.38, light:.18, fuzz:1,
        paper:['#ede5d8','#fffef8','#f8f4eb','#fffef8','#ded2c1'],
        blank:['#faf7ef','#ece6dc','#d7cdbc'],
    },
    watercolor: {
        name:'透明水彩', label:'WATERCOLOR', ink:'#526e8b', rim:'#879fba', edge:'#fffef9',
        palette:['#a4536c','#476788','#75648e','#457669','#f3cc87','#a2c9e8'],
        holes:24, radius:1.64, grain:.32, light:0, fuzz:.8,
        paper:['#e5ecf3','#fffef9','#fffcf5','#fffbf4','#f1e8ed'],
        blank:['#fffefb','#f3f5f7','#d5e2ed'],
    },
    wood: {
        name:'木口木刻', label:'END GRAIN', ink:'#3c392b', rim:'#372c20', edge:'#fff1c4',
        palette:['#843c20','#1f413d','#965020','#153c43','#e29539','#688071'],
        holes:18, radius:2.34, grain:.81, light:.22, fuzz:.94,
        paper:['#c69864','#fae5b6','#f1d6a2','#fce7b9','#c59d60'],
        blank:['#f8e6bb','#f0daab','#cfac75'],
    },
};
const gradient = (id, stops, x2=1,y2=.6) =>
    `<linearGradient id="${id}" x2="${x2}" y2="${y2}">`+
        stops.map((color,i)=>`<stop offset="${i/(stops.length-1)}" stop-color="${color}"/>`).join('')+
    '</linearGradient>';

const gilt = 'url(#gilt)';
const frost = '#b4f9ff';
// 细金线要有暗部和一条高亮反射，标题则压深，白纸上也能读清。
// 保留不同原画使用的颜料。将来换成闪卡纸基，原画的专色依旧有效。
const coatings = gradient('gilt',['#ad6222','#ffd874','#fffad1','#da9334','#fbc65b','#fff4ac','#bb7029','#ffe886','#ac6517'],.8,.4)+
    gradient('bronze',['#623316','#a45810','#efa93d','#854318','#c18c31','#6e3913'],.9,.13)+
    `<pattern id="mesh" patternUnits="userSpaceOnUse" width="4.2" height="4.2" patternTransform="rotate(32)">
    ${dot(1.9,1.9,1.38,'#153e43')}</pattern>
    <pattern id="linen" patternUnits="userSpaceOnUse" width="3" height="3">
    ${line('#47100038','M0 0H3M0 0V3',.55)}${dot(1,1,.7,'#fff2c144')}</pattern>`+
    gradient('prism',['#83f6ff','#fffaf4','#ffbcee','#dfe8ff','#63fcff','#fffbc1','#f5d6ff','#a1e7ff'],.91,.48)+
    gradient('foilBase',['#453686','#175a9d','#12899b','#27579b','#342365'],.25,1)+
    `<pattern id="grooves" patternUnits="userSpaceOnUse" width="5" height="2.35" patternTransform="rotate(-38)">
        ${line('#fbf8ff55','M0 1H5',.54)}</pattern>`+
    gradient('dawn',['#83e9f4','#2e86bd','#2052a2','#101f63','#0b1d52'],.89,.45)+
    gradient('aqua',['#faffff','#96edf8','#3393c0'],.5,1)+
    `<radialGradient id="halo"><stop stop-color="#c1ffff" stop-opacity=".88"/>
    <stop offset=".36" stop-color="#77faff" stop-opacity=".36"/>
    <stop offset="1" stop-color="#5abfff" stop-opacity="0"/></radialGradient>`;


const diamond = (color,r) => line(color,`M0 -${r}L${r*.68} 0L0 ${r}L-${r*.68} 0Z`,1);
const bloom = ring(6, dot(0,-10,6,'#cd422a'))+dot(0,0,5,'#f9af21');
const spark = '<path d="M0 -17Q2 -2 14 0Q2 2 0 17Q-2 2 -14 0Q-2 -2 0 -17" fill="currentColor"/>';
const sprig = '<path d="M0 0Q10 -17 16 -15Q17 -10 0 0Q10 17 16 15Q17 10 0 0" fill="#b77c2c"/>';
// 版铭两侧和单枚票名共用同一枚小花饰。
function insignia(finish) {
    switch(finish) {
    case 'emboss': return ring(6,line('currentColor','M0 0Q-9 -7 0 -16Q9 -7 0 0',1.5))+dot(0,0,3,'currentColor');
    case 'watercolor': return line('currentColor','M-18 -3L0 4L18 -4L11 8H-10ZM-13 -1L-1 -10L13 -2M-1 -10L0 4M-10 8L0 4L11 8',1.65);
    case 'wood': return repeat(5,i=>at(0,0,line('currentColor','M-16 1Q-14 -19 1 -16C22 -14 19 19 1 16Q-16 14 -16 1Z',2),1-i*.19,i*29));
    case 'screen': return bloom;
    case 'gold': return ring(8,line(gilt,'M0 -2C-15 -18 0 -22 2 -10Q3 -6 0 -2Z',1.65))+dot(0,0,3,gilt);
    case 'holo': return diamond('#405289',19)+diamond('#ffffff',14)+at(0,0,spark,.74);
    case 'cyan': return dot(0,0,25,'url(#halo)')+spark+ring(4,dot(7,7,1.8,frost));
    default: return '<use href="#rosette"/>';
    }
}
function band(finish) {
    switch(finish) {
    case 'emboss': return repeat(4,i=>at(11+i*22,0,insignia('emboss'),.42));
    case 'watercolor': return repeat(3,i=>at(i*30,0,line('#7096bf','M0 -2q7.5 -6 15 0t15 0',1.5)+line('#b7a6cb','M0 3q7.5 -6 15 0t15 0',1)));
    case 'wood': return repeat(18,i=>line('currentColor',`M${i*5} 5l4 -${8+2*Math.sin(i)}`,2.4));
    case 'screen': return repeat(6,i=>line(i%2?'#cb4631':'#196168',`M${i*15} 4l6 -8`,5));
    case 'gold': return line('#b37b27','M0 0H90',.9)+repeat(5,i=>at(i*17+3,0,sprig,.45));
    case 'holo': return repeat(7,i=>at(6+i*13,0,diamond(i%2?'#fff':'#6170a5',7),.86,90));
    case 'cyan': return line('#62a5cd','M0 1L21 -4L29 4L49 0L77 -5L90 2',.8)+
        [[0,1],[21,-4],[29,4],[49,0],[77,-5],[90,2]].map(([x,y])=>dot(x,y,1.55,frost)).join('')+at(49,0,spark,.45);
    default: return box(0,-5,90,10,'url(#weave)');
    }
}

export function stock(sheet) {
    const f = finishes[sheet.finish];
    const [center,middle,rim] = f.blank;
    return gradient('paper',f.paper)+coatings+
        `<radialGradient id="blind"><stop stop-color="${center}"/><stop offset=".76" stop-color="${middle}"/>
            <stop offset="1" stop-color="${rim}"/></radialGradient>
        <g id="emblem">${insignia(sheet.finish)}</g>
        <g id="band" color="${f.ink}">${band(sheet.finish)}</g>`;
}
