import * as chatCompletion from '../../../openai.js';
import { getCurrentUserHandle } from '../../../user.js';
import { mountPet, isDark } from './src/pet/index.js';
import { createStats } from './src/stats/panel.js';
import { collect, roleKey } from './src/data/collector.js';
import { openStorage } from './src/data/storage.js';
import { apply, initialState } from './src/data/statistics.js';
import { store, publish } from './src/data/store.js';

export { store };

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
    const ctx = SillyTavern.getContext();
    ctx.extensionSettings.littleStudy ??= {};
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
            return (change) => {
                if (apply(memory, change)) publish(structuredClone(memory), 'live');
            };
        });
    const clock = collect(
        (change) =>
            ready
                .then((commit) => commit(change))
                .catch(() => {
                    note = '这次统计没有保存成功，请检查浏览器存储空间。';
                }),
        promptCount,
    );
    const stats = createStats({
        source: store,
        people,
        flush: clock.flush,
        clear: async () => {
            const commit = await ready;
            await commit({ clear: true, at: Date.now() });
        },
        dark: () => isDark(document.getElementById('chat') || document.body),
        notice: () => note,
    });
    await mountPet(ctx, stats);
}

jQuery(() => init().catch((error) => console.error('[酒馆小书房] 加载失败', error?.name)));
