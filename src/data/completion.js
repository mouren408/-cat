import { later } from '../probe/timing.js';

// 酒馆的 GENERATION_ENDED 表示界面解锁。流式回复此时仍可能在别的扩展的
// MESSAGE_RECEIVED 回调里排队。这里只检查状态，不持有处理器、事件或消息对象。
export const replyTimeout = 30000;

export function waitForReply(context, expire) {
    const deadline = Date.now() + replyTimeout;
    function check() {
        const stream = context().streamingProcessor;
        const left = deadline - Date.now();
        if (stream?.isFinished && !stream.isStopped && left > 0) {
            timer = later(check, Math.min(500, left));
        } else {
            expire();
        }
    }
    // 通常在同一轮事件中就能收到回复并取消。没有回调也没有流的失败仍快速收尾。
    let timer = later(check, 250);
    return () => clearTimeout(timer);
}
