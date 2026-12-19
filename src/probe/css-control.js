// 临时对照只加独立样式，不读写任何已有元素的内联样式、类名或主题变量。
// animation:none 让随后打开的弹窗也直接显示终态，避免暂停在透明的起始帧。
const off = `{
    -webkit-animation:none!important; animation:none!important;
    -webkit-transition:none!important; transition:none!important;
    -webkit-backdrop-filter:none!important; backdrop-filter:none!important;
    -webkit-filter:none!important; filter:none!important;
}`;

// 伪元素分开写，不认识某个伪元素的旧 WebKit 仍能采用其余规则。
// !important 在最早的层优先。另写一份普通规则兼容不支持 @layer 的系统。
const rules = ['', '::before', '::after', '::backdrop', '::marker', '::placeholder', '::file-selector-button']
    .map(pseudo => `*${pseudo}${off} :host${pseudo}${off}`).join('\n');
const css = `@layer { ${rules} }\n${rules}`;

export function suppressEffects(roots) {
    const installed = [];
    function restore() {
        for (const style of installed) style.remove();
        installed.length = 0;
    }
    restore.missed = 0;
    for (const root of new Set(roots)) {
        let style;
        try {
            const doc = root.ownerDocument || root;
            const parent = root === doc ? doc.head || doc.documentElement : root;
            style = doc.createElement('style');
            style.textContent = css;
            parent.prepend(style);
            // 站点安全策略或已分离的根可能不允许应用此样式。
            if (style.sheet) installed.push(style);
            else {
                style.remove();
                restore.missed++;
            }
        } catch {
            style?.remove();
            restore.missed++;
        }
    }
    return restore;
}
