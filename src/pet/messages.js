// 从末端跳过美化加的页脚。标准布局只检查最后一个节点，有包装时只查该包装。
export function lastMessage(chat) {
    if (!chat) return null;
    let fallback = null;
    for (let node = chat.lastElementChild; node; node = node.previousElementSibling) {
        if (node.matches('.mes')) {
            if (node.classList.contains('last_mes')) return node;
            fallback ??= node;
        } else if (node.childElementCount) {
            const marked = node.querySelector('.mes.last_mes');
            if (marked) return marked;
            if (!fallback) {
                const rows = node.getElementsByClassName('mes');
                fallback = rows[rows.length - 1];
            }
        }
    }
    // 酒馆重建期间标记可能暂缺。:last-of-type 会选中第一个包装里的楼，或被同标签页脚挡住。
    return fallback ?? null;
}
