// 按白名单重画一张不带身份信息的图片。画布不碰聊天页面、头像和角色名称。
export function makePicture(data, scope, preview, style, format) {
    const { number, shortTime, quality, weekNames } = format;
    const { week, date, streak, through } = data;
    const set = data[scope];
    const today = scope === 'today';
    const canvas = document.createElement('canvas');
    const w = 372,
        h = 502,
        scale = 3;
    canvas.width = w * scale;
    canvas.height = h * scale;
    const pen = canvas.getContext('2d', { alpha: false });
    pen.scale(scale, scale);
    const color = (key) => style.getPropertyValue('--' + key).trim();
    function fill(key) {
        pen.fillStyle = color(key);
    }
    function block(x, y, width, height, radius, key) {
        if (width <= 0) return;
        fill(key);
        const r = Math.min(width / 2, height / 2, radius);
        pen.beginPath();
        pen.moveTo(x + r, y);
        pen.arcTo(x + width, y, x + width, y + height, r);
        pen.arcTo(x + width, y + height, x, y + height, r);
        pen.arcTo(x, y + height, x, y, r);
        pen.arcTo(x, y, x + width, y, r);
        pen.fill();
    }
    function label(value, x, y, size, key = 'ink', weight = 500, align = 'left', max = 150) {
        fill(key);
        pen.font =
            weight +
            ' ' +
            size +
            'px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
        pen.textAlign = align;
        pen.textBaseline = 'middle';
        pen.fillText(value, x, y, max);
    }
    fill('paper');
    pen.fillRect(0, 0, w, h);
    label('聊天小记', 21, 32, 22, 'ink', 700);
    if (preview) label('示例', 118, 34, 12, 'accent', 600);
    label(
        (today ? '今天' : '累计') + '  ·  ' + date.replaceAll('-', '.'),
        w - 22,
        34,
        13,
        'soft',
        550,
        'right',
    );

    block(14, 61, 344, 187, 21, 'peach');
    label('聊天楼层', 32, 86, 13, 'soft');
    label('游玩时间', 198, 86, 13, 'soft');
    label(number(set.floors) + ' 楼', 32, 116, 26, 'ink', 700);
    label(shortTime(set.playTime), 198, 116, 25, 'ink', 700, 'left', 143);
    if (set.floors) {
        const split = (308 * set.userFloors) / set.floors;
        block(32, 141, split, 8, 4, 'rose');
        block(32 + split, 141, 308 - split, 8, 4, 'mint');
    } else block(32, 141, 308, 8, 4, 'track');
    block(32, 162, 8, 8, 4, 'rose');
    block(198, 162, 8, 8, 4, 'mint');
    label('你  ' + number(set.userFloors), 45, 166, 13, 'ink', 550, 'left', 140);
    label('AI  ' + number(set.aiFloors), 211, 166, 13, 'ink', 550, 'left', 129);
    block(32, 183, 308, 1, 0, 'line');
    for (const [key, name, note, x] of [
        ['inputTokens', '输入 token', set.inputQuality, 32],
        ['aiTokens', 'AI 输出 token', set.outputQuality, 198],
    ]) {
        label(name + (quality(note) ? ' · ' + quality(note) : ''), x, 201, 12, 'soft', 500, 'left', 142);
        label(number(set[key]), x, 224, 20, 'ink', 700, 'left', 142);
    }
    block(14, 259, 344, 151, 21, 'panel');
    label('本周游玩', 32, 286, 15, 'ink', 650);
    label(shortTime(week.time), 104, 286, 15, 'teal', 650, 'left', 107);
    if (streak)
        label(
            (through === date ? '' : '截至昨天 · ') + '连聊 ' + number(streak) + ' 天',
            w - 32,
            286,
            13,
            'teal',
            550,
            'right',
            121,
        );
    const peak = Math.max(1, ...week.days.map((day) => day.time));
    week.days.forEach((day, i) => {
        const x = 48 + 46 * i;
        const bar = Math.max(4, Math.round((day.time / peak) * 62));
        const current = day.date === date;
        block(x - 10, 365 - bar, 20, bar, 8, !day.time ? 'track' : current ? 'hot' : 'mint');
        label(weekNames[i], x, 387, 13, current ? 'accent' : 'soft', current ? 700 : 500, 'center');
    });
    const wait =
        set.firstToken === null
            ? '—'
            : set.firstToken < 100
              ? '< 0.1 秒'
              : (set.firstToken / 1000).toFixed(1) + ' 秒';
    for (const [i, [tag, v]] of [
        ['重 roll', number(set.rerolls) + ' 次'],
        ['平均等首字', wait],
        ['最常发言', set.peak === null ? '—' : set.peak + ' 点'],
    ].entries()) {
        const x = 70 + i * 116;
        label(tag, x, 438, 12, 'soft', 500, 'center');
        label(v, x, 465, 20, 'ink', 680, 'center', 104);
        if (i < 2) block(x + 58, 433, 1, 39, 0, 'line');
    }
    const url = canvas.toDataURL('image/png');
    if (!url.startsWith('data:image/png')) throw Error('浏览器未能生成图片');
    return { url, name: '聊天小记-' + (today ? '今天' : '累计') + '-' + date + '.png' };
}
