// 每行对应一次严格超过 50 ms 的回调间隔。仅汇总固定类别，不记录回调名、参数和 DOM。
const labels = {
    timer:'定时器', raf:'rAF', mutation:'MutationObserver', storage:'写入', stats:'统计刷新',
    cat:'叫猫走动', album:'邮票', resize:'ResizeObserver', settings:'请求保存设置', probe:'检查自身',
};
const round = value => Math.round(value * 10) / 10;

export function busyReport(frames) {
    const heading = '长帧时我们在忙什么';
    if (!frames.length) return [heading+'　没有超过 50 ms 的帧'];
    const totals = [];
    const costs = frames.map(() => 0);
    for (const [key,label] of Object.entries(labels)) {
        let calls = 0, sum = 0, peak = 0;
        for (const [i,frame] of frames.entries()) {
            const entry = frame.work[key];
            if (!entry) continue;
            calls += entry.calls;
            sum += entry.ms;
            peak = Math.max(peak, entry.ms);
            costs[i] += entry.ms;
        }
        if (calls || ['timer','raf','mutation','storage','stats'].includes(key))
            totals.push(label+' '+calls+'/'+round(sum)+'/'+round(peak));
    }
    const span = frames.reduce((total, frame) => total + frame.dt, 0);
    const spent = costs.reduce((a,b) => a+b, 0);
    const quiet = costs.filter(cost => cost <= 3).length;
    const max = Math.max(...costs);
    const worst = frames[costs.indexOf(max)];
    const lines = [
        heading+'（次数/合计ms/单帧最高ms）'+totals.join('　'),
        '长帧内已测回调 '+round(spent)+'/'+round(span)+' ms，≤3 ms '+quiet+'/'+frames.length+' 帧'+
            (max ? '，最忙在'+worst.stage+' '+round(max)+'/'+round(worst.dt)+' ms' : ''),
    ];
    if (frames.length >= 3) {
        // 只给长帧终点之间的间隔，不据此断言存在周期性定时器。
        const gaps = frames.slice(1).map((f,i) => f.now - frames[i].now).sort((a,b) => a-b);
        const gap = q => round(gaps[Math.ceil(gaps.length*q)-1]);
        lines.push('相邻长帧间距 P10/P50/P90（ms）'+[.1,.5,.9].map(gap).join('/'));
    }
    // 欢迎页的周期性停顿可能被一两次很重的开册盖过去，前六秒单看。
    const before = frames.filter(f=>f.before);
    const baseCost = costs.slice(0,before.length);
    const baseSpent = baseCost.reduce((a,b)=>a+b,0);
    const baseSpan = before.reduce((sum,f)=>sum+f.dt,0);
    if (before.length && before.length < frames.length)
        lines.push('开册前长帧内已测回调 '+round(baseSpent)+'/'+round(baseSpan)+' ms');
    const mostlyIdle = quiet >= frames.length*.9 && spent <= span*.05;
    const idleBefore = before.length >= 3 && baseCost.filter(t=>t<=3).length >= before.length*.9 &&
        baseSpent <= baseSpan*.05;
    if (mostlyIdle || idleBefore) {
        lines.push((mostlyIdle ? '' : '开册前')+'插件这边很闲，可能是酒馆或别的插件。也要排查绘制、合成和系统调度。');
    }
    return lines;
}

// 外部只报文件夹名和同步毫秒。每帧先按来源合计，跨操作窗口仍只会计一次。
export function sourceReport(frames, trace) {
    if (!trace) return [];
    const totals = new Map();
    for (const frame of frames) {
        for (const [key, ms] of frame.work.external || []) {
            const record = totals.get(key) || {sum:0, peak:0};
            record.sum += ms;
            record.peak = Math.max(record.peak, ms);
            totals.set(key, record);
        }
    }
    const label = (key, name) => {
        const record = totals.get(key);
        return name+' '+(record ? round(record.sum)+'/'+round(record.peak) : '未测到');
    };
    const ranked = [...totals].filter(([key,r])=>r.sum>0 && /^@[+-]/.test(key))
        .sort((a,b)=>b[1].sum-a[1].sum).slice(0,5)
        .map(([key])=>label(key,(key[1]==='-'?'内置·':'')+key.slice(2)));
    const lines = [
        '长帧内其他回调（合计/单帧最高 ms）'+label('@st','酒馆自身')+'　'+label('@?','未归属'),
        '扩展按耗时排序　'+(ranked.join('　') || '未测到有耗时的扩展回调'),
        (trace.early?'刷新时提前接入':'本次手动接入')+'，更早的常驻回调可能漏测。按注册脚本归属，不能据此定责。',
    ];
    if (trace.missed.length) lines.push('无法接入 '+trace.missed.join('、'));
    return lines;
}
