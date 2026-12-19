// 每行依次为名字、精力、好奇、兴奋、困意。变化量在动作完成后结算。
// 耐心只针对人的打扰，追蝶不会替人消耗它。
const reactions = {
    ignore: ['继续发呆',0,0,-2],
    peep: ['睁一只眼',0,3,0,-2],
    ear: ['耳朵转过去',0,4,0],
    look: ['抬头目送',0,5,3],
    tip: ['尾尖抖起来',0,0,6],
    tilt: ['歪头研究',0,-4,2],
    test: ['慢慢伸一只爪',-2,0,4],
    duck: ['缩头退半步',0,5,12],
    sneak: ['贴地潜行',-3,0,5],
    coil: ['压低蓄力',-1,0,8],
    wiggle: ['扭两下又停住',-1,0,4],
    quit: ['算了，坐回去',0,0,-9],
    swat: ['飞快拍一下',-3,0,5],
    leap: ['向前短扑',-8,0,6],
    sky: ['跳起来双爪够',-13,0,8],
    bank: ['换脚横扑',-10,0,6],
    run: ['追跑一段',-9,0,5],
    again: ['落地再扑',-12,0,3],
    skid: ['一屁股坐下去',-4,0,-12],
    stretch: ['假装伸懒腰',-2,0,-10],
    seal: ['双爪轻轻按住',0,5,10],
    peek: ['抬爪偷看',0,-5,3],
    retry: ['松爪又想捞回来',-4,0,7],
    wait: ['盯着消失的地方',0,0,-4],
    find: ['跑过去找找',-5,-8,0],
    wash: ['洗脸时突然回看',0,-3,-7],
    free: ['松爪放走'],
    pause: ['再等一等'],
    rest: ['收好爪子'],
    surprise: ['打了个小喷嚏'],
};
export function settleChoice(temper,id) {
    const [,energy,curiosity,excitement,sleepiness] = reactions[id];
    temper.add({energy,curiosity,excitement,sleepiness});
}

// 保留未四舍五入的权重用于抽取，实验室按最大余数法显示整数百分比。
export function percentages(options) {
    const total = options.reduce((a,b)=>a+b.weight,0);
    const rows = options.map(({id,weight})=>({id,label:reactions[id][0],exact:100*weight/total}));
    let left = 100;
    for (const row of rows) left -= row.percent = Math.floor(row.exact);
    rows.sort((a,b)=>(b.exact-b.percent)-(a.exact-a.percent));
    for (let i=0;i<left;i++) rows[i].percent++;
    return rows.sort((a,b)=>b.exact-a.exact).map(({id,label,percent})=>({id,label,percent}));
}

export function consider(v, m, s) {
    const {energy:e,curiosity:c,excitement:x,sleepiness:z} = v;
    const {prev,stage,personality:p,flown,tracked,charged,miss,hit,surprise,seen} = s;
    const {dx,y,nearNose,turning,hover,room,height} = s;
    const options = [];
    const add = (id,w,why) => {
        if (w>0) options.push({id,label:reactions[id][0],weight:w,why});
    };
    const keen = p === '不肯认输', shy = p === '容易没兴趣', careful = p === '小心翼翼';
    const sleepy = z>=70;
    const bored = m.familiar * (shy ? 1.6 : keen ? .45 : 1);
    const push = (keen ? 1.5 : shy ? .78 : 1) * (1 + m.missed*(keen ? 1.3 : -.35)) *
        (1-.6*m.caught) * (sleepy && x<60 ? .45 : 1) * (1-.38*bored);
    const lose = 1 + bored + m.caught + (shy ? 1.45*m.missed : 0);
    const cool = id => prev===id ? .04 : s.before===id ? .21 : seen?.has(id) ? .55 : 1;
    if (!prev) {
        add('ignore', 3 + (z>70 ? 58 : 0) + (100-c)*.08 + m.familiar*18 + m.caught*19,
            z>70 ? '困得连耳朵都懒得转。' : m.familiar>.3 ? '又是这对翅膀，已经看过好多回了。' : '远处晃了一下，还是这里舒服。');
        if (z>=45) add('peep', z*.63,'还想睡，先睁开一只眼看看。');
        add('ear', 26 + (100-x)*.14, '翅膀还在远处，先转耳朵听听。');
        if (c>=20) add('look', c*.67 + x*.32, '头顶有东西掠过，眼睛先跟过去了。');
        return options;
    }
    if (hit) {
        if (prev!=='seal' && prev!=='peek') add('seal',1,'合爪时碰到翅膀了，轻轻带到地上。');
        else {
            if (prev==='seal' && c>=25 && !seen.has('peek')) add('peek',4,'爪子底下还在动，掀开一条缝看看。');
            if (prev==='peek') add('seal',1,'翅膀又扑了一下，再轻轻按住。');
            add('free',prev==='peek'?4:1,'翅膀在掌心轻颤，松开爪子。');
        }
        return options;
    }
    if (stage==='end') {
        add('rest',1,'这次看到这里就够了。');
        return options;
    }
    if (s.accident && miss && x>=48) {
        add('skid',1,'刚才冲得太急，落地时没收住。');
        return options;
    }
    if (surprise && !flown) {
        add('surprise',1,'鼻子突然发痒，走了一下神。');
        return options;
    }
    if (flown) {
        if ((c>=20 || x>=25) && !seen.has('wait')) add('wait',37,'还记得它最后飞走的方向。');
        if (e>=25 && c>=65 && room>=34 && !seen.has('find')) add('find',24*push,'那里好像还在动，过去闻闻。');
        if (tracked && !seen.has('wash')) add('wash',prev==='wait'?30:13,'追过一阵了，洗着脸还惦记刚才的方向。');
        add('rest',(prev==='wait'||prev==='find' ? 26 : 10)*lose,'蝶影已经没了，慢慢收爪。');
        return options;
    }

    // 出手前只知道眼前的方向和速度。落地时重新查看，包括反向、飞高和已经离开。
    const low = y > -89, close = dx<175 && dx>18;
    const ready = charged || miss;
    if (prev==='free' && x>=65 && e>=15) add('retry',62*push,'刚松开它就飞起来了，还想再捞一下。');
    if (miss && e>=32 && x>=65 && close && height>=180) add('again',74*push,keen?'扑空了，更想马上再试一次。':'还在爪子前面，后腿已经压好了。');
    if (miss && x<60) add('stretch',14*lose,'刚刚扑了个空，顺势把腰伸完吧。');
    if (nearNose && prev!=='duck' && s.before!=='duck') add('duck',92*cool('duck'),'它突然贴到鼻尖，下意识往后缩。');
    if (turning && e>=38 && x>=55 && dx<206 && height>=180) add('bank',53*push*cool('bank'),'蝶忽然掉头，换只脚蹬地截住它。');
    if (close && low && c>=35 && e>=10) add('test',cool('test')*(careful?51:24),'飞得这么低，先试试一只爪子够不够得到。');
    if (low && dx<152 && dx>44 && e>=12 && x>=25) add('swat',(prev==='swat'?.35:cool('swat'))*32*push,'从爪子边上擦过去了，拍一下。');
    if (low && dx>116 && room>20 && c>=45 && e>=20) add('sneak',cool('sneak')*(careful?54:29),'快落下来了，贴着地再近一点。');
    if (low && dx>54 && dx<217 && height>=180 && e>=25 && x>=30) add('leap',(ready?46:16)*push,'在低处横飞，向前一扑就能试试。');
    if (y<=-91 && y>=-214 && dx>30 && dx<185 && e>=42 && x>=45 && height>217) {
        add('sky',(ready?66:29)*push,'它飞高了，还有劲蹬地往上够。');
    }
    if (dx>165 && room>55 && e>=35 && x>=50) add('run',39*push*cool('run'),'它飞远了，前面还有一截跑道。');
    if (!ready && close && x>=30 && e>=25 && s.before!=='coil') add('coil',39*push*cool('coil'),'距离正好，先把重心压到后腿。');
    if (charged && x>=40 && prev!=='wiggle') add('wiggle',21,'还没找准时机，换一换后脚的支撑。');
    if (charged) add('quit',(z>=50?20:5)*lose,'等了半天也没找到好机会，坐回去算了。');
    if (x>=20 && close) add('tip',16*cool('tip'),'已经盯住了，只有尾巴尖藏不住。');
    if (c>=50 && hover) add('tilt',20*cool('tilt'),'它怎么停在半空了？换个角度看看。');
    if (c>=20 && y<-84) add('look',15*cool('look'),'翅膀又往上了，先用眼睛跟着。');
    add('pause',cool('pause')*(careful?15:7),'等它再靠近一点。');
    add('rest',lose*(sleepy?16:prev==='peep'?9:2.2),m.missed>.2?'刚才没够到，先歇一会儿。':'看够了，留在这里歇会儿。');
    return options;
}
