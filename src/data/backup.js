import { initialState, dateKey, report, apply } from './statistics.js';

import { stamps } from '../stamps/catalog.js';
import { awardStamps } from '../stamps/awards.js';

// 一份匿名来源只保留一个累计快照。合并后，新活动另起来源，A → B → A 不重复加旧数字。
const format = 'little-study-counts';
const version = 1;
const totals = ['userFloors','aiFloors','playTime','aiTokens','inputTokens','rerolls'];
const sums = ['replies','replyTokens','waitSum','waits'];
const grades = ['exact','estimated','partial'];
const worse = (a,b) => grades[Math.max(grades.indexOf(a),grades.indexOf(b))];
const role = /^-?\d{1,10}\/-?\d{1,10}$/;
const invalid = () => { throw Error('文件里的计数或日期不完整，请重新导出。'); };
function fields(obj, list, strict) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) invalid();
    if (strict && Object.keys(obj).some(k => !list.includes(k))) invalid();
}
function number(value, fraction = false) {
    if (value < 0 || !Number.isFinite(value) || value > Number.MAX_SAFE_INTEGER ||
        (!fraction && !Number.isSafeInteger(value))) invalid();
    return value;
}
function date(key) {
    if (typeof key !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(key)) invalid();
    const at = new Date(key+'T12:00:00Z');
    if (!Number.isFinite(+at) || at.toISOString().slice(0,10) !== key) invalid();
    return key;
}
function grade(value) {
    if (!grades.includes(value)) invalid();
    return value;
}
function values(data, keys) {
    return Object.fromEntries(keys.map(k=>[k,number(data[k],k==='waitSum' || k==='playTime')]));
}
// 导出也逐项重建，不复制未来版本可能增加的字段。角色只接受酒馆已有的匿名计数键。
function facts(data, daily, strict) {
    fields(data,[...sums,'hours','people','longest','longestRole','inputQuality','outputQuality',
        ...(daily ? totals : [])],strict);
    if (!Array.isArray(data.hours) || data.hours.length !== 24) invalid();
    fields(data.people,[],false);
    const people = {};
    for (const [key,p] of Object.entries(data.people)) {
        if (!role.test(key)) invalid();
        fields(p,['floors','rerolls','tokens','quality'],strict);
        const item = people[key] = values(p,['floors','rerolls']);
        if (p.tokens !== undefined) {
            item.tokens = number(p.tokens);
            item.quality = grade(p.quality);
        }
    }
    const result = {
        ...values(data,daily ? [...sums,...totals] : sums), people,
        hours:data.hours.map(v=>number(v)), longest:number(data.longest),
        inputQuality:grade(data.inputQuality), outputQuality:grade(data.outputQuality),
    };
    if (data.longestRole !== undefined) {
        if (data.longestRole !== null && !Object.hasOwn(people,data.longestRole)) invalid();
        if (data.longestRole !== null && typeof data.longestRole !== 'string') invalid();
        result.longestRole=data.longestRole;
    }
    return result;
}
function part(p, strict=true) {
    fields(p,['id','since','started','counts','all','days','chatted','sent','bestDay'],strict);
    if (typeof p.id !== 'string' || !/^[a-f0-9]{32}$/.test(p.id)) invalid();
    fields(p.counts,totals,strict);
    fields(p.days,[],false);
    if (!Array.isArray(p.chatted) || p.since>8640000000000000 || p.started>8640000000000000) invalid();
    const days = {};
    for (const [key,d] of Object.entries(p.days)) days[date(key)] = facts(d,true,strict);
    const sent = p.sent === undefined ? Object.keys(days).filter(key => days[key].userFloors) : p.sent;
    const chatted = new Set(p.chatted);
    if (!Array.isArray(sent) || sent.some(key => !chatted.has(key))) invalid();
    const bestDay = p.bestDay;
    if (bestDay !== null) fields(bestDay,['date','playTime'],strict);
    return {
        id:p.id, since:number(p.since), started:number(p.started), counts:values(p.counts,totals),
        all:facts(p.all,false,strict), days, chatted:p.chatted.map(date), sent:sent.map(date),
        bestDay:bestDay && {date:date(bestDay.date),playTime:number(bestDay.playTime,true)},
    };
}
// 邮票属于整本小记。同一份计数没有变化时，也能独立合并新收到的邮票和已读状态。
function receipts(data = {}) {
    fields(data, Object.keys(stamps), true);
    const result = {};
    for (const [id, item] of Object.entries(data)) {
        fields(item, ['date','seen'], true);
        if (typeof item.seen !== 'boolean') invalid();
        result[id] = { date: date(item.date), seen: item.seen };
    }
    return result;
}
export function parseBackup(text) {
    let file;
    try { file=JSON.parse(text); }
    catch { throw Error('读不懂这个文件，请选导出的 JSON 文件。'); }
    if (file?.format !== format) throw Error('这不是聊天小记的备份，请检查文件。');
    if (file.version !== version) throw Error('备份版本不兼容，请用同一版本的插件重新导出。');
    fields(file,['format','version','parts','stamps'],true);
    if (!Array.isArray(file.parts) || !file.parts.length) invalid();
    const parts=file.parts.map(p=>part(p));
    if (new Set(parts.map(p=>p.id)).size !== parts.length) invalid();
    return {format,version,parts,stamps:receipts(file.stamps)};
}
export function exportBackup(state) {
    const parts = (state.sources || []).map(p=>part(p));
    const local = state.local || state;
    const {metrics:m,details:d} = local;
    const counts = Object.fromEntries(totals.map(k=>[k,m[k].value]));
    if (!parts.length || Object.values(counts).some(Boolean)) {
        parts.push(part({
            id:local.origin, since:d.since, started:m.playTime.since, counts,
            all:{...d.all,inputQuality:m.inputTokens.quality,outputQuality:m.aiTokens.quality},
            days:d.days, chatted:Object.keys(d.chatted), bestDay:d.bestDay,
            sent:Object.keys(d.chatted).filter(key => d.chatted[key] === 'sent'),
        },false));
    }
    return {format,version,parts,stamps:receipts(state.stamps)};
}

function plus(a,b) { return number(a+b,true); }
function combine(a,b,daily=false) {
    for (const key of sums) a[key]=plus(a[key],b[key]);
    if (daily) for (const key of totals) a[key]=plus(a[key],b[key]);
    a.hours = a.hours.map((v,i)=>plus(v,b.hours[i]));
    for (const key of ['inputQuality','outputQuality']) a[key]=worse(a[key],b[key]);
    if (b.longest>a.longest) {
        a.longest=b.longest;
        a.longestRole=b.longestRole ?? null;
    }
    for (const [key,item] of Object.entries(b.people)) {
        const old=a.people[key] ??= {floors:0,rerolls:0};
        for(const k of ['floors','rerolls']) old[k]=plus(old[k],item[k]);
        if(item.tokens) {
            old.tokens=plus(old.tokens || 0,item.tokens);
            old.quality=worse(old.quality || 'exact',item.quality);
        }
    }
}
function plan(current,file,replace,now) {
    const sources=new Map();
    for (const p of [...(replace ? [] : exportBackup(current).parts), ...file.parts]) {
        const prior=sources.get(p.id);
        if (prior) {
            if (totals.every(k=>p.counts[k]<=prior.counts[k])) continue;
            if (totals.some(k=>p.counts[k]<prior.counts[k])) throw Error('同一来源的两份计数冲突，请检查备份。');
        }
        sources.set(p.id,p);
    }
    const result=initialState(now);
    const {details:d,metrics:m}=result;
    const cutoff=dateKey(now,-14);
    const best = day => {
        if(day && (!d.bestDay || day.playTime>d.bestDay.playTime)) d.bestDay={...day};
    };
    const list=[...sources.values()];
    result.sources=list.filter(p=>list.length===1 || Object.values(p.counts).some(Boolean));
    for (const p of result.sources) {
        d.since=Math.min(d.since,p.since);
        for (const k of totals) {
            m[k].since=Math.min(m[k].since,p.started);
            m[k].value=plus(m[k].value,p.counts[k]);
        }
        combine(d.all,p.all);
        best(p.bestDay);
        for(const k of p.chatted) d.chatted[k] ??= true;
        for(const k of p.sent) d.chatted[k]='sent';
        for(const [key,day] of Object.entries(p.days)) {
            if (key<cutoff) continue;
            if (d.days[key]) combine(d.days[key],day,true);
            else d.days[key]=structuredClone(day);
            if(d.days[key].playTime) best({date:key,playTime:d.days[key].playTime});
        }
    }
    m.aiTokens.quality=d.all.outputQuality;
    m.inputTokens.quality=d.all.inputQuality;
    if (replace) d.resetAt=now;
    else {
        if (current.details.resetAt) d.resetAt=current.details.resetAt;
        result.recent=current.recent;
        result.intervals=current.intervals;
    }
    if (!replace) result.stamps = receipts(current.stamps);
    for (const [id, item] of Object.entries(receipts(file.stamps))) {
        const old = result.stamps[id];
        result.stamps[id] = {
            date: old && old.date < item.date ? old.date : item.date,
            seen: item.seen || !!old?.seen,
        };
    }
    awardStamps(result, dateKey(now));
    result.local=initialState(now);
    result.revision=current.revision+1;
    return result;
}
export function previewBackup(current,file,replace=false) {
    return report(plan(current,file,replace,Date.now())).all;
}
// 预览不写盘。确认后在同一读写事务内再与最新计数合并，不覆盖别的标签刚记下的活动。
export function updateStats(state,change) {
    if (!change.backup) return apply(state,change);
    Object.assign(state,plan(state,change.backup,change.replace,Date.now()));
    return true;
}
