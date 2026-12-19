// 用本地日期键做日历运算，跨夏令时也只差一天。自然周以周一为界。
function calendar(chatted, today, opening, give) {
    let first = '', last = '', days = 0;
    const months = new Set(), weeks = new Set();
    for (const [key, status] of Object.entries(chatted)) {
        if (status !== 'sent') continue;
        if (!first || key < first) first = key;
        if (key > last) last = key;
        days++;
        months.add(key.slice(0, 7));
        const date = new Date(key + 'T00:00:00Z');
        weeks.add(+date / 86400000 - (date.getUTCDay() + 6) % 7);
    }
    if (!first) return;
    give('09', days >= 2);
    give('11', days >= 3);
    give('03', days >= 7);
    give('12', days >= 30);
    give('13', days >= 90);
    give('10', weeks.size >= 2);
    give('45', months.size >= 3);
    give('47', weeks.size >= 24);
    give('04', Date.parse(last) - Date.parse(first) >= 30 * 86400000);
    if (opening) {
        const anniversary = (Number(first.slice(0, 4)) + 1) + first.slice(4).replace('-02-29', '-02-28');
        give('48', today >= anniversary);
    }
}

export function awardStamps(state, today, change) {
    const { metrics: m, details, stamps } = state;
    let added = false;
    function give(id, earned) {
        if (!earned || stamps[id]) return;
        stamps[id] = { date: today, seen: false };
        added = true;
    }
    const event = change?.stampEvent;
    give('21', event === 'tap');
    give('22', event === 'rub');
    give('23', event === 'land');
    give('24', event === 'journal');
    give('06', change?.die === 6);
    give('07', m.rerolls.value >= 1 || event === 'swipe' || event === 'again');
    give('08', m.rerolls.value >= 10 || ((!change || change.seen) &&
        Object.values(stamps).filter(item => item.seen).length >= 10));

    const user = m.userFloors.value, ai = m.aiFloors.value, floors = user + ai;
    give('01', user > 0);
    give('02', floors >= 100);
    give('05', floors >= 1000);
    give('19', floors >= 5000);
    give('20', floors >= 10000);
    const hours = m.playTime.value / 3600000;
    give('14', hours >= 1);
    give('15', hours >= 10);
    give('16', hours >= 100);
    give('17', m.inputTokens.value >= 10000);
    give('18', m.inputTokens.value >= 120000);
    give('25', ai >= 1);
    give('26', user >= 5 && ai >= 5);
    // 混有估算的历史最长值不能证明单次生成长度，仍认当次准确计数。
    const { all } = details;
    give('27', ai >= 12 || (change?.count?.quality === 'exact' && change.count.value >= 512) ||
        (!change && all.outputQuality === 'exact' && m.aiTokens.quality === 'exact' && all.longest >= 512));
    if ((!change || change.floor) && (!stamps['28'] || (!stamps['46'] && floors >= 600))) {
        const top = Object.values(all.people).map(item => item.floors).sort((a,b) => b - a).slice(0, 5);
        give('28', top[0] >= 12 || top[2] >= 4);
        give('46', top.reduce((sum, n) => sum + n, 0) >= 600);
    }
    const sent = change?.floor === 'userFloors';
    give('04', sent && new Date(change.at).getHours() < 4);
    const opening = event === 'study' || event === 'journal' || event === 'album';
    if (!change || (opening && !stamps['48']) ||
        (sent && !['03','04','09','10','11','12','13','45','47'].every(id => stamps[id]))) {
        calendar(details.chatted, today, opening, give);
    }
    return added;
}
