const valid = (n) => Number.isSafeInteger(n) && n > 0;
const estimate = (n) =>
    n ? { value: Math.ceil(n / 2), quality: 'estimated' } : { value: 0, quality: 'partial' };

// 仅本地取长度，不能把聊天、提示词或输入框的值交给分词服务。
// 多模态包只计文本部分。缺少酒馆整包数字时图片和工具的开销无法准确换算。
function promptSize(parts) {
    if (typeof parts === 'string') return parts.length;
    if (!Array.isArray(parts)) return 0;
    let size = 0;
    for (const part of parts) {
        if (typeof part === 'string') size += part.length;
        else if (Array.isArray(part?.content)) size += promptSize(part.content);
        else size += part?.content?.length ?? part?.text?.length ?? 0;
    }
    return size;
}

export function inputTokens(data, promptCount) {
    const usage = data?.usage?.prompt_tokens ?? data?.prompt_tokens;
    if (valid(usage)) return { value: usage, quality: 'exact' };
    const total = Array.isArray(data?.prompt) ? promptCount?.() : null;
    if (valid(total)) return { value: total, quality: 'exact' };
    return estimate(promptSize(data?.prompt ?? data?.input));
}

export function replyLength(row) {
    return (row?.mes?.length || 0) + (row?.extra?.reasoning?.length || 0);
}

export function outputTokens(row, base, enabled = true) {
    const n = row?.extra?.token_count;
    if (enabled && valid(n) && (!base || valid(base.tokens))) {
        return { value: Math.max(0, n - (base?.tokens || 0)), quality: 'exact' };
    }
    // 续写覆盖同一条消息。不能把这次的字数跟上次的 token 数相减。
    return estimate(Math.max(0, replyLength(row) - (base?.length || 0)));
}
