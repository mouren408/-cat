import { busyReport, sourceReport } from './busy.js';
import { paintReport } from './paint.js';

// 猫动作只接受这里列出的名称。不要收集 DOM 文本、事件目标、指针轨迹或统计快照。
const names = {
    awake:'歇着', idle:'睡觉', walk:'走路', hop:'跳跃', dash:'小跑', home:'回窝',
    sniff:'嗅闻', look:'张望', wash:'洗脸', stretch:'伸腰', doze:'打盹', peek:'探头',
    chase:'追球', catch:'拍球', moth:'看飞蛾', nesting:'踩垫', butterfly:'追蝶',
    leaf:'追叶', sunspot:'光斑', cricket:'小虫', tailGame:'追尾巴', visit:'靠近',
    poke:'轻点', lift:'拎起', rub:'摸摸', rubback:'蹭手', land:'落地', away:'走开',
    askHand:'挽留', nibble:'抱手', bristle:'炸毛', angry:'甩尾', meow:'叫声', guard:'护肚',
    slap:'拍爪', dizzy:'晕乎', send:'拉杆', write:'写字', seal:'盖章', reading:'读字',
    shake:'抖毛', nuzzle:'蹭蹭', quickWash:'舔毛', glance:'回望', tapBack:'顶手',
    perch:'落脚', approach:'走近', greet:'招呼', tidy:'理毛', lick:'舔爪', place:'选窝',
    transfer:'转场', punch:'打孔', dice:'骰子', oops:'失误', paused:'暂停', hidden:'隐藏',
};
export function actionName(key) {
    return Object.hasOwn(names, key) ? names[key] : '其他';
}
export const switches = {fps30:'猫猫降到 30 帧', snap:'关掉补间只换原画', pause:'暂停猫猫', plain:'邮票特效全关',
    cssOff:'临时关掉页面上所有 CSS 动画和模糊'};
const kinds = ['未换画','换原画','换补间'];
const segments = ['走动','开册和翻页','镭射'];

// 角标常态每秒汇总一次，帧循环只入队。以帧结束时刻判断是否落在最近 10 秒。
export function liveWindow() {
    const queue = [];
    return {
        add(now, dt) { queue.push({now,dt}); },
        read(now) {
            let first = 0, sum = 0, count = 0, max = 0, slow = 0;
            while (first < queue.length && now - queue[first].now >= 10000) first++;
            if (first) queue.splice(0,first);
            for (const frame of queue) {
                if (now - frame.now < 1000) {
                    sum += frame.dt;
                    count++;
                }
                if (frame.dt > max) max = frame.dt;
                if (frame.dt > 50) slow++;
            }
            return {fps:sum ? Math.round(1000*count/sum) : null, max, slow};
        },
    };
}

export function summarize(times) {
    if (!times.length) return null;
    const sorted = times.slice().sort((a,b) => a-b);
    const at = q => sorted[Math.ceil(sorted.length*q)-1];
    return {median:at(.5), p95:at(.95), max:at(1), slow:sorted.filter(dt=>dt>50).length};
}

const ms = n => Math.round(n*10)/10;
function line(name, part) {
    const stats = summarize(part.times);
    if (!stats) return name+'　未采到';
    const {median,p95,max,slow} = stats;
    const {counts,peak} = part;
    return name+'　'+[median,p95,max].map(ms).join('/')+'　'+slow+'/'+part.times.length+
        '　'+peak+'　原/补 '+counts[1]+'/'+counts[2];
}

// 同一次检查只保留三个阶段的帧间隔和汇总。开册、点击和拖动另取短窗口，避免把等待算成操作。
export function trial() {
    const empty = () => ({times:[], counts:[0,0,0], max:0});
    const parts = segments.map(empty);
    const active = {open:empty(), turn:empty(), drag:empty()};
    const windows = Object.values(active);
    const slowActions = new Map();
    const longFrames = [];
    let turns = 0, autoTurns = 0, dragged = false, swept = false;
    function put(part, dt, action, kind) {
        part.times.push(dt);
        part.counts[kind]++;
        if (dt > part.max) {
            part.max = dt;
            part.peak = actionName(action)+'·'+kinds[kind];
        }
    }
    return {
        mark(event, now, automatic = false) {
            if (event === 'turn') {
                turns++;
                if (automatic) autoTurns++;
            }
            if (event === 'drag') {
                if (automatic) swept = true;
                else dragged = true;
            }
            active[event].until = now + (event === 'drag' ? 360 : 800);
        },
        sample(stage, now, dt, action, kind, work = {}) {
            if (!(dt > 0)) return;
            put(parts[stage],dt,action,kind);
            // 在不重复的三段里，保留每种动作在哪类画面上卡过，避免只看最长的孤例。
            if (dt > 50) {
                const label = stage===0 && action==='paused' ? '开册前' : segments[stage];
                longFrames.push({now,dt,stage:label,before:stage===0,work});
                const name = actionName(action);
                if (!slowActions.has(name)) slowActions.set(name,[0,0,0]);
                slowActions.get(name)[kind]++;
            }
            // 第一帧若卡住超过 800 ms，仍要记入触发它的操作。
            // 同一帧可能跨过开册和手动翻页，第二次操作不能抹去第一次。
            // 每类窗口内只记一次；上面的三段仍严格互斥。
            for (const window of windows) {
                if (now-dt < window.until) put(window,dt,action,kind);
            }
        },
        report(info, elapsed, reason) {
            const options = Object.keys(switches).filter(k=>info.flags[k]).map(k=>switches[k]);
            if (info.reduced) options.push('系统减少动态');
            const seconds = Math.round(elapsed/100)/10;
            const duration = info.quick ? '6 秒快测'+(seconds===6 ? '' : '（实测 '+seconds+' 秒）') : seconds+' 秒';
            const autoDrag = info.flags.plain || info.reduced ? '自动对照（无扫光）' : '自动扫光';
            const lines = [
                '卡顿小检查 · '+info.version+' · '+duration+' · '+reason,
                '屏幕 '+info.screen+' · 视口 '+info.view+' · DPR '+info.dpr+
                    (info.silent ? ' · 无角标' : ' · 角标 1 Hz'),
                '布偶 '+info.scale+'% · 闲时'+info.idle+' · '+(options.join('、')||'无对照开关'),
                'P50/P95/最长(ms)　>50/总帧　最慢帧动作·换画　原画/补间次数',
            ];
            if (info.quick) lines.push(line('开册前',parts[0]));
            else lines.push(
                ...parts.map((part,i)=>line(segments[i],part)),
                '操作窗口（翻页 '+turns+' 次，手动 '+(turns-autoTurns)+'，自动 '+autoTurns+'）'+
                    (dragged ? '手拖' : '')+(swept ? (dragged ? '＋' : '')+autoDrag : ''),
                line('开册',active.open),line('翻页',active.turn),line('拖动',active.drag),
            );
            if (slowActions.size) {
                const detail = [...slowActions].map(([name,counts])=>name+' '+counts.join('/'));
                lines.push('长帧（未换/原/补）'+detail.join('　'));
            }
            lines.push(...busyReport(longFrames), ...sourceReport(longFrames,info.trace),
                ...paintReport(info.paint), 'UA '+info.ua);
            return lines.join('\n');
        },
    };
}

// WKWebView 的标准 UA 包含平台及系统版本。保留常见浏览器和宿主版本，不带自定义后缀。
export function browserUA(ua) {
    const parts = ua.match(/\b(?:Mozilla|AppleWebKit|Version|Safari|Chrome|Chromium|CriOS|FxiOS|Firefox|Edg|TauriTavern|Tauri|tt)\/\d+(?:\.\d+)*|\bMobile\/\d+[A-Z]\d+\b|\((?:(?:iPad|iPhone|iPod touch); CPU (?:iPhone )?OS [\d_]+ like Mac OS X|Macintosh; Intel Mac OS X [\d_.]+|X11; Linux (?:x86_64|aarch64)|Windows NT [\d.]+; Win64; x64)\)|Android [\d.]+|\(KHTML, like Gecko\)/gi);
    return parts?.join(' ').slice(0,300) || '未知';
}
