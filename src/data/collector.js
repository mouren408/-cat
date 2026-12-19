import { later, measured } from '../probe/timing.js';
import { inputTokens, outputTokens, replyLength } from './counts.js';
import { playClock } from './clock.js';
import { replyTimeout, waitForReply } from './completion.js';
import { emit, store } from './store.js';

const continuations = new Set(['continue', 'append', 'appendFinal']);
const ignore = new Set(['quiet', 'impersonate', 'first_message', 'command']);
const context = () => SillyTavern.getContext();

// 仅散列会话/卡片标识与时间元数据。角色顺序、楼号在删除和切换后都可能变。
function keyOf(...metadata) {
    let a = 0,
        b = 1;
    for (const char of JSON.stringify(metadata)) {
        a = Math.imul(a ^ char.codePointAt(0), 16777619);
        b = Math.imul(b ^ char.codePointAt(0), 65599);
    }
    return [a, b].join('/');
}
export function roleKey(character) {
    if (!character) return null;
    const file = character.avatar;
    return file && file !== 'none'
        ? keyOf('card', file)
        : character.name
          ? keyOf('name', character.name)
          : null;
}
function role(ctx, row) {
    if (ctx.groupId != null) {
        if (row?.is_user) return null;
        if (row?.original_avatar) return roleKey({ avatar: row.original_avatar });
    }
    return roleKey(ctx.characters?.[ctx.characterId]);
}
function conversation(ctx) {
    return keyOf(ctx.groupId ?? role(ctx), ctx.chatId);
}
function messageKey(ctx, index, message) {
    return keyOf(
        conversation(ctx),
        role(ctx, message),
        message.is_user,
        message.send_date ?? index,
        message.gen_started,
        message.swipe_id ?? 0,
    );
}

export function observeChat(commit, promptCount, get = context) {
    const { eventSource: bus, eventTypes: e } = get();
    // 只量小书房自己的处理器，不修改宿主的事件总线，也不计等待消息的时间。
    const on = (type, fn) => bus.on(type, measured('stats', fn));
    const delayed = new Map();
    let run,
        active = listen(),
        sequence = 0;
    function listen() {
        const handler = measured('stats', (index, type) => received(handler, index, type));
        bus.makeFirst(e.MESSAGE_RECEIVED, handler);
        return handler;
    }
    function forget(handler) {
        clearTimeout(delayed.get(handler)?.timer);
        delayed.delete(handler);
    }
    function moveOn() {
        // 酒馆发事件时复制监听列表。只有已发出、还在前一个扩展里的通知能调到旧监听者。
        // 切卡或重抽后，哪怕楼号、生成类型完全相同，新通知也不能代领旧账。
        if (run?.reply) {
            const handler = active;
            const entry = run.reply;
            bus.removeListener(e.MESSAGE_RECEIVED, handler);
            active = listen();
            delayed.set(handler, entry);
            entry.timer = later(() => forget(handler), Math.max(0, entry.change.at + replyTimeout - Date.now()));
        }
        finish();
    }
    function finish(current = run) {
        if (!current || current !== run) return;
        clearTimeout(current.guard);
        current.cancelEnd?.();
        run = null;
        emit('generation:ended', 'generation', 1, 0);
    }
    on(e.GENERATION_STARTED, (type, options, dryRun) => {
        if (dryRun || ignore.has(type)) return;
        moveOn();
        const ctx = get();
        if (ctx.onlineStatus === 'no_connection') return;
        const previous = ctx.chat.at(-1);
        const current = {
            type,
            chat: conversation(ctx),
            start: Date.now(),
            replacing: type === 'regenerate' && previous && !previous.is_user,
            base: continuations.has(type)
                ? { tokens: previous?.extra?.token_count, length: replyLength(previous) }
                : null,
        };
        run = current;
        // 未连接、命令或连接检查提前结束时，酒馆可能没有 GENERATION_ENDED。
        current.guard = later(() => {
            if (run === current && !current.sentAt && !get().streamingProcessor) finish(current);
        }, 30000);
        emit('generation:started', 'generation', 0, 1);
    });
    on(e.MESSAGE_SENT, (index) => {
        const ctx = get();
        const row = ctx.chat[index];
        if (!row?.is_user || row.is_system) return;
        void commit({
            at: Date.now(),
            key: messageKey(ctx, index, row),
            role: role(ctx, row),
            floor: 'userFloors',
        });
    });
    // 群聊在外层和每位实际说话的成员处都会触发开始。只有组好一包才记一次输入。
    on(e.GENERATE_AFTER_DATA, (data, dryRun) => {
        if (dryRun || !run || run.sentAt !== undefined || run.chat !== conversation(get())) return;
        run.sentAt = Date.now();
        const input = inputTokens(data, promptCount);
        // 组包只有一个计数入口。群里第二个角色和续写没有新的发送动作，仍然留下余数。
        emit('prompt:counted', 'inputTokens', 0, input.value, 'live', { quality: input.quality });
        void commit({ at: run.sentAt, key: keyOf('prompt', run.chat, run.start, ++sequence), input });
    });
    on(e.STREAM_TOKEN_RECEIVED, (chunk) => {
        if (run && run.firstAt === undefined && chunk?.length) run.firstAt = Date.now();
    });
    function result(current, ctx, index, type) {
        const row = ctx.chat[index];
        if (!row || row.is_user || row.is_system) return null;
        const continuation = continuations.has(type) || continuations.has(current.type);
        const reroll = current.type === 'swipe' || type === 'swipe' || !!current.replacing;
        const count = outputTokens(
            row,
            continuation ? current.base : null,
            ctx.powerUserSettings?.message_token_count_enabled !== false,
        );
        const waitMs =
            current.firstAt === undefined ? null : current.firstAt - (current.sentAt ?? current.start);
        return {
            at: Date.now(),
            key: messageKey(ctx, index, row),
            role: role(ctx, row),
            floor: continuation || reroll ? null : 'aiFloors',
            reroll,
            count,
            waitMs,
        };
    }
    // 出错也可能发同名通知。只有收到相符的完成事件，才用它对应的数结账。
    function received(handler, index, type) {
        if (ignore.has(type)) return;
        if (handler !== active) {
            const entry = delayed.get(handler);
            if (!entry || entry.index !== index || entry.type !== type) return;
            forget(handler);
            if (Date.now() - entry.change.at < replyTimeout) void commit(entry.change);
            return;
        }
        if (!run) return;
        const ctx = get();
        if (ctx.streamingProcessor?.isStopped || run.chat !== conversation(ctx)) return finish();
        if (ctx.streamingProcessor?.isFinished === false) return;
        const { reply } = run;
        if (reply && (reply.index !== index || reply.type !== type)) return;
        const change = reply?.change ?? result(run, ctx, index, type);
        if (!change) return;
        finish();
        void commit(change);
    }
    on(e.GENERATION_ENDED, () => {
        const current = run;
        if (!current || current.cancelEnd) return;
        const ctx = get();
        const stream = ctx.streamingProcessor;
        if (stream?.isFinished && !stream.isStopped && !stream.abortController?.signal?.aborted &&
            Number.isInteger(stream.messageId) && stream.type && !ignore.has(stream.type) &&
            current.chat === conversation(ctx)) {
            const { messageId: index, type } = stream;
            const change = result(current, ctx, index, type);
            if (change) current.reply = { index, type, change };
        }
        current.cancelEnd = waitForReply(get, () => finish(current));
    });
    on(e.GENERATION_STOPPED, () => finish());
    // 切到已有候选才算。酒馆开始新一轮生成时也发此事件，此时下标尚在末尾之外。
    if (e.MESSAGE_SWIPED) on(e.MESSAGE_SWIPED, index => {
        const row = get().chat[index];
        if (row && !row.is_user && !row.is_system && Number.isInteger(row.swipe_id) &&
            row.swipe_id >= 0 && row.swipes?.length > 1 && row.swipe_id < row.swipes.length && !store.getStamps()['07'])
            void commit({ stampEvent: 'swipe', at: Date.now() });
    });
    on(e.CHAT_CHANGED, moveOn);
    return () => {
        for (const handler of delayed.keys()) forget(handler);
        finish();
    };
}

export function collect(commit, promptCount) {
    const clock = playClock(commit);
    const stop = observeChat(commit, promptCount);
    // 包括其他标签发来的清空。下一次真实交互再开始计时。
    const off = store.subscribe((event) => {
        if (event.type === 'stats:cleared') clock.discard();
    });
    return {
        flush: clock.flush,
        stop: () => {
            stop();
            off();
            clock.pause();
        },
    };
}
