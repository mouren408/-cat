// 原监听保持原身份和原选项。相邻的两个被动标记只看经过的时间，不接收事件内容。
// 测量前就有的监听无法枚举，即使再次注册，也交给浏览器按原有规则去重。
const watched = new Set(['scroll','resize','orientationchange','wheel','pointermove','touchmove','mousemove']);

// 遇到带访问器的选项交回原生接口，避免多读一次 getter 改变网页行为。
function optionsOf(options) {
    if (!options || typeof options !== 'object') return {capture:!!options};
    for (const key of ['capture','once','signal']) {
        if (key in options && !Object.getOwnPropertyDescriptor(options,key)?.hasOwnProperty('value')) return;
    }
    return {capture:!!options.capture, once:!!options.once, signal:options.signal};
}

export function watchEvents(env, span) {
    const proto = env.EventTarget?.prototype;
    const add = proto?.addEventListener, remove = proto?.removeEventListener;
    if (typeof add !== 'function' || typeof remove !== 'function') throw new TypeError('EventTarget');
    const beforeAdd = Object.getOwnPropertyDescriptor(proto,'addEventListener');
    const beforeRemove = Object.getOwnPropertyDescriptor(proto,'removeEventListener');
    let live = true;
    const index = new WeakMap(), pending = new Set();
    function lookup(target, type, callback, options) {
        if (!live || !watched.has(type) || !callback ||
            (typeof callback !== 'function' && typeof callback !== 'object')) return;
        const flags = optionsOf(options);
        if (!flags) return;
        const key = type + (flags.capture ? '1' : '0');
        let groups = index.get(target);
        if (!groups) index.set(target, groups = new WeakMap());
        let listeners = groups.get(callback);
        if (!listeners) groups.set(callback, listeners = new Map());
        return {key, listeners, ...flags};
    }
    function pair(target, type, mark, {key,listeners,capture,once,signal}) {
        const opts = {capture,passive:true,once};
        function begin() {
            if (once) listeners.delete(key);
            try { mark.begin(); } catch { /* 检查不影响后续监听 */ }
        }
        function end() {
            try { mark.end(); } catch { /* 计时失败只丢弃这一笔 */ }
            if (once) clear();
        }
        function clear() {
            if (!pending.delete(clear)) return;
            if (listeners.get(key) === clear) listeners.delete(key);
            remove.call(target,type,begin,opts);
            remove.call(target,type,end,opts);
            if (signal) remove.call(signal,'abort',clear,false);
        }
        pending.add(clear);
        listeners.set(key,clear);
        try {
            if (signal) add.call(signal,'abort',clear,{once:true});
            add.call(target,type,begin,opts);
        } catch {
            clear();
            return;
        }
        return {clear,finish() {
            if (pending.has(clear)) add.call(target,type,end,opts);
        }};
    }
    function addEventListener(type, callback, options) {
        let marks;
        try {
            const entry = lookup(this,type,callback,options);
            if (entry && !entry.signal?.aborted && !entry.listeners.has(entry.key)) {
                const mark = span(callback);
                if (mark) marks = pair(this,type,mark,entry);
            }
        } catch { /* 接口不兼容时仍注册原监听 */ }
        let result;
        try { result = add.apply(this,arguments); }
        catch (error) { marks?.clear(); throw error; }
        try { marks?.finish(); } catch { marks.clear(); }
        return result;
    }
    function removeEventListener(type, callback, options) {
        const result = remove.apply(this,arguments);
        try {
            const entry = lookup(this,type,callback,options);
            entry?.listeners.get(entry.key)?.();
        } catch { /* 原监听已移除 */ }
        return result;
    }
    function restore(key, fn, descriptor) {
        if (proto[key] !== fn) return;
        if (descriptor) Reflect.defineProperty(proto,key,descriptor);
        else Reflect.deleteProperty(proto,key);
    }
    function stop() {
        if (!live) return;
        live = false;
        // 不覆盖稍后由其他扩展换上的方法。
        restore('addEventListener',addEventListener,beforeAdd);
        restore('removeEventListener',removeEventListener,beforeRemove);
        for (const clear of pending) clear();
    }
    try {
        proto.addEventListener = addEventListener;
        proto.removeEventListener = removeEventListener;
        if (proto.addEventListener !== addEventListener || proto.removeEventListener !== removeEventListener)
            throw new TypeError('EventTarget');
    } catch (error) {
        stop();
        throw error;
    }
    return stop;
}
