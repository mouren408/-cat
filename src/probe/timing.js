// 本插件的固定计时入口。可选的跨扩展追查单独装卸，不能再给这些入口套一层。
// 入口在执行时才看开关，因而能计到测试开始前就排好队的定时器和观察器。
let current;
const pendingFrames = new WeakMap();
const local = new WeakSet();
export function ownCallback(callback) {
    local.add(callback);
    return callback;
}
export function isLocal(callback) {
    return local.has(callback);
}

export function startTiming(clock = () => performance.now(), external = false) {
    const session = {clock, external, row:Object.create(null), parent:null, spent:0};
    current = session;
    return {
        // 由采样 rAF 在相邻两次回调的交界处取走。只保留各类次数和同步耗时。
        take() {
            const row = session.row;
            session.row = Object.create(null);
            return row;
        },
        stop() {
            if (current === session) current = null;
        },
    };
}

function time(session, kind, callback, receiver, args) {
    const parent = session.parent;
    const scope = {nested:0};
    session.parent = scope;
    const begin = session.clock();
    try {
        return callback.apply(receiver, args);
    } finally {
        // 不 await 返回值。IDB 等待期间其他任务照常运行，不能把这段墙钟时间归给写入。
        const elapsed = session.clock() - begin;
        session.parent = parent;
        if (parent) parent.nested += elapsed;
        add(session, kind, Math.max(0, elapsed - scope.nested));
    }
}

function add(session, kind, ms) {
    session.spent += ms;
    if (kind.startsWith('@')) {
        const names = session.row.external ??= new Map();
        names.set(kind, (names.get(kind) || 0) + ms);
        return;
    }
    const entry = session.row[kind] ??= {calls:0, ms:0};
    entry.calls++;
    entry.ms += ms;
}

// 原生 setInterval 和观察器可能活过本轮。停测后只转交原调用，不保留参数或报告。
export function externalCallback(kind, callback) {
    return function() {
        if (!current?.external) return callback.apply(this, arguments);
        return time(current, kind, callback, this, arguments);
    };
}

// 事件监听器必须保持原始身份。遇到 stopImmediatePropagation 而未收到后标记时
// 直接放弃这次计时，不用跨事件栈，也不让这个标记夹住后续的其他任务。
export function eventSpan(kind) {
    let since, spent, active;
    return {
        begin() {
            active = current?.external ? current.row : null;
            if (!active) return;
            since = current.clock();
            spent = current.spent;
        },
        end() {
            if (!active || current?.row !== active) return;
            active = null;
            const ms = Math.max(0, current.clock() - since - (current.spent - spent));
            if (current.parent) current.parent.nested += ms;
            add(current, kind, ms);
        },
    };
}

export function measure(kind, callback) {
    return current ? time(current, kind, callback) : callback();
}

export function measured(kind, callback) {
    return ownCallback(function() {
        if (!current) return callback.apply(this, arguments);
        return time(current, kind, callback, this, arguments);
    });
}

export function later(callback, delay, ...args) {
    return setTimeout(measured('timer', callback), delay, ...args);
}

export function onFrame(callback) {
    // 走路等每帧都会重约同一个函数，直接复用包装，返回原生 id 以便随时取消。
    let handler = pendingFrames.get(callback);
    if (!handler) {
        handler = measured('raf', callback);
        pendingFrames.set(callback, handler);
    }
    return requestAnimationFrame(handler);
}
