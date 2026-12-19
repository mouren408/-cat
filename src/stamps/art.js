// 每版共用一张 360 × 360 的画稿。票面按同一套坐标分切。
const paper = '#fff5d9', ink = '#364852', red = '#c95140', gold = '#f8c25f', leaf = '#357769';
export const repeat = (n, draw) => Array.from({ length:n }, (_,i) => draw(i)).join('');
const p = (fill,d,stroke='none',width=2) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
export const line = (stroke,d,width) => p('none',d,stroke,width);
export const dot = (x,y,r,fill=paper) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
export const box = (x,y,w,h,color,r=0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"/>`;
export const at = (x,y,art,s=1,a=0) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${art}</g>`;
export const ring = (n,art) => repeat(n,i=>at(0,0,art,1,i*360/n));
const star = (x,y,r=1) => at(x,y,p(paper,'M0 -10Q1 -1 8 0Q1 1 0 10Q-1 1 -8 0Q-1 -1 0 -10'),r);
export const paw = (x,y,r,angle,color=ink) => at(x,y,
    p(color,'M-13 7Q0 -14 13 7Q18 17 1 14Q-18 17 -13 7')+
    [-15,-6,5,15].map((x,i)=>dot(x,i===0||i===3?-3:-12,4.4,color)).join(''),r,angle);
const flower = (x,y,r,color) => at(x,y,ring(5,dot(0,-8,6,color))+dot(0,0,5,gold),r);
const pine = (x,y,r,color) => at(x,y,p(color,'M-2 0V-11H-15L-6 -25H-12L-4 -39H-9L0 -58L9 -39H4L12 -25H6L15 -11H2V0Z'),r);
const envelope = p(paper,'M-36 -22H36V24H-36Z','#9b6a55',1.8)+line('#b4745d','M-35 20L-10 0M35 20L10 0M-35 -20L0 6L35 -20')+
    dot(0,6,8,red)+paw(0,6,.32,12,paper);
const cloud = p(paper,'M0 0Q2 -10 18 -9C16 -29 47 -32 52 -12Q71 -16 76 -5Q98 -6 99 0Z');
const cat = p('#fff9ec','M-39 -9L-40 -37Q-37 -45 -14 -26Q-2 -30 14 -26Q39 -45 40 -36L39 -9L45 3L41 4L46 12L40 12Q38 27 6 29L-1 33L-5 29Q-32 29 -42 15L-39 12L-46 12L-42 4L-46 2Z','#584a43',2.6)+
    p('#b4a193','M-38 -35Q-32 -38 -16 -24Q-29 -21 -37 -11ZM38 -35Q32 -38 16 -24Q29 -21 37 -11Z')+
    p('#d1c1af','M-38 -7Q-34 -20 -14 -24Q-2 -21 -7 -6Q-14 13 -29 9ZM38 -7Q34 -20 14 -24Q2 -21 7 -6Q14 13 29 9Z')+
    line('#584a43','M-6 -27q-10 -11 1 -6l5 5q3 -12 9 -10l-3 10M-6 7q4 5 6 0q3 5 6 0',2.6)+
    [-1,1].map(s=>dot(s*18,0,4,'#385768')+dot(s*17,-1,1.2,'white')+line('#ea9b87',`M${s*20} 9h${s*7}`,4)+
        line('#584a43',`M${s*36} 6l${s*15} -3M${s*36} 10l${s*13} 3`)).join('');

// 在局部色块上刻排线，保留原先的简笔轮廓。
const shade = (fill,d) => p(fill,d)+'<g opacity=".55">'+p('url(#hatch)',d)+'</g>';
const rays = (x,y) => at(x,y,ring(84,line('#fff2cb77','M0 -26L1 -103',.65)));
function hills() {
    return box(0,0,360,360,'#ef9977') + rays(213,77) + dot(213,77,37,'#ffe69c') +
        at(108,60,cloud,.66)+at(9,127,cloud,.58)+at(307,74,cloud,.65)+
        shade('#c07463','M0 172L58 142L98 156L171 113L236 165L340 85L360 99V225H0Z')+
        p('#486582','M101 204L212 99L229 116L279 56L360 148V201Z')+
        shade('#334f6a','M279 56L360 148V195L308 150L306 131L285 106L292 102Z')+
        p(paper,'M229 116L279 56L323 106L298 98L301 112L277 95L265 109L262 96Z M190 121L212 99L229 116L211 111L206 117L204 113Z')+
        line(ink,'M279 58V18',3)+p(red,'M280 18Q293 12 315 21L307 30L315 38Q300 31 280 36Z',ink)+paw(295,26,.38,12,paper)+
        shade('#357673','M0 178Q30 133 92 179Q140 136 226 167Q332 116 360 145V360H0Z')+
        p('#86b4a3','M0 243Q82 141 213 203Q284 218 360 161V360H0Z')+
        shade('#dab667','M0 279Q76 199 176 230Q295 263 360 197V360H0Z')+
        p('#fff2c7','M226 201C331 202 327 225 265 240C181 265 358 262 326 311L287 360H184L279 302C309 281 127 267 248 232Q355 208 226 201')+
        shade('#275958','M0 234Q131 200 215 314L116 360H0ZM360 252Q319 283 318 360H360Z')+
        repeat(6,i=>pine(11+i*30,252-i*5,.75+(i%3)*.22,'#275958'))+
        pine(334,269,1.05,leaf)+pine(221,238,.68,leaf)+pine(200,243,.46,leaf)+
        repeat(6,i=>at(i*29-4,331-i*23,box(0,0,33,147,'#e59c62')+box(0,9,32,4,'#b55f34')+box(0,13,32,133,'url(#hatch)')+box(-2,0,35,9,'#ffebb7')))+
        paw(81,241,.63,-32,paper)+paw(110,221,.49,-12,paper)+paw(44,251,.4,-20,paper)+
        flower(172,322,.77,paper)+flower(155,344,.6,gold)+flower(345,326,.88,gold)+
        at(252,306,
            p('#b7a492','M9 11C34 -20 34 13 23 15Q39 16 38 28Q25 36 5 15Z',ink,1.6)+
            p(paper,'M-12 1Q-16 19 -10 25Q-5 29 -4 22L-5 17H4L3 25Q7 30 11 24Q17 7 9 1Z',ink,1.6)+
            at(-3,-2,cat,.48,-8))+
        at(88,87,shade('#263c54','M-64 0Q-44 1 -31 -3L-56 -48Q-29 -37 -7 -9Q23 -23 42 -17L58 -10L45 -7Q26 14 1 13L-32 47L-22 11L-60 27L-46 9Z')+
            line('#6f94a6','M-50 -43L-18 -8M-45 -42L-14 -10M-35 -36L-10 -11M-23 33L-6 12M-21 23L-10 11',.85)+
            p(paper,'M-11 4Q15 12 38 -9Q25 17 -11 4')+dot(35,-12,2.3)+p(red,'M13 -9Q23 -15 30 -11L22 -4Z')+
            line(leaf,'M55 -10Q65 7 57 29',3)+p(leaf,'M60 17Q32 4 43 19Q56 29 60 17')+flower(58,31,1,paper),1,-7)+
        star(30,37)+star(157,111,.75)+star(94,28,.68);
}

// 丝网印花。孔版阴影留出纸白，实色层和第二遍的网点错开半个线宽。
function garden() {
    const teal='#074c50', coral='#cf4026', yellow='#ffb52e', cream='#fff1ca';
    const mesh=(d,alpha=.55)=>`<g opacity="${alpha}">${p('url(#mesh)',d)}</g>`;
    const leafSky='M0 200Q63 137 179 182Q290 117 360 160V360H0Z';
    const grass='M0 165Q119 142 244 203Q315 224 360 199V360H0Z';
    const petals=(x,y,r,fill)=>at(x,y,ring(6,dot(0,-9,6,fill))+dot(0,0,5,teal),r);
    return box(0,0,360,360,'#51c3b5')+
        mesh('M0 0H360V16L122 51L0 144Z',.24)+
        at(88,87,ring(20,p(yellow,'M-2 -53L-5 -73L2 -71L3 -54Z'))+
            dot(0,0,49,yellow)+dot(0,0,42,'#ffcf40')+
            mesh('M-47 -10Q-17 59 46 12Q26 57 -10 49Q-47 41 -47 -10',.39)+
            line(teal,'M-22 2q6 -10 12 0M10 2q6 -10 12 0M-6 11q6 6 12 0',3)+
            dot(-25,10,5,coral)+dot(25,10,5,coral))+
        at(-5,155,cloud,.85)+at(119,55,cloud,.7)+at(290,126,cloud)+
        p(teal,leafSky)+p('#a6bf4a',grass)+mesh('M0 169Q118 150 244 208Q315 229 360 205V360H0Z',.36)+
        p(cream,'M0 357Q163 301 64 232Q18 197 181 176Q59 202 101 226Q228 308 71 360H0')+
        paw(63,326,1.04,30,coral)+paw(103,280,.9,1,coral)+paw(66,243,.74,-29,coral)+paw(86,211,.53,24,coral)+
        line(teal,'M270 87Q248 123 271 165',6)+
        at(269,85,repeat(7,i=>at(0,0,
            p(i%2?teal:cream,'M0 -6C-42 -39 -16 -73 0 -51C20 -69 37 -34 0 -6')+
            mesh('M-3 -6C-34 -36 -19 -67 0 -48Z',.44)+
            line(i%2?yellow:teal,'M0 -6L0 -45M0 -25L9 -37M0 -30L-9 -42',1.35),1,i*360/7))+dot(0,0,10,coral))+
        star(200,71)+star(327,32)+star(185,125,.7)+
        repeat(9,i=>petals(14+i*43,182+(i*29)%60,.32+(i%4)*.07,i%2?cream:coral))+
        repeat(5,i=>at(207+i*34,272+(i*18)%50,line(teal,'M0 0Q16 39 6 100',5)+p(teal,'M7 64Q-39 23 -1 33L10 54Q41 15 38 34Q31 52 7 64'),1.1,i*9-16))+
        petals(202,285,1.4,yellow)+petals(248,306,2.1,coral)+petals(282,242,2.9,cream)+petals(330,287,1.72,coral)+
        petals(298,337,1.22,yellow)+petals(144,319,.67,cream)+petals(26,263,.68,coral);
}

// 金箔只压在烫版的线和色块上，保留酒红色的哑光底。
function hearth() {
    const foil='url(#gilt)', bright='#fff2b2', burgundy='#531f31', bronze='#9a5420';
    const page = p('#fff6dd','M-57 -32Q-22 -44 0 -28Q30 -43 57 -32V29Q30 18 0 35Q-31 19 -57 29Z',bronze)+
        line('#bd853b','M0 -27V34')+repeat(5,i=>at(0,-16+i*8,line('#bb8142','M-45 0Q-24 -5 -10 0M11 0Q26 -5 45 -1',1.5)));
    const damask = repeat(12,i=>at(i*34,0,repeat(5,j=>at(0,j*36,
        line('#f9ac6059','M0 0L17 18L0 36L-17 18Z',.76)+dot(0,18,1.9,'#ffd5817d')))));
    const fire='M222 295Q204 267 230 246Q229 262 243 265Q237 249 267 207Q265 240 291 246L300 231Q333 271 310 294Z';
    return box(0,0,360,360,'#943344')+damask+
        box(0,143,360,22,burgundy)+box(0,143,360,7,foil)+box(0,154,360,1.3,bright)+
        box(0,164,360,161,'#522635')+box(0,315,360,45,'#973c36')+box(0,318,360,3,foil)+
        at(85,87,p('#23605c','M-32 -50H32C29 -15 7 -13 6 0C7 12 34 21 32 50H-32C-33 24 -6 9 -6 0C-7 -12 -34 -24 -32 -50Z',foil,3)+
            p(foil,'M-22 -26H22L0 0ZM-28 46Q0 5 28 46Z')+line(bright,'M0 0V27',2)+
            line(paper,'M-22 -44L-19 -34M-22 30L-17 22',3)+
            [-1,1].map(s=>box(-42,s*50-5,84,11,'#5d2931',4)+box(-44,s*57-4,88,8,foil,3)).join(''))+
        at(269,102,page,1,6)+at(269,94,page,1,-1)+at(269,87,page,1,-9)+
        p(paper,'M267 122Q246 53 286 18L336 32Q284 38 267 122Z',foil,2.3)+
        line(foil,'M136 94Q159 103 188 70T246 47M155 126Q176 130 189 115M133 39q32 4 33 -11q-1 -14 -11 -5',2)+
        box(182,166,174,153,'#9d3e38',5)+repeat(8,i=>at(183,181+i*18,line('#662e29','M0 0H172M'+(i%2?15:32)+' 0v18M'+(i%2?136:154)+' 0v18',1.1)))+
        box(176,160,185,17,foil,4)+box(179,166,183,2,bronze)+
        p('#321927','M199 314V253A70 62 0 0 1 339 253V314Z',foil,3)+
        p('#e4532f',fire,foil,2.5)+
        p(foil,'M235 299Q231 272 254 260Q253 277 268 271Q278 267 273 245Q306 282 287 299Z')+
        [-1,1].map(s=>at(268,302,box(-56,-9,112,18,'#743125',8)+dot(-48,0,7,foil),1,12*s)).join('')+
        at(94,284,p('#b45c35','M-83 16Q-75 -10 -44 0L37 0L83 18Q60 59 -71 45Z',foil,2.7)+
            p('#ffefcf','M-73 13C-34 12 -44 -29 -13 -23Q7 -23 19 4Q30 12 44 -24L62 -19Q59 32 -17 32Q-84 27 -73 13Z',bronze,2)+
            line(foil,'M44 -17L39 -42M59 -13L66 -37',3)+dot(39,-43,6,foil)+dot(66,-39,6,foil)+dot(45,2,3,ink)+
            dot(-18,-25,42,'#21605b')+line(foil,'M-60 -20C-61 -93 43 -75 19 -9C9 19 -38 14 -43 -12C-50 -51 6 -50 3 -20Q0 -5 -15 -9Q-29 -12 -20 -24',4.5))+
        [1,-1].map(s=>at(59,187,line(foil,'M0 0Q42 2 56 31M42 15Q56 -1 51 -9M18 4Q19 21 36 24',1.6)+dot(51,-9,3,foil),.68,s===1?0:156)).join('')+
        star(24,62)+star(125,188)+star(35,231,.7)+star(323,207,.7);
}

function desk() {
    const foil='url(#prism)', indigo='#202855', pearl='#edfbff';
    // 斜切膜的折面和星砂固定，流动的光带留给最外层。
    const facets=repeat(7,j=>repeat(7,i=>at(i*60,j*60,
        p(['#7acaff22','#7afaff2a','#ffc1ff20','#32227b36'][(i+j*3)%4],
            'M0 -36L30 0L0 36L-30 0Z')+
        p('#fff7ff19','M0 -36V0H-30Z'),1,(i+j)%2*90)));
    const dust=repeat(118,i=>at((i*139+11)%358,(i*i*21+i*17)%359,
        i%4 ? dot(0,0,.8+i%3*.37,pearl) : star(0,0,.32),.75));
    const die = p(foil,'M-44 -34L-22 -53H48Q56 -53 55 -44V25L34 45Z',indigo,3)+
        p('#9cb5eb','M37 -31L53 -47V26L38 43Z')+box(-47,-36,86,84,pearl,11)+
        line(indigo,'M-36 -36H28Q40 -36 40 -24V37Q40 48 27 48H-36Q-48 48 -48 36V-22Q-48 -36 -36 -36Z',3)+
        repeat(6,i=>dot(i%2?16:-23,-16+22*Math.floor(i/2),7,red))+dot(4,-45,5,red);
    const needle = p(foil,'M-4 73L-9 -55Q-6 -85 6 -62Q9 -48 -4 73Z',indigo,2.5)+line(indigo,'M-2 -55V-40',4);
    return box(0,0,360,360,'url(#foilBase)')+facets+dust+
        box(0,0,360,360,'url(#grooves)')+
        at(269,93,ring(40,line('#b6ffff88','M0 -64L2 -80',1.15)))+
        at(87,93,die,1,-13)+flower(35,42,1,paper)+flower(125,147,.78,paper)+flower(151,64,.56,red)+
        at(269,99,cat,.91,9)+
        at(269,93,line(foil,'M-57 10A58 58 0 0 1 50 -32M57 -10A58 58 0 0 1 -50 32',9)+
            p(foil,'M57 -20L61 -53L29 -30ZM-57 20L-61 53L-29 30Z'))+
        line('#ff8fba','M-9 159C104 159 131 233 74 243C2 264 35 185 91 213S151 316 204 301',6)+
        at(88,271,needle,1.14,35)+
        at(260,270,box(-78,-45,156,98,indigo,5)+box(-78,-51,156,98,foil,5)+
            box(-69,-41,138,25,'#8361ae',2)+paw(-52,-29,.56,-14,paper)+line(paper,'M-33 -28H54',3)+
            repeat(12,i=>dot(-53+i%6*21,3+Math.floor(i/6)*23,7,indigo)),.95,-12)+
        star(192,162)+star(322,182,.8)+star(28,306)+star(158,263,.85);
}

// 蓝晒留白，星月的光晕与远景一起印在画面上。
function sky() {
    const ice='#dcfeff', navy='#0c2150';
    const glow=(x,y,r)=>dot(x,y,r,'url(#halo)');
    const stars=[[314,55,1.3],[212,58,.7],[246,25,.72],[299,87,.58],[348,102,.86],[241,243,1.3],[299,243,2.5],[198,314,1],[244,324,1],[295,288,1.5],[330,301,.85],[207,266,.76],[321,184,1],[340,216,.68],[23,37,.9],[155,217,.9]];
    return box(0,0,360,360,'url(#dawn)')+
        glow(74,73,113)+rays(74,73)+dot(74,73,46,ice)+
        at(114,97,cloud,.85)+at(-20,119,cloud,.74)+
        p('#10427a','M0 172Q35 80 153 120Q124 176 0 172Z',ice,1.4)+
        line('#81dbe9','M0 171Q53 136 154 120M33 155L36 139M39 153L64 158M54 146L58 126M66 143L101 150M81 138L97 115M108 132L125 135',1.3)+
        p('url(#aqua)','M87 37C80 63 56 76 59 98A30 27 0 0 0 117 95Q116 80 87 37Z',navy,2.5)+
        line('white','M80 77Q66 91 72 102',6)+dot(87,110,4)+
        glow(268,76,96)+p(ice,'M289 28A62 62 0 1 0 332 119A57 57 0 0 1 289 28Z')+
        repeat(3,i=>at(268,81,line('#80dfff66','M-12 -72A73 73 0 0 0 -72 11',1),1+i*.1))+
        p('#22589a','M0 205L40 148L98 195L163 134L201 166L252 116L309 173L360 130V360H0Z','#8ddcf3',1.2)+
        p('#0a2758','M0 228L124 173L202 220L276 160L360 226V360H0Z','#638fb5',1.25)+
        repeat(9,i=>box(123+i*10,196+(i%3)*10,4,7,ice))+
        repeat(5,i=>pine(4+i*28,270-i*9,.65+i*.12,'#071c49'))+
        at(86,270,p('#beddee','M-36 -22H36V24H-36Z',ice,1.8)+
            line('#386093','M-35 20L-10 0M35 20L10 0M-35 -20L0 6L35 -20')+dot(0,6,8,navy)+paw(0,6,.32,12,ice),1.72,-12)+
        line('#87e7fc','M181 296Q243 237 300 243Q254 226 220 242M244 324L295 288L329 301',1.6)+
        stars.map(([x,y,r])=>glow(x,y,r*22)+star(x,y,r)).join('')+
        repeat(62,i=>dot(181+(i*37)%175,10+(i*61)%341,.6+i%4*.32,ice));
}

// 两页棉纸贯穿整版。四幅压花分别在自己的 180 × 180 里收笔，给单枚的票号和邮戳留出空白。
function hand() {
    const cotton = 'url(#cotton)', page = 'url(#page)';
    // 纸坯、模具高边和压痕都沿同一条轮廓走。缩小时仍能看见纸的厚度。
    const relief = (d, fill=cotton, h=1) =>
        at(1.7*h,3.1*h,p('#72543b32',d,'#76583f24',4*h))+
        at(h,1.8*h,p('#9f8872',d,'#80674f',1.4*h))+
        at(-.9*h,-1.1*h,p('#fffffd',d,'#fff',1.9*h))+
        p(fill,d,'#a58d74',.81*h);
    const crease = (d,w=1.25) => at(.8,1.1,line('#fff',d,w*1.45))+line('#9b8066',d,w);
    const sprout = relief('M0 0Q-34 8 -34 -20Q-9 -24 0 0ZM1 0Q3 -26 29 -26Q32 -4 1 0Z',page,.9)+
        crease('M-27 -15L0 0L22 -20M1 0Q7 8 1 29',1.6);
    const bloom = ring(5,relief('M0 0Q-10 -11 0 -16Q10 -10 0 0',cotton,.62))+dot(0,0,3,'#b6a089');
    const light = relief('M0 -10Q1 -1 8 0Q1 1 0 10Q-1 1 -8 0Q-1 -1 0 -10Z',cotton,.62);
    const book = 'M-6 20Q81 -4 180 34Q277 -4 366 20L365 308Q272 288 180 324Q91 289 -5 308Z';
    const leaves = at(0,21,relief(book,'#b49c80',1.2))+
        [16,12,8,4].map(y=>at(0,y,relief(book,'#e4d7c4',.46))).join('')+relief(book,page)+
        crease('M179 35Q176 187 179 323M183 35Q180 187 183 323',1.25)+
        crease('M9 29Q83 10 168 43V307Q86 278 9 295ZM351 29Q279 10 192 43V307Q275 278 351 295Z',.78)+
        `<g opacity=".42">${repeat(18,i=>at(0,i*14,crease('M17 44Q85 29 160 55M201 55Q274 29 343 44',.66)))}</g>`+
        at(38,164,sprout,.44,-29)+at(140,155,bloom,.68,18)+at(157,143,bloom,.36)+
        at(325,166,sprout,.45,28)+at(208,170,bloom,.52,9);
    // 21　听见铃声。铃舌、铃口和蝴蝶结用深浅不同的压痕分开。
    const bell = relief('M-10 -40C-26 -64 27 -64 10 -40L6 -46C15 -57 -15 -57 -6 -46Z',cotton,.8)+
        relief('M-8 -39C-47 -32 -26 1 -47 20Q-53 24 -48 30C-22 46 24 46 48 30Q52 26 46 20C27 2 46 -33 8 -39Z',cotton,1.44)+
        crease('M-44 20Q-1 8 44 20M-34 9Q-2 0 34 9M-26 -5Q-25 -22 -13 -25',1.65)+
        relief('M-46 28Q0 13 46 28Q9 48 -31 35Z','#c5b199',.63)+
        relief('M-11 27Q0 24 11 27C14 50 -14 50 -11 27Z',cotton,.87)+
        paw(2,-10,.59,-6,'#bca78d')+
        relief('M0 -37Q-46 -74 -41 -32Q-44 -17 -2 -33Q48 -12 40 -40Q41 -65 0 -37Z',cotton,.86)+
        crease('M-28 -43L2 -35L26 -42M-23 -33L0 -36L23 -32',1.2)+
        relief('M-8 -40Q-1 -44 7 -40L8 -31Q0 -26 -7 -31Z',page,.62);
    const call = at(90,99,bell,1.09,-14)+at(38,43,sprout,.53,-32)+
        crease('M38 84Q25 97 33 113M28 78Q13 95 21 114M139 50Q153 56 154 72M145 41Q162 49 163 65',2.1)+
        at(50,144,light,1.14)+at(143,126,light,.83)+at(60,161,light,.48);
    // 圆脸、双芽、布偶面罩和小小的山字嘴。顺毛时眼睛弯起来，落地时睁眼看书。
    const crown = 'Q-43 -24 -37 -39Q-33 -46 -17 -26L-10 -27Q-20 -43 -7 -38L0 -32Q8 -46 12 -38L10 -28L18 -26Q33 -45 37 -40Q43 -31 43 1';
    const features = closed => crease('M-35 -12L-33 -31L-23 -22M35 -12L33 -31L23 -22',1.65)+
        p('#b5a28a57','M-31 0Q-25 -14 -15 -13Q-3 -10 10 -13Q25 -16 31 0Q34 14 22 17Q10 18 0 6Q-10 19 -21 17Q-34 15 -31 0')+
        (closed ? crease('M-23 3q7 8 14 0M9 3q7 8 14 0',2.8) :
            [-16,16].map(x=>`<ellipse cx="${x}" cy="3" rx="4.2" ry="6" fill="#39667c"/>`+dot(x+1,1,1.3,'#fff')).join(''))+
        line('#e6967e','M-24 13h5M19 13h5',5.6)+
        crease('M-6 12Q-3 17 0 11Q3 17 6 12',2.2)+
        crease('M-35 8l-6 -2M-35 13l-7 1M35 8l6 -2M35 13l7 1',1.7);
    const ruff = 'L49 8L44 9L49 15L43 16L45 22Q31 32 12 33L8 37L3 35L-4 38L-7 34Q-32 34 -45 22L-43 17L-49 14L-44 10L-49 7Z';
    const stroke = at(80,99,relief('M-43 1'+crown+ruff,cotton,1.2)+features(true),1.26,-10)+
        relief('M187 -9L143 3Q129 4 116 15L75 38C59 47 65 63 80 59L114 44Q112 58 125 58Q131 68 144 63Q151 71 165 62L187 48Z',page,1.03)+
        crease('M114 44L128 35M125 58L137 49M144 63L151 57M73 43Q80 43 83 51M101 25l5 7',1.45)+
        at(26,48,light,.91)+at(154,108,light,.62)+at(147,134,bloom,.65);
    // 23　同一外轮廓包住背、头和两只一样长的前腿。后腿折在肚皮下，页沿从掌后经过。
    const kitten = 'M-78 21C-110 20 -118 -14 -100 -38Q-93 -49 -80 -42Q-71 -35 -84 -19Q-90 -9 -76 -6Q-62 -14 -43 -10'+
        crown+
        'L49 8L43 9L48 15L43 16L46 21Q42 26 34 28Q36 34 33 49C31 66 6 65 8 48L8 43Q0 45 -9 43L-10 49C-12 66 -37 65 -35 48L-34 43Q-74 48 -78 21Z';
    const resting = at(114,96,relief(kitten,cotton,1.52)+features(false)+
        crease('M-77 24Q-81 0 -66 -5M-105 -20Q-93 -29 -85 -24M-108 -10L-99 -14M-61 11Q-68 17 -64 25M-61 37Q-56 34 -50 37',1.6)+
        crease('M-45 18Q-36 30 -10 31L-6 35L-2 33L3 36L8 31Q24 31 38 24M-34 44Q-34 39 -32 37M-9 44L-9 39M8 44L9 39M34 44L34 38',1.7)+
        crease('M-27 59l1 -5M-19 59l1 -5M16 59l1 -5M24 59l1 -5',1.3),.91)+
        at(72,34,light,.82)+at(54,48,light,.52);
    // 24　夹在右页的燕尾书签，线头绕回气眼，下面压着一枝小花。
    const tag = 'M-25 -38L-15 -53H15L25 -38V67L0 49L-25 67Z';
    const ribbon = at(83,96,
        at(2.6,4,p('#76533668',tag,'#7f664441',3))+p('#c64d3d',tag,'#903831',1.35)+
        p('#df6550','M-22 -37L-14 -50H14L22 -37L9 51L0 44L-21 59Z')+
        `<g stroke-dasharray="2.2 3.3">${line('#ffd7af','M-20 57V-36L-12 -48H12L20 -36V57L0 43Z',1.35)}</g>`+
        dot(0,-34,6,'#842d25')+dot(0,-34,4.9,'#ffe3b8')+dot(0,-34,3,'#81523d')+
        line('#ab3e30','M0 -34C-29 -91 13 -93 1 -34Q7 -71 26 -82',2.55)+
        line('#ffab81','M-1 -34C-22 -85 9 -84 1 -34',.96)+
        dot(0,4,17,'#ffdeb4')+paw(0,4,.64,-8,'#b74332')+line('#ffe3bf','M-10 29H10M-5 34H5',1.2),1,-14)+
        crease('M109 125Q114 75 141 60M119 91Q117 73 126 68M130 74Q143 76 151 69',1.72)+
        at(140,56,bloom,.88,12)+at(123,74,bloom,.58)+at(148,77,bloom,.44)+at(33,118,light,.8);
    return `<defs>
        <linearGradient id="cotton" x2=".36" y2="1"><stop stop-color="#fffefa"/><stop offset=".72" stop-color="#fff9ee"/><stop offset=".96" stop-color="#e3d7c3"/><stop offset="1" stop-color="#c2b39f"/></linearGradient>
        <linearGradient id="page" x2=".22" y2="1"><stop stop-color="#fffaf0"/><stop offset=".55" stop-color="#eee3d1"/><stop offset="1" stop-color="#e3d6c2"/></linearGradient>
        </defs>`+box(0,0,360,360,'#cdb99f')+leaves+
        call+at(180,0,stroke)+at(0,180,resting)+at(180,180,ribbon);
}

// 蓝墨水纹、折线和背印的倒影从格子底下透出来。信、灯塔、帆船和缆桩分别完整地落在一枚票里。
function boat() {
    const blue='#134f70', sea='#2689a3', redInk='#d74c35', white='#fffef7';
    const fold = d => `<g stroke-dasharray="5 3.8">${line(redInk,d,1.45)}</g>`;
    const sheet = (d,fill=white,w=1.65) => p(fill,d,blue,w);
    const bird = line(blue,'M-14 -5Q-4 -6 0 3Q4 -6 15 -7',2.3);
    // 25　从对岸飞来的回信。纸背的折角、航空信封和火漆有各自的版色。
    const letter = sheet('M-58 -24L-5 -65Q0 -69 6 -65L58 -24V39H-58Z','#65afc6')+
        at(-4,-25,sheet('M-44 40V-27H28L44 -11V40Z','#fffdf3')+
            sheet('M28 -26L28 -11H44Z','#a3d5e0',1.1)+
            repeat(4,i=>line(sea,`M-34 ${-15+8*i}h${42+i%2*10}`,1.65))+
            paw(26,2,.57,13,redInk),1,-6)+
        sheet('M-58 -24L0 11L58 -24V42H-58Z','#f8ffffed')+
        p('#8ecfe973','M-57 -23L-12 4L-57 41ZM57 -23L12 4L57 41Z')+
        line(blue,'M-57 41L-13 4M57 41L13 4',1.35)+fold('M-52 -15L0 18L52 -15')+
        repeat(10,i=>line(i%2?redInk:sea,`M${i*11-52} 39l6 -5`,2.8))+
        dot(0,10,12,'#ac3529')+dot(-.7,8.5,11,'#ec6547')+paw(-1,8,.43,-14,white);
    const mail = at(85,89,letter,1.05,-11)+at(142,39,bird,.91,9)+at(116,23,bird,.53,-8);
    // 26　近岸灯塔和对岸的房子之间留一道可以通船的水口。
    const lighthouse = sheet('M-20 2L-11 -61H11L20 2Z')+
        p(redInk,'M-13 -49L12 -53L14 -39L-15 -35ZM-17 -23L16 -27L18 -13L-19 -9Z')+
        p('#11426031','M4 -60H11L20 2H9Z')+
        box(-4,-12,8,14,blue,4)+dot(0,-33,3,blue)+
        sheet('M-10 -64V-81H10V-64Z','#fff3b5')+
        line(blue,'M-19 -70H19M-19 -64V-72M19 -64V-72M0 -80V-65M0 -90V-99',1.4)+
        sheet('M-20 -65H20L15 -59H-15Z',blue)+sheet('M-16 -81L0 -94L16 -81Z',redInk)+dot(0,-99,2.45,redInk);
    const shore = at(71,72,bird,.82,-10)+at(40,49,bird,.67,-7)+at(18,65,bird,.5,16)+
        p('#639e9f','M-4 118L22 90L42 112L62 119Z')+
        at(27,112,sheet('M-10 -11H9V4H-10Z')+sheet('M-14 -10L0 -21L14 -10Z',redInk)+box(-3,-6,5,9,blue))+
        at(113,128,lighthouse,1.02)+
        p('#256985','M-3 108L22 112L37 120L52 125L-3 125ZM67 142L94 116L123 118L145 104L186 102V142Z')+
        p(blue,'M74 142L104 128L125 130L149 120L184 117V142Z')+
        line('#b2e9e5','M90 128L99 122L119 124M134 117L148 109L178 106M12 117L32 121',1.7)+
        line(white,'M36 128H68M58 143H179M94 148H153M24 155H57',1.8);
    // 27　折纸的尖、帆和船底都留在左下。背面的淡彩倒影只画到水线以下。
    const sailboat = sheet('M14 83L79 71L166 78L89 117Z','#5097ad')+
        sheet('M27 92L79 29L149 87L89 122Z')+
        p('#82d0df9e','M79 30L89 121L148 87Z')+p('#f8a88775','M79 30L129 92L148 87Z')+
        line(blue,'M79 29L89 118M79 29L107 108',1.6)+fold('M34 93L76 42L134 88')+
        sheet('M79 30L116 20L84 10L77 13Z','#e55b42')+dot(92,20,3.1,white)+
        paw(68,80,.73,-13,redInk)+
        sheet('M14 83L88 111L166 78L132 129L51 132Z')+
        p('#65bece7a','M16 85L88 111L51 131Z')+p('#84b7d18a','M88 111L132 129L164 80Z')+
        line(blue,'M51 132L88 111L132 129',1.5)+fold('M26 93L88 117L155 88');
    const sail = `<g opacity=".28" transform="translate(0 194) scale(1 -.46)">${sailboat}</g>`+
        repeat(8,i=>line('#c7f9ff98',`M${16+i%4*14} ${136+i*5}q23 -3 45 0t52 0`,1.2))+
        line(white,'M12 118Q18 113 33 117M29 131Q84 138 117 131M42 141H85M126 135H159',2.2)+
        sailboat+at(46,156,line(white,'M-23 0Q-6 -19 12 -1L23 -9V10L12 0Q-8 18 -23 0Z',1.65)+dot(-14,0,2,white),.81,5);
    // 28　桩头和两圈缆绳是前景。岸边的小猫在栈桥后面探出脸。
    const kitten = sheet('M-40 6Q-41 -17 -34 -35Q-30 -39 -17 -23L-8 -24Q-16 -37 -4 -32L0 -28Q10 -41 10 -24L17 -23Q32 -41 35 -34Q39 -25 40 2L45 10L41 10L44 18L38 18L34 24L35 30Q35 40 23 40Q11 40 11 31L11 28Q-1 33 -11 28L-11 31Q-11 40 -23 40Q-35 40 -35 30L-34 24L-38 18L-44 18L-41 11L-45 9Z','#fff8e9',2.35)+
        p('#b2b4ac','M-34 -12L-31 -28L-21 -20ZM34 -12L31 -28L21 -20ZM-28 3C-23 -18 -15 -8 0 -9Q25 -18 27 4Q21 24 0 9Q-24 25 -28 3Z')+
        [-1,1].map(s=>dot(s*14-2,5,4.1,blue)+dot(s*14-1,4,1,white)+line('#ef9880',`M${s*19} 15h${s*5}`,5)).join('')+
        line(blue,'M-5 13Q-3 18 0 13Q3 18 5 13M33 9l5 -2M33 13l6 1M-33 9l-5 -2M-33 13l-6 1',1.8)+
        line(blue,'M-34 24Q-32 19 -24 19M-12 23L-11 28M11 28L12 23M23 19Q32 18 34 24M-27 39V34M-20 39V34M20 39V34M27 39V34',1.45);
    const rope = d => line(blue,d,9.4)+line('#f3714e',d,6.4)+
        `<g stroke-dasharray="3 5">${line('#ffd4a3',d,2.1)}</g>`;
    const dock = sheet('M16 122L86 76L187 77V184H75L16 146Z','#b1c8c2')+
        sheet('M16 122L86 76L187 77V129L69 154Z','#ffdeb2')+
        line('#855e4e','M33 130L110 76M51 141L139 77M72 153L169 76M98 148L186 95M15 130L70 164M70 154V179',1.5)+
        line(white,'M92 106L127 83M110 124L131 107M137 96L154 82M36 118L82 88',1.35)+
        sheet('M30 116L53 101H90L104 115L76 133L39 131Z','#2c7a88')+
        sheet('M39 64H74L78 115Q54 127 35 115Z',blue)+
        line('#78bcc7','M43 72L41 107M48 72V101',2)+
        sheet('M28 53Q26 42 57 42T85 53L83 65Q55 79 29 64Z','#307e94',2)+
        sheet('M28 53C27 38 84 38 85 53C85 66 28 66 28 53Z','#b6e3dd',2)+
        line(white,'M35 51Q55 42 75 51',1.7)+
        rope('M10 139Q21 110 36 99Q55 107 77 99')+
        rope('M37 85Q57 93 76 85Q101 72 120 96Q139 113 151 81')+
        at(129,51,kitten,.94,-5);
    return `<defs>
        <pattern id="ruled" patternUnits="userSpaceOnUse" width="15" height="15">${line(blue,'M0 15V0H15',.54)}</pattern>
        <linearGradient id="tide" x2=".22" y2="1"><stop stop-color="#eef2df"/><stop offset=".42" stop-color="#a3e8ef"/>
        <stop offset=".78" stop-color="#44a9c2"/><stop offset="1" stop-color="#207b99"/></linearGradient>
        </defs>`+box(0,0,360,360,'url(#tide)')+
        dot(268,76,50,'#ff9571')+dot(268,76,44,'#ffbc8b')+
        repeat(11,i=>line('#ffffffad',`M207 ${81+4*i}h110`,1.25))+
        at(-26,69,cloud,.9)+at(118,91,cloud,1.09)+at(296,85,cloud,.98)+
        p('#529cab9c','M0 139L110 127L151 87L211 118L274 90L360 119V155H0Z')+
        p('#297e986e','M0 116L39 104L95 120L151 101L222 133L306 121L360 84V149H0Z')+
        p('#509fbf9c','M0 123Q160 137 257 119L360 128V360H0Z')+
        `<g opacity=".33">${box(0,0,360,360,'url(#ruled)')}</g>`+
        p('#88f4ee56','M0 126Q100 143 179 126T360 129V360H0Z')+
        repeat(23,i=>line(i%3?'#ffffff8f':'#1f709091',`M-12 ${83+i*13}Q99 ${201+i*5} 204 ${148+i*9}T384 ${174+i*10}`,i%3?.98:2))+
        p('#f7fffd2e','M0 151Q99 240 360 150L360 205Q150 272 0 195Z')+
        fold('M-5 56L87 108L172 202L265 146L369 74M-6 267L99 160L276 314L366 217')+
        mail+at(180,0,shore)+at(0,180,sail)+at(180,180,dock)+
        [[20,168],[73,152],[145,135],[163,219],[31,234],[22,326],[196,244],[324,160],[250,175],[187,38],[110,332],[225,346]]
            .map(([x,y],i)=>star(x,y,i%3?.68:.99)).join('');
}

function tree() {
    const dark='#143735', bark='#402f22', fern='#45705a', straw='#fbdfa0', snow='#fff2cb', rust='#c65326', sun='#f3a638';
    // 木口上用刀刻掉的部分留纸白。年轮有偏心，笔锋在两端收细。
    const cut = (d,w=1.2) => line(straw,d,w);
    const ringCut = (r,i,color) => at(0,0,
        p('none',`M${r} 0C${r} ${r*.57} ${r*.46} ${r*.99} 0 ${r}S${-r*.94} ${r*.64} ${-r} 0
        S${-r*.56} ${-r*1.03} 0 ${-r}S${r} ${-r*.51} ${r} 0Z`,color,i%4?1.08:2.7),1,13*i);
    const leafBlade = color => p(color,'M0 0Q-27 -15 -2 -44Q22 -16 0 0Z',dark,1.7)+
        cut('M0 2Q-4 -17 -2 -35M-2 -10L-10 -20M-2 -21L5 -29M-2 -13L6 -22',1.3);
    const autumn = p(rust,'M0 0L-22 -6L-15 -10L-30 -26L-13 -23L-15 -31L-6 -22L0 -46L8 -23L19 -33L16 -21L32 -26L16 -10L22 -6Z',bark,1.8)+
        cut('M0 9V-33M-20 -19L0 -5L21 -18M-7 -10L-11 -20M9 -10L11 -19',1.55);
    const bench = at(0,0,
        line(dark,'M-37 -38L-34 11M33 -38L36 11M-45 -5L-48 11M45 -5L48 11M-47 1H46',4.5)+
        [-35,-24,-10].map((y,i)=>box(-48-i*2,y,96+i*4,9,dark,1)+cut(`M-42 ${y+4}q28 -2 58 0t24 -1`,1.45)).join(''));
    const curl = p(snow,'M-46 18Q-56 -14 -21 -25Q16 -30 35 -5Q57 21 22 31Q-18 40 -46 18Z',dark,2.7)+
        p('#b99870','M-43 3Q-31 -19 -14 -20Q-31 5 -8 10Q-34 23 -43 3Z')+
        at(12,1,cat+dot(-18,0,4.6,'#d1c1af')+dot(18,0,4.6,'#d1c1af')+
            line(dark,'M-24 -1q6 6 12 0M12 -1q6 6 12 0',3),.54,12)+
        p(snow,'M-45 -3Q-37 25 0 15C28 10 31 35 -8 34Q-53 36 -45 -3Z',dark,2.3)+
        line(bark,'M-36 15L-26 24M-28 18L-19 25M-4 21L4 23',1.5);
    const window = box(125,39,215,141,dark,5)+box(131,45,203,126,straw)+
        dot(240,100,36,sun)+dot(240,100,30,'#f6bd54')+
        repeat(17,i=>at(240,100,p('#bb6529','M-1 -39L0 -53L1 -39Z'),1,i*10-80))+
        p(fern,'M130 114L177 80L214 114L255 97L307 67L336 94V173H130Z')+
        repeat(11,i=>at(130+i*20,115-(i%4)*3,pine(0,0,.32+(i%3)*.12,dark)))+
        box(131,111,204,59,sun)+repeat(8,i=>cut(`M132 ${112+i*4}h200`,.76))+repeat(7,i=>cut(`M139 ${147+i*3}h184`,1))+
        line(dark,'M186 45V169M292 45V168M130 65H335M130 170H339',4.5)+at(242,153,bench,.9);
    return box(0,0,360,360,dark)+
        at(181,181,repeat(50,i=>ringCut(42+i*4.55,i,i%5?'#ad9357':'#f2d795')))+
        window+
        p(bark,'M-6 363Q58 264 57 181Q54 86 8 -7H40Q62 78 120 71L175 -9H195Q157 70 153 113Q153 174 240 175Q320 186 366 29V95Q326 233 245 219Q150 203 143 261L178 365Z',dark,4)+
        repeat(17,i=>cut(`M${3+i*10} 366Q${116+i*1.4} ${139+i*3} ${114+i*5} ${103+i*6}Q${148+i*10} ${208-i*2} 275 ${214-i*2}`,i%3?.9:2))+
        repeat(9,i=>cut(`M${68+i*5} 180Q${66+7*i} ${54+i*9} ${14+i*3} -8`,1.12))+
        repeat(8,i=>cut(`M${110+i*6} ${139+i*3}Q${101+i*5} 98 ${176+i*3} -6`,1.6))+
        line(dark,'M10 166Q76 144 99 113L103 62M67 143L48 82M100 110L144 89',7)+
        cut('M10 166Q76 144 99 113L103 62M67 143L48 82M100 110L144 89',2)+
        [[38,108,1.28,-32],[44,94,1.34,11],[79,128,1.16,-27],[99,74,1,-24],[102,69,1.06,31],[111,103,1.34,54],[57,147,.93,-75],[149,54,.83,27],[115,154,.97,38]]
            .map(([x,y,s,a],i)=>at(x,y,leafBlade([fern,'#abd17e','#78a457'][i%3]),s,a)).join('')+
        at(260,264,dot(0,0,90,bark)+repeat(12,i=>ringCut(52+i*3.2,i,i%3?straw:sun))+
            dot(0,0,51,dark)+at(0,2,curl,.92,-6))+
        p(snow,'M198 210Q224 171 262 178Q337 181 349 248Q339 233 333 234Q333 248 329 247Q324 248 322 224Q293 178 244 195Q225 201 198 210Z',dark,1.7)+
        repeat(18,i=>at(333+(i%4)*9,145+i*12,dot(0,0,i%3?1.4:2.8,snow)))+
        at(96,284,p(straw,'M-67 -21Q-26 -35 0 -17Q26 -35 67 -21V31Q25 20 0 38Q-30 20 -67 31Z',dark,3)+
            line(bark,'M0 -17V37M-61 22Q-25 14 -5 28M5 28Q25 15 62 22',1.9)+
            repeat(6,i=>line(bark,`M-56 ${-13+i*5}q26 -8 46 2m19 1q19 -9 47 -4`,1.06))+
            at(2,18,autumn,1.34,23),.99,9)+
        at(37,233,autumn,.94,-24)+at(149,232,autumn,.72,61)+at(113,204,leafBlade(sun),.9,-67)+
        at(49,344,leafBlade(rust),.71,62)+at(17,275,leafBlade(sun),.78,20)+
        [[159,183],[204,242],[319,21],[264,224],[299,245],[193,322],[12,23],[63,24]].map(([x,y])=>star(x,y,.55)).join('');
}

const scenes = { hills, garden, hearth, desk, sky, hand, boat, tree };
export const scene = key => scenes[key]();
export const svg = (view, art) => `<svg aria-hidden="true" viewBox="${view}" stroke-linecap="round" stroke-linejoin="round">${art}</svg>`;

const seal =
    '<g fill="none" stroke="currentColor"><circle r="55" stroke-width="3"/><circle r="49"/><circle r="35" stroke-dasharray="2 4" stroke-width="4"/></g>'+
    paw(0,2,1.35,0,'currentColor')+ring(12,dot(0,-42,2,'currentColor'));
export const postmark = svg('-60 -60 120 120',seal);

export const mascot = svg('0 0 300 147',
    line('#997f5b','M9 126Q132 122 285 127M49 134H97M152 134H259',1.5)+
    p('#fff6df','M125 118C83 116 46 130 32 103Q25 73 49 71Q68 72 68 93L114 89Z','#584a43',3)+
    p('#b7a08d','M60 78C38 56 19 95 44 113Q43 93 66 89Z')+
    p('#fffbef','M85 119Q61 99 78 71Q98 39 152 66Q214 46 219 98L214 113Q222 131 180 124Z','#584a43',3)+
    at(169,57,cat,1.28,6)+at(152,102,envelope,1.07,-6)+
    [117,193].map(x=>at(x,101,p('#fffbef','M-14 -6Q-21 16 0 13Q20 14 13 -7','#584a43',3)+line('#9b877a','M-4 9V5M4 9V5'))).join('')+
    at(247,63,seal,.59,19)+line('currentColor','M231 75q9 -6 23 0t33 1M232 82q9 -6 23 0t33 1M233 89q9 -6 23 0t33 1',1.6)+
    line('#c68850','M79 29V46M71 37H87M47 52V62M42 57H52',3));
