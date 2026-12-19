import { later, measure } from '../probe/timing.js';
import { outputTokens } from '../data/counts.js';
import { waitForReply } from '../data/completion.js';
import { store } from '../data/store.js';
import { lastMessage } from './messages.js';

// 只用酒馆给的计数和事件里的长度信息，不读取聊天正文或输入框。
const positive = (n) => Number.isSafeInteger(n) && n > 0;
const context = () => SillyTavern.getContext();

// 每次真实生成只保留一份数字进度。显示层可以合并动作，不合并输入账目。
export function bindEvents(ctx, settings, begin, wake, reset, showCount) {
    const { eventSource: bus, eventTypes: e } = ctx;
    let candidate = null,
        manual = false,
        sentId = null,
        job;
    let guard, cancelEnd, lastProgress;

    function account({ type, new: amount, quality }) {
        if (type !== 'prompt:counted') return;
        const estimated = quality !== 'exact';
        if (!positive(amount)) return;
        const total = amount + (Number(settings.inputRemainder) || 0);
        // 统计事件已过滤试算和重复通知。手里有道具时才安排这一拍。
        if (job) job.holes += Math.floor(total / 10000);
        settings.inputRemainder = total % 10000;
        settings.estimated = estimated || !!(settings.estimated && total < 10000);
        showCount();
        measure('settings', () => ctx.saveSettingsDebounced());
        if (job) wake();
    }
    function finish(failed) {
        if (!job) return;
        clearTimeout(guard);
        cancelEnd?.();
        cancelEnd = null;
        job.failed = failed;
        job.done = true;
        job = null;
        wake();
    }
    function start(kind) {
        finish(true);
        job = { kind, holes: 0, chars: 0, tokens: 0, first: false, done: false };
        lastProgress = Date.now();
        begin(job);
        // 有些代理中途断流，酒馆仍显示生成中。只让团子退场，不操作请求或丢弃统计。
        // 给首字留三分钟，已经出字的流连续静默 45 秒才收摊。每个片段只更新时间。
        function check() {
            if (!job) return;
            const processor = context().streamingProcessor;
            const remaining = (job.first ? 45000 : 180000) - (Date.now() - lastProgress);
            if (processor?.isStopped || (!document.body.dataset.generating && !processor) || remaining <= 0)
                return finish(true);
            guard = later(check, Math.min(15000, remaining));
        }
        guard = later(check, 30000);
    }
    const lastRow = user => {
        const last = lastMessage(document.querySelector('#chat'));
        return last?.matches('.last_mes[is_user="' + user + '"]:not([is_system="true"])') ? last : null;
    };
    bus.on(e.MESSAGE_SWIPED, (id) => {
        const last = lastRow(false);
        candidate = !last || last.getAttribute('mesid') === String(id) ? String(id) : null;
    });
    bus.on(e.GENERATION_STARTED, (type, options, dryRun) => {
        if (dryRun || type === 'quiet' || type === 'impersonate') return;
        manual = type === 'normal' && !options?.automatic_trigger;
        const id = candidate;
        candidate = null;
        const last = type === 'swipe' && lastRow(false);
        if (
            type === 'swipe' &&
            id !== null &&
            (!last || last.getAttribute('mesid') === id) &&
            context().onlineStatus !== 'no_connection'
        )
            start('dice');
    });
    bus.on(e.MESSAGE_SENT, (id) => {
        sentId = manual ? String(id) : null;
        manual = false;
    });
    bus.on(e.USER_MESSAGE_RENDERED, (id) => {
        if (sentId !== String(id)) return;
        sentId = null;
        const last = lastRow(true);
        if (!last || last.getAttribute('mesid') === String(id)) start('send');
    });
    store.subscribe(account);
    bus.on(e.STREAM_TOKEN_RECEIVED, (chunk) => {
        // 酒馆发来的是累计文本，空包、重复的包不驱动笔尖。
        const n = chunk?.length;
        if (!job || !positive(n) || job.chars === n) return;
        job.first = true;
        job.chars = n;
        lastProgress = Date.now();
        // 流中还没有最终计数，只用本次累计长度估算纸张进度。
        job.tokens = Math.ceil(n * 0.72);
        wake();
    });
    bus.on(e.MESSAGE_RECEIVED, (id, type) => {
        if (!job || type === 'first_message' || type === 'impersonate') return;
        const ctx = context();
        if (ctx.streamingProcessor?.isStopped) return finish(true);
        // 解锁即重抽时，前一楼的回调可能在下一包出字途中才返回。
        if (ctx.streamingProcessor?.isFinished === false) return;
        if (ctx.streamingProcessor?.type === 'normal' && job.kind === 'dice' && type === 'normal') return;
        const count = outputTokens(
            ctx.chat?.[id],
            null,
            ctx.powerUserSettings?.message_token_count_enabled !== false,
        );
        job.tokens = count.value || Math.max(1, job.tokens);
        job.first = true;
        finish(false);
    });
    window.addEventListener('offline', () => finish(true));
    bus.on(e.GENERATION_STOPPED, () => finish(true));
    bus.on(e.GENERATION_ENDED, () => {
        if (!job) return;
        if (context().streamingProcessor?.isStopped) return finish(true);
        const current = job;
        cancelEnd ??= waitForReply(context, () => {
            if (current === job) finish(true);
        });
    });
    bus.on(e.CHAT_CHANGED, () => {
        candidate = sentId = null;
        manual = false;
        finish(true);
        reset();
    });
}
