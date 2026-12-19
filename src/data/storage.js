import { updateStats } from './backup.js';
import { initialState, upgrade } from './statistics.js';

export async function openStorage(handle, publish) {
    const name = 'little-study:' + handle;
    const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open(name, 1);
        request.onupgradeneeded = () => request.result.createObjectStore('stats');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
    const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(name) : null;
    let recent = [];
    if (channel)
        channel.onmessage = ({ data }) => {
            recent = data.recent;
            publish(data, 'sync');
        };

    // 广播用于快速去重，事务内再次检查，覆盖同时写入的情况。
    function commit(change) {
        if (change?.key && recent.includes(change.key)) return Promise.resolve(false);
        return new Promise((resolve, reject) => {
            const tx = db.transaction('stats', 'readwrite');
            const table = tx.objectStore('stats');
            const request = table.get('totals');
            let state, changed;
            request.onsuccess = () => {
                state = request.result ?? initialState();
                const upgraded = upgrade(state);
                try {
                    // 这次打开小书房本身就能收到周年票，无需等到下一次聊天。
                    changed = updateStats(state, change ?? { stampEvent:'study', at:Date.now() });
                } catch (error) {
                    tx.abort();
                    reject(error);
                    return;
                }
                if (changed || upgraded || !request.result) table.put(state, 'totals');
            };
            tx.onabort = () => reject(tx.error);
            tx.oncomplete = () => {
                recent = state.recent;
                publish(state, change && changed ? 'live' : 'sync');
                if (changed) channel?.postMessage(state);
                resolve(Boolean(changed));
            };
        });
    }
    await commit();
    return commit;
}
