import { inputTokens, outputTokens, replyLength } from './counts.js';
import { playClock } from './clock.js';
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
    let run,
        sequence = 0;
    function finish(current = run) {
        if (!current || current !== run) return;
        clearTimeout(current.guard);
        clearTimeout(current.ending);
        run = null;
        emit('generation:ended', 'generation', 1, 0);
    }
    bus.on(e.GENERATION_STARTED, (type, options, dryRun) => {
        if (dryRun || ignore.has(type)) return;
        finish();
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
        current.guard = setTimeout(() => {
            if (run === current && !current.sentAt && !get().streamingProcessor) finish(current);
        }, 30000);
        emit('generation:started', 'generation', 0, 1);
    });
    bus.on(e.MESSAGE_SENT, (index) => {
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
    bus.on(e.GENERATE_AFTER_DATA, (data, dryRun) => {
        if (dryRun || !run || run.sentAt !== undefined || run.chat !== conversation(get())) return;
        run.sentAt = Date.now();
        const input = inputTokens(data, promptCount);
        // 组包只有一个计数入口。群里第二个角色和续写没有新的发送动作，仍然留下余数。
        emit('prompt:counted', 'inputTokens', 0, input.value, 'live', { quality: input.quality });
        void commit({ at: run.sentAt, key: keyOf('prompt', run.chat, run.start, ++sequence), input });
    });
    bus.on(e.STREAM_TOKEN_RECEIVED, (chunk) => {
        if (run && run.firstAt === undefined && chunk?.length) run.firstAt = Date.now();
    });
    // 出错时酒馆会先发一个相同名字的通知。在处理器被清空前分辨，只接收正常结束的回复。
    bus.makeFirst(e.MESSAGE_RECEIVED, (index, type) => {
        if (!run || ignore.has(type)) return;
        const ctx = get(),
            row = ctx.chat[index];
        if (ctx.streamingProcessor?.isStopped || run.chat !== conversation(ctx)) return finish();
        if (!row || row.is_user || row.is_system) return;
        const current = run;
        const continuation = continuations.has(type) || continuations.has(current.type);
        const reroll = current.type === 'swipe' || type === 'swipe' || !!current.replacing;
        const count = outputTokens(
            row,
            continuation ? current.base : null,
            ctx.powerUserSettings?.message_token_count_enabled !== false,
        );
        const waitMs =
            current.firstAt === undefined ? null : current.firstAt - (current.sentAt ?? current.start);
        finish(current);
        void commit({
            at: Date.now(),
            key: messageKey(ctx, index, row),
            role: role(ctx, row),
            floor: continuation || reroll ? null : 'aiFloors',
            reroll,
            count,
            waitMs,
        });
    });
    bus.on(e.GENERATION_ENDED, () => {
        const current = run;
        if (!current) return;
        // 流式回复在解锁界面后才发 MESSAGE_RECEIVED，给同轮异步回调留一点时间。
        clearTimeout(current.ending);
        current.ending = setTimeout(() => finish(current), 250);
    });
    bus.on(e.GENERATION_STOPPED, () => finish());
    bus.on(e.CHAT_CHANGED, () => finish());
    return () => finish();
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
