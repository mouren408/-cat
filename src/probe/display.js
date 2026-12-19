// 小窗不参与页面排版。邮票册在浏览器顶层，打开时要把小窗也带到同一层。
export function meter() {
    const host = document.createElement('div');
    host.id = 'little-study-meter';
    host.setAttribute('aria-hidden','true');
    const root = host.attachShadow({mode:'open'});
    root.innerHTML = `<style>
        :host { all:initial }
        div { width:max-content;max-width:90vw;color:#fff9ef;background:rgba(30,32,37,.76);
            font:12px/1.5 -apple-system,system-ui,sans-serif;font-variant-numeric:tabular-nums;
            padding:4px 9px;border-radius:9px;pointer-events:none;-webkit-user-select:none;user-select:none }
        b {display:block;color:#ffe1a9;font-size:15px;line-height:1.6}
        b:empty {display:none}
    </style><div><span></span><b></b></div>`;
    const reading = root.querySelector('span'), step = root.querySelector('b');
    host.style.cssText = 'position:fixed;z-index:2147483646;pointer-events:none!important;top:max(8px,env(safe-area-inset-top));'+
        'width:max-content;height:max-content;margin:0;background:none;padding:0;border:0;bottom:auto;overflow:visible';
    let right, width = innerWidth;
    const resize = () => { width = innerWidth; };
    window.addEventListener('resize',resize);
    function side(next) {
        if (right === next) return;
        right = next;
        host.style.left = right ? 'auto' : 'max(8px,env(safe-area-inset-left))';
        host.style.right = right ? 'max(8px,env(safe-area-inset-right))' : 'auto';
    }
    function layer(dialog) {
        const parent = dialog || document.body;
        if (host.parentNode === parent) return;
        host.remove();
        parent.append(host);
        // 有的 WebView 会裁切正在变换的弹窗子元素。支持手动浮层时避开该裁切。
        if (!dialog || !host.showPopover) return host.removeAttribute('popover');
        host.setAttribute('popover','manual');
        try { host.showPopover(); } catch { host.removeAttribute('popover'); }
    }
    side(false);
    layer(null);
    return {
        layer,
        avoid(point, size) {
            if (!point || point.y > size + 80) return;
            if (point.x < width*.47) side(true);
            else if (point.x > width*.53) side(false);
        },
        show({fps,max,slow}, guide) {
            const label = (fps ?? '—')+' fps　10s 最长 '+(max ? Math.round(max) : '—')+' ms　>50ms '+slow+' 次';
            if (reading.textContent !== label) reading.textContent = label;
            if (step.textContent !== guide) step.textContent = guide;
        },
        remove() { window.removeEventListener('resize',resize); host.remove(); },
    };
}

// 只在结束后生成报告窗口。复制直接使用本次生成的字符串，不从页面或选择区取字。
export function showReport(text) {
    const host = document.createElement('div');
    host.id = 'little-study-probe-result';
    const root = host.attachShadow({mode:'open'});
    root.innerHTML = `<style>
        :host {all:initial}
        dialog {background:#fffaf2;color:#332f2b;border:1px solid #baab97;border-radius:20px;
            box-sizing:border-box;padding:20px;width:min(500px,94vw);max-height:90vh;max-height:90dvh;
            overflow:auto;overscroll-behavior:contain;margin:auto;font:15px/1.55 system-ui,sans-serif}
        dialog[open] {display:flex;flex-direction:column}
        dialog::backdrop {background:#14151666}
        h2 {font-size:18px;margin:0}
        pre {font:13px/1.65 ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere;
            min-height:3em;overflow:auto;overscroll-behavior:contain;
            margin:12px 0;-webkit-user-select:text;user-select:text}
        footer {display:flex;gap:10px;justify-content:flex-end}
        button {padding:7px 22px;border-radius:12px;border:1px solid #ab9785;color:inherit;
            background:none;font:inherit;cursor:pointer;min-height:44px;touch-action:manipulation}
        button:last-child {background:#315f58;color:white;border-color:#315f58}
        p {font-size:13px;color:#63574e;margin:8px 0 14px}
        @media(prefers-color-scheme:dark){
            dialog {background:#272627;color:#fbf4e8;border-color:#796c5d}
            p {color:#d8cdbc}
        }
    </style><dialog aria-labelledby="probe-title">
        <h2 id="probe-title">卡顿小检查</h2><pre tabindex="0" aria-label="检查报告"></pre>
        <p role="status">只在本页显示。关掉小检查就会清除。</p>
        <footer><button type="button">关闭</button><button type="button" autofocus>复制</button></footer>
    </dialog>`;
    const dialog = root.querySelector('dialog');
    const pre = root.querySelector('pre');
    const status = root.querySelector('p');
    pre.textContent = text;
    const [close, copy] = root.querySelectorAll('button');
    close.onclick = () => dialog.close();
    dialog.onclose = () => host.remove();
    copy.onclick = async () => {
        try {
            await navigator.clipboard.writeText(text);
            status.textContent = '已复制报告。';
        } catch {
            // file:// 或宿主禁止剪贴板时仍可长按手动复制，不读取任何现有剪贴板内容。
            status.textContent = '这里不能自动复制，请长按上面的报告选择并复制。';
            const range = document.createRange();
            range.selectNodeContents(pre);
            const selection = window.getSelection();
            selection?.removeAllRanges();
            selection?.addRange(range);
        }
    };
    document.body.append(host);
    dialog.showModal();
}
