import * as chatCompletion from '../../../openai.js';
import { getCurrentUserHandle } from '../../../user.js';
import { probe } from './src/probe/link.js';
import { measured } from './src/probe/timing.js';
import { earlyTrace } from './src/probe/trace.js';
import { mountPet, isDark } from './src/pet/index.js';
import { observeHand } from './src/stamps/hand.js';
import { observeDie } from './src/stamps/die.js';
import { createStats } from './src/stats/panel.js';
import { collect, roleKey } from './src/data/collector.js';
import { openStorage } from './src/data/storage.js';
import { updateStats } from './src/data/backup.js';
import { initialState } from './src/data/statistics.js';
import { store, publish } from './src/data/store.js';

export { store };

// 仅当上次主动勾了「下次刷新提前接入一次」，在 jQuery 就绪之前接住后加载的扩展。
probe.root = new URL('.', import.meta.url).pathname;
probe.early = earlyTrace(probe.root);

function people() {
    const ctx = SillyTavern.getContext();
    const cards = new Map();
    for (const card of ctx.characters || []) {
        const id = roleKey(card);
        if (!id) continue;
        const file = card.avatar;
        const thumbnail = file && file !== 'none' ? ctx.getThumbnailUrl('avatar', file) : '';
        cards.set(id, { name: card.name, avatar: thumbnail.startsWith('/thumbnail?') ? thumbnail : '' });
    }
    return cards;
}

async function init() {
    // 两个安装目录或带不同版本参数的入口会各执行一次。挂载在首个 await 前
    // 同步完成，第二次须在订阅酒馆事件、开启计时和创建面板之前返回。
    if (document.getElementById('little-study-pet')) return;
    const ctx = SillyTavern.getContext();
    ctx.extensionSettings.littleStudy ??= {};
    // 启动小检查时才查本扩展的本地清单，不依赖用户安装时起的目录名。
    probe.version = () => ctx.getExtensionManifest?.(decodeURIComponent(probe.root.split('/').at(-2)))?.version;
    const promptCount = () => chatCompletion.promptManager?.tokenUsage;
    let note = '正在读取本机统计…';
    const ready = openStorage(getCurrentUserHandle(), publish)
        .then((commit) => {
            note = '';
            return commit;
        })
        .catch(() => {
            // 隐私浏览或站点存储被禁用，当前页面仍可工作。不要写到别的账号或聊天元数据里。
            note = '浏览器存储不可用，这次的统计只在本页保留。';
            const memory = initialState();
            return measured('stats', (change) => {
                if (updateStats(memory, change)) publish(structuredClone(memory), 'live');
            });
        });
    const record = (change) => ready
        .then((commit) => commit(change))
        .catch(() => {
            note = '这次统计没有保存成功，请检查浏览器存储空间。';
        });
    observeDie(record);
    const clock = collect(record, promptCount);
    const stats = createStats({
        source: store,
        people,
        flush: async () => { await ready; await clock.flush(); },
        saveCounts: async change => (await ready)(change),
        clear: async () => {
            const commit = await ready;
            await commit({ clear: true, at: Date.now() });
        },
        dark: () => isDark(document.getElementById('chat') || document.body),
        notice: () => note,
    });
    await mountPet(ctx, stats);
    observeHand(ctx, store, record);
    stats.attachAlbum();
}

jQuery(() => init().catch((error) => console.error('[酒馆小书房] 加载失败', error?.name)));
