import { isLocal, externalCallback, eventSpan, measure, ownCallback } from './timing.js';
import { watchEvents } from './events.js';
import { watchInsertions } from './insertions.js';

// 脚本和样式表共用同一条目录白名单。参数、控制字符及编码后的路径分隔符都不能进入报告。
export function extensionName(directory) {
    let name;
    try { name = decodeURIComponent(directory); } catch { return null; }
    return /^[\p{L}\p{M}\p{N} _@.+()-]{1,80}$/u.test(name) && !/^\.{1,2}$/.test(name) ? name : null;
}

// WebKit 的 fn@url 和 Chromium 的 at fn (url) 都只取脚本路径。原栈不缓存、不进报告。
// 回调的归属以注册位置为准。优先用最近的酒馆或扩展文件，不能识别的留在「未归属」。
export function owner(stack, root = '') {
    for (const line of String(stack || '').split('\n')) {
        const url = line.match(/(?:https?|tauri|asset|file|app):\/\/[^\s]+/i)?.[0]?.replace(/\)$/,'') ||
            line.match(/(?:^|@|\()((?:\/(?:scripts|tauri)\/|\/script\.js)[^\s)]*)/)?.[1];
        if (!url) continue;
        const path = url.split(/[?#]/,1)[0].replace(/:\d+(?::\d+)?$/, '').replace(/^[^:]+:\/\/[^/]*/, '');
        if (root && path.startsWith(root)) {
            if (/^src\/probe\/(?:trace|timing|events|insertions)\.js$/.test(path.slice(root.length))) continue;
            return null;
        }
        const match = path.match(/^\/scripts\/extensions\/(third-party\/)?([^/]+)\/.+\.(?:[cm]?js|ts)$/i);
        if (match) {
            const name = extensionName(match[2]);
            return name ? (match[1] ? '@+' : '@-')+name : '@?';
        }
        if (/^\/(?:script\.js|(?:scripts|tauri)\/.+\.[cm]?js)$/i.test(path)) return '@st';
    }
    return '@?';
}

export function watchPage(env, root) {
    const undo = [], missed = [];
    const known = new WeakMap();
    let enabled = true;
    function identify(callback) {
        if (!enabled || !callback || isLocal(callback)) return null;
        if (known.has(callback)) return known.get(callback);
        return measure('probe', () => {
            let kind;
            try { kind = owner(new Error().stack, root); } catch { kind = '@?'; }
            known.set(callback, kind);
            return kind;
        });
    }
    function wrap(fn) {
        if (typeof fn !== 'function') return fn;
        const kind = identify(fn);
        return kind ? externalCallback(kind,fn) : fn;
    }
    function patch(key, constructor) {
        const original = env[key];
        if (typeof original !== 'function') return missed.push(key);
        // Proxy 保持构造器、原型、instanceof、参数、原生 id 和取消语义。
        const hook = new Proxy(original,constructor ? {
            construct(target,args,newTarget) {
                args[0] = wrap(args[0]);
                return Reflect.construct(target,args,newTarget);
            },
        } : {
            apply(target,receiver,args) {
                if (args.length) args[0] = wrap(args[0]);
                return Reflect.apply(target,receiver,args);
            },
        });
        const previous = Object.getOwnPropertyDescriptor(env,key);
        try {
            env[key] = hook;
            if (env[key] !== hook) return missed.push(key);
            undo.push(() => {
                // 别的扩展在此之后又包了一层时，留下它的实现，并让我们这层直接透传。
                if (env[key] !== hook) return;
                if (previous) Object.defineProperty(env,key,previous);
                else delete env[key];
            });
        } catch { missed.push(key); }
    }
    for (const key of ['requestAnimationFrame','setTimeout','setInterval']) patch(key,false);
    for (const key of ['MutationObserver','ResizeObserver']) patch(key,true);
    try {
        undo.push(watchEvents(env, callback => {
            const kind = identify(callback);
            return kind ? eventSpan(kind) : null;
        }));
    } catch { missed.push('事件'); }
    return {
        missed,
        stop() {
            enabled = false;
            for (const off of undo.reverse()) {
                try { off(); } catch { /* 只读宿主仍须继续撤回其他入口。 */ }
            }
            undo.length = 0;
        },
    };
}

// 只在用户主动开启后接入。设置页被关掉、忘了按开始时也有时间上限。
let watcher, timer, insertions;
export function finishInsertions() {
    // 快照只用弱引用。正式采样前撤回 DOM 包装，避免把取栈时间计入扩展耗时。
    const sample = insertions;
    insertions = null;
    sample?.stop();
    return {owners:sample?.owners, existing:sample?.existing, root:watcher?.root};
}
export function detachTrace() {
    clearTimeout(timer);
    finishInsertions();
    watcher?.stop();
    watcher = null;
}
export function attachTrace(root, early = false) {
    if (!watcher) {
        watcher = watchPage(window,root);
        watcher.early = early;
        watcher.root = root;
        try {
            insertions = watchInsertions(window, () => {
                const who = owner(new Error().stack,root);
                return who?.startsWith('@+') ? who.slice(2) : null;
            });
        } catch { /* 宿主限制接入时仍可查已加载扩展的结构标记。 */ }
    }
    clearTimeout(timer);
    timer = setTimeout(ownCallback(detachTrace), 90000);
    return {early:watcher.early, missed:watcher.missed};
}

const nextLoad = 'little-study:trace-once';
export function armTrace(armed) {
    try {
        if (armed) sessionStorage.setItem(nextLoad,'1');
        else sessionStorage.removeItem(nextLoad);
        return true;
    } catch { return false; }
}
export function earlyTrace(root) {
    try {
        if (sessionStorage.getItem(nextLoad) !== '1' || !armTrace(false)) return false;
        attachTrace(root,true);
        return true;
    } catch { return false; }
}
