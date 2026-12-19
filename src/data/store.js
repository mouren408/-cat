import { exportBackup, previewBackup } from './backup.js';
import { initialState, report } from './statistics.js';

let current = initialState();
let revision = -1;
const listeners = new Set();

export const store = {
    getStamps: () => structuredClone(current.stamps),
    getSnapshot: () => structuredClone(current.metrics),
    getMetric: (id) => structuredClone(current.metrics[id]),
    getReport: () => report(current),
    exportCounts: () => exportBackup(current),
    previewCounts: (file,replace) => previewBackup(current,file,replace),
    subscribe(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
    },
};

export function emit(type, id, old, value, source = 'live', details = {}) {
    const event = Object.freeze({ type, id, old, new: value, delta: value - old, source, ...details });
    for (const fn of listeners) {
        try {
            fn(event);
        } catch (error) {
            console.error('[酒馆小书房]', error);
        }
    }
}

export function publish(state, source) {
    if (state.revision <= revision) return;
    const resetAt = state.details?.resetAt;
    const cleared = revision >= 0 && resetAt && resetAt !== current.details?.resetAt;
    const initialSync = revision < 0 && source === 'sync';
    revision = state.revision;
    const previous = current.metrics;
    const before = current.stamps;
    current = state;
    // 初次读盘只刷新入口，不重放旧邮票的解锁事件。
    if (initialSync) {
        emit('stampChanged', 'album', 0, 0, source);
    } else {
        for (const [id, stamp] of Object.entries(state.stamps)) {
            if (!before[id]) emit('stampUnlocked', id, 0, 1, source, { date: stamp.date });
            else if (before[id].seen !== stamp.seen || before[id].date !== stamp.date)
                emit('stampChanged', id, 1, 1, source);
        }
    }
    if (cleared) emit('stats:cleared', 'stats', 0, 0, source);
    for (const [id, metric] of Object.entries(state.metrics)) {
        const old = previous[id];
        if (old.value !== metric.value || old.quality !== metric.quality) {
            emit('metric:changed', id, old.value, metric.value, source, { quality: metric.quality });
        }
    }
}
