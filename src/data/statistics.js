import { awardStamps } from '../stamps/awards.js';

const units = {
    userFloors: '楼',
    aiFloors: '楼',
    playTime: 'ms',
    aiTokens: 'token',
    inputTokens: 'token',
    rerolls: '次',
};

function metric(id, since) {
    return { id, unit: units[id], value: 0, updatedAt: since, since, quality: 'exact' };
}

function facts() {
    return {
        people: {},
        hours: Array(24).fill(0),
        replies: 0,
        replyTokens: 0,
        longest: 0,
        waitSum: 0,
        waits: 0,
        inputQuality: 'exact',
        outputQuality: 'exact',
    };
}

function day() {
    return { ...facts(), userFloors: 0, aiFloors: 0, playTime: 0, aiTokens: 0, inputTokens: 0, rerolls: 0 };
}

function details(since) {
    return { since, days: {}, all: facts(), chatted: {}, bestDay: null };
}

// 随机来源只标记一份计数。与账号、角色和聊天标识无关，清空后另起一份。
function originId() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
}

export function initialState(since = Date.now()) {
    const metrics = {};
    for (const id of Object.keys(units)) metrics[id] = metric(id, since);
    return { metrics, stamps: {}, stampVersion: 2, origin: originId(), local:null, sources:null, revision: 0, recent: [], intervals: [], details: details(since) };
}

// 老版本只有累计值，保留它们的起算时间，不把历史总量误算到升级当天。
export function upgrade(state, now = Date.now()) {
    const legacy = !state.origin;
    if (legacy) state.origin = originId();
    if (state.details && state.stamps && state.stampVersion === 2) return legacy;
    state.stampVersion = 2;
    for (const id of Object.keys(units)) state.metrics[id] ??= metric(id, now);
    state.details ??= details(now);
    state.stamps ??= {};
    // 旧版 chatted 也包含仅有 AI 回复或重 roll 的日子，只有日计数能证明发过消息。
    for (const [key, day] of Object.entries(state.details.days)) {
        if (day.userFloors) state.details.chatted[key] = 'sent';
    }
    if (state.local) {
        for (const [key, day] of Object.entries(state.local.details.days)) {
            if (day.userFloors) state.local.details.chatted[key] = 'sent';
        }
    }
    for (const part of state.sources || []) {
        for (const [key, day] of Object.entries(part.days)) {
            if (day.userFloors) state.details.chatted[key] = 'sent';
        }
    }
    awardStamps(state, dateKey(now));
    return true;
}

export function tokens(message) {
    const count = message?.extra?.token_count;
    return Number.isSafeInteger(count) && count > 0 ? { value: count, quality: 'exact' } : null;
}

// 以用户的本地日历为准。用日历进位，夏令时切换的那天也能正确跨过午夜。
export function dateKey(time, offset = 0) {
    const d = new Date(time);
    if (offset) d.setDate(d.getDate() + offset);
    return [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, '0'),
        String(d.getDate()).padStart(2, '0'),
    ].join('-');
}

function getDay(history, at) {
    const key = dateKey(at);
    if (!history.days[key]) {
        // 看周一到周日和上一周即可。更早只保留累计数、聊过的日期与单日纪录。
        const cutoff = dateKey(at, -14);
        for (const old of Object.keys(history.days)) {
            if (old < cutoff) delete history.days[old];
        }
        history.days[key] = day();
    }
    return history.days[key];
}

function creditTime(history, start, end) {
    while (start < end) {
        const midnight = new Date(start);
        midnight.setHours(24, 0, 0, 0);
        const until = Math.min(end, midnight.getTime());
        const bucket = getDay(history, start);
        bucket.playTime += until - start;
        if (!history.bestDay || bucket.playTime > history.bestDay.playTime) {
            history.bestDay = { date: dateKey(start), playTime: bucket.playTime };
        }
        start = until;
    }
}

// 先减去其他标签页已经结算过的片段，再按本地午夜切开。短窗口仅用于时间去重。
function mergeTime(state, start, end) {
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
    start = Math.max(state.details.since, start);
    if (start >= end) return 0;
    let cursor = start,
        delta = 0;
    const credit = (a, b) => {
        if (a >= b) return;
        creditTime(state.details, a, b);
        if (state.local) creditTime(state.local.details,a,b);
        delta += b - a;
    };
    const intervals = state.intervals.sort((a, b) => a[0] - b[0]);
    for (const [a, b] of intervals) {
        if (a >= end) break;
        credit(cursor, a);
        cursor = Math.max(cursor, b);
    }
    credit(cursor, end);
    if (!delta) return 0;
    const merged = [];
    const cutoff = Math.max(end, intervals.at(-1)?.[1] || 0) - 60000;
    for (const [a, b] of [...intervals, [start, end]].sort((x, y) => x[0] - y[0])) {
        if (b < cutoff) continue;
        const last = merged.at(-1);
        if (last && a <= last[1]) last[1] = Math.max(last[1], b);
        else merged.push([a, b]);
    }
    state.intervals = merged;
    return delta;
}

function qualityOf(previous, next) {
    if (previous === 'partial' || next === 'partial') return 'partial';
    return previous === 'estimated' || next === 'estimated' ? 'estimated' : 'exact';
}

function addFacts(bucket, change, at) {
    const { floor, count, role, reroll, waitMs, input } = change;
    if (floor === 'userFloors') bucket.hours[new Date(at).getHours()]++;
    if (role && (floor || reroll || count)) {
        const item = (bucket.people[role] ??= { floors: 0, rerolls: 0 });
        if (floor) item.floors++;
        if (reroll) item.rerolls++;
        if (count) {
            item.tokens = (item.tokens || 0) + count.value;
            item.quality = qualityOf(item.quality, count.quality);
        }
    }
    if (input) bucket.inputQuality = qualityOf(bucket.inputQuality, input.quality);
    if (count) {
        bucket.outputQuality = qualityOf(bucket.outputQuality, count.quality);
        if (count.value > 0) {
            bucket.replies++;
            bucket.replyTokens += count.value;
            if (count.value > bucket.longest) {
                bucket.longest = count.value;
                bucket.longestRole = role || null;
            }
        }
        if (Number.isFinite(waitMs) && waitMs >= 0) {
            bucket.waitSum += waitMs;
            bucket.waits++;
        }
    }
}

export function apply(state, change, localOnly = false) {
    const { key, interval, floor, count, input, reroll } = change;
    const at = change.at ?? Date.now();
    if (!localOnly) upgrade(state, at);
    // 清空也走同一个读写事务。版本必须递增，否则其他标签会忽略清空后的数字。
    if (change.clear) {
        const empty = initialState(at);
        empty.revision = state.revision + 1;
        empty.details.resetAt = at;
        Object.assign(state, empty);
        return true;
    }
    if (at < state.details.resetAt) return false;
    if (key && state.recent.includes(key)) return false;
    if (change.seen) {
        const stamp = state.stamps[change.seen];
        if (!Object.hasOwn(state.stamps, change.seen) || stamp.seen) return false;
        stamp.seen = true;
    }
    if (change.seen || change.die || change.stampEvent) {
        if (!awardStamps(state, dateKey(at), change) && !change.seen) return false;
        state.revision++;
        return true;
    }
    function add(id, delta, quality = 'exact') {
        const value = state.metrics[id];
        value.value += delta;
        value.updatedAt = at;
        value.quality = qualityOf(value.quality, quality);
    }
    if (interval) {
        const delta = mergeTime(state, ...interval);
        if (!delta) return false;
        add('playTime', delta);
        if (state.local) state.local.metrics.playTime.value += delta;
    } else {
        if (key) state.recent = [...state.recent.slice(-127), key];
        const history = state.details;
        const today = getDay(history, at);
        if (floor === 'userFloors') history.chatted[dateKey(at)] = 'sent';
        else if (floor || reroll || count) history.chatted[dateKey(at)] ??= true;
        if (floor) {
            add(floor, 1);
            today[floor]++;
        }
        if (reroll) {
            add('rerolls', 1);
            today.rerolls++;
        }
        if (count) {
            add('aiTokens', count.value, count.quality);
            today.aiTokens += count.value;
        }
        if (input) {
            add('inputTokens', input.value, input.quality);
            today.inputTokens += input.value;
        }
        addFacts(today, change, at);
        addFacts(history.all, change, at);
        // 去重仍只做一次，留给下次合并的增量不需要事件键。
        if (state.local) apply(state.local,{ ...change, at, key:undefined }, true);
    }
    if (!localOnly) awardStamps(state, dateKey(at), { ...change, at });
    state.revision++;
    return true;
}

// 仅在打开统计页时整理榜单。内部散列不包含名字、头像链接或聊天标题。
function summarize(values) {
    const { people, hours, waitSum, waits, replies, replyTokens, ...items } = values;
    const list = Object.entries(people).map(([id, { floors, rerolls }]) => ({ id, floors, rerolls }));
    const authors = Object.entries(people)
        .filter(([, item]) => item.tokens > 0)
        .sort(([, a], [, b]) => b.tokens - a.tokens);
    const favoriteRoll = list.filter((v) => v.rerolls).sort((a, b) => b.rerolls - a.rerolls)[0];
    const ranking = list.filter((v) => v.floors).sort((a, b) => b.floors - a.floors);
    const peak = Math.max(...hours);
    return {
        ...items,
        floors: values.userFloors + values.aiFloors,
        favoriteRoll,
        ranking: ranking.slice(0, 5),
        partners: ranking.length,
        authors: authors.length,
        writers: authors.slice(0, 3).map(([id, { tokens, quality }]) => ({ id, tokens, quality })),
        peak: peak ? hours.indexOf(peak) : null,
        average: replies ? Math.round(replyTokens / replies) : null,
        firstToken: waits ? waitSum / waits : null,
        waits,
    };
}

export function report(state, now = Date.now()) {
    const { metrics, details: history } = state;
    const total = Object.fromEntries(Object.entries(metrics).map(([id, m]) => [id, m.value]));
    const key = dateKey(now);
    const monday = -((new Date(now).getDay() + 6) % 7);
    const days = Array.from({ length: 7 }, (_, i) => {
        const date = dateKey(now, monday + i);
        const past = dateKey(now, monday + i - 7);
        const d = history.days[date];
        return {
            date,
            time: d?.playTime || 0,
            last: history.days[past]?.playTime || 0,
            floors: (d?.userFloors || 0) + (d?.aiFloors || 0),
        };
    });
    let streak = 0;
    const through = history.chatted[key] ? 0 : -1;
    while (history.chatted[dateKey(now, through - streak)]) streak++;
    return {
        date: key,
        since: history.since,
        started: metrics.playTime.since,
        all: summarize({ ...history.all, ...total, outputQuality: metrics.aiTokens.quality }),
        today: summarize(history.days[key] ?? day()),
        week: {
            days,
            time: days.reduce((sum, v) => sum + v.time, 0),
            previous: days.reduce((sum, v) => sum + v.last, 0),
        },
        bestDay: history.bestDay && { ...history.bestDay },
        streak,
        through: dateKey(now, through),
        activeDays: Object.keys(history.chatted).length,
    };
}
