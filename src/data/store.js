import { initialState, report } from './statistics.js';

let current = initialState();
let revision = -1;
const listeners = new Set();

export const store = {
    getSnapshot: () => structuredClone(current.metrics),
    getMetric: (id) => structuredClone(current.metrics[id]),
    getReport: () => report(current),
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
    revision = state.revision;
    const previous = current.metrics;
    current = state;
    if (cleared) emit('stats:cleared', 'stats', 0, 0, source);
    for (const [id, metric] of Object.entries(state.metrics)) {
        const old = previous[id];
        if (old.value !== metric.value || old.quality !== metric.quality) {
            emit('metric:changed', id, old.value, metric.value, source, { quality: metric.quality });
        }
    }
}
