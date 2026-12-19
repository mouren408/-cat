import { measure, measured } from '../probe/timing.js';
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
        channel.onmessage = measured('stats', ({ data }) => {
            recent = data.recent;
            publish(data, 'sync');
        });

    // 广播用于快速去重，事务内再次检查，覆盖同时写入的情况。
    function commit(change) {
        if (change?.key && recent.includes(change.key)) return Promise.resolve(false);
        // 分段量统计回调的同步工作。事务排队、磁盘等待不算主线程耗时，
        // 只有实际调用 put 才记一次写入（包括提交时的同步克隆）。
        return new Promise(measured('stats', (resolve, reject) => {
            const tx = db.transaction('stats', 'readwrite');
            const table = tx.objectStore('stats');
            const request = table.get('totals');
            let state, changed;
            request.onsuccess = measured('stats', () => {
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
                if (changed || upgraded || !request.result)
                    measure('storage', () => table.put(state, 'totals'));
            });
            tx.onabort = () => reject(tx.error);
            tx.oncomplete = measured('stats', () => {
                recent = state.recent;
                publish(state, change && changed ? 'live' : 'sync');
                if (changed) channel?.postMessage(state);
                resolve(Boolean(changed));
            });
        }));
    }
    await commit();
    return commit;
}
