import { measure } from '../probe/timing.js';
import { addProbe } from '../probe/panel.js';
import { skins } from './skins/index.js';

export function controls(ctx, settings, update, place, tuck, stats) {
    const panel = document.createElement('div');
    panel.id = 'little-study-pet-settings';
    panel.innerHTML = `<div class="inline-drawer">
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>酒馆小书房</b><div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content">
            <div class="pet-group">
                <div class="pet-line">
                    <label class="checkbox_label"><input class="pet-show" type="checkbox">显示猫猫</label>
                    <button type="button" class="pet-hide">先藏起来</button>
                </div>
                <label class="pet-line">猫猫类型 <select aria-label="猫猫类型"></select></label>
                <label class="pet-line">闲时爱不爱动
                    <select class="pet-idle" aria-label="闲时爱不爱动">
                        <option value="normal">照常</option>
                        <option value="rare">偶尔</option>
                        <option value="quiet">安静</option>
                    </select>
                </label>
                <label class="pet-line">出字时陪我到哪里
                    <select class="pet-reply" aria-label="出字时陪我到哪里">
                        <option value="follow">跟着回复</option>
                        <option value="edge">只在栏边看</option>
                    </select>
                </label>
                <small class="pet-motion" role="status"></small>
                <label class="pet-size">猫猫大小 <output></output>
                    <input type="range" aria-label="猫猫大小" min="65" max="150" step="5">
                </label>
                <div class="pet-buttons">
                    <button type="button" class="pet-place" aria-pressed="false">选睡窝</button>
                    <button type="button" class="pet-reset" disabled>恢复默认窝</button>
                </div>
                <small>平时拎走不改窝。选好睡窝和上面的设置，刷新后还在。「先藏起来」只管这一次。</small>
                <small class="pet-hint" role="status"></small>
            </div>
            <div class="pet-group">
                <div class="pet-journal">
                    <button type="button" class="pet-stats">聊天小记</button>
                </div>
                <small>轻点逗它，来回滑是摸摸。看到「可拖动」就能拎走。长按不动看聊天小记，键盘选中猫后按 Alt + 回车。</small>
                <small>每攒满 10,000 个输入 token，猫猫就打一个孔。</small>
                <small class="pet-credit"></small>
                <div class="pet-buttons">
                    <button type="button" class="pet-export">导出数据</button>
                    <button type="button" class="pet-import">导入数据</button>
                </div>
            </div>
            <div class="pet-group pet-danger">
                <button type="button" class="pet-clear">清空统计</button>
            </div>
        </div>
    </div>`;
    const show = panel.querySelector('.pet-show'),
        slider = panel.querySelector('[type=range]');
    const output = panel.querySelector('output');
    const type = panel.querySelector('select[aria-label="猫猫类型"]');
    const reply = panel.querySelector('.pet-reply');
    reply.value = settings.replyMode === 'edge' ? 'edge' : 'follow';
    reply.onchange = () => {
        settings.replyMode = reply.value;
        update();
        measure('settings', () => ctx.saveSettingsDebounced());
    };
    const idle = panel.querySelector('.pet-idle');
    idle.value = settings.idleMode || 'normal';
    idle.onchange = () => {
        settings.idleMode = idle.value;
        update(true);
        measure('settings', () => ctx.saveSettingsDebounced());
    };
    for (const [key, skin] of Object.entries(skins)) type.add(new Option(skin.name, key));
    type.value = settings.skin;
    type.onchange = () => {
        settings.skin = type.value;
        settings.skinChosen = true;
        update();
        measure('settings', () => ctx.saveSettingsDebounced());
    };
    show.checked = settings.visible;
    slider.value = settings.scale;
    output.value = slider.value + '%';
    show.onchange = slider.oninput = () => {
        settings.visible = show.checked;
        settings.scale = slider.valueAsNumber;
        output.value = slider.value + '%';
        update();
        measure('settings', () => ctx.saveSettingsDebounced());
    };
    const location = panel.querySelector('.pet-place'),
        hide = panel.querySelector('.pet-hide'),
        restore = panel.querySelector('.pet-reset');
    panel.querySelector('.pet-stats').onclick = stats.open;
    panel.querySelector('.pet-clear').onclick = stats.askClear;
    panel.querySelector('.pet-export').onclick = stats.download;
    panel.querySelector('.pet-import').onclick = stats.upload;
    location.onclick = () => {
        place('toggle');
        if (location.getAttribute('aria-pressed') !== 'true') return;
        // 手机版的扩展抽屉会盖住聊天区。只收起当前打开的抽屉。
        panel
            .closest('#rm_extensions_block.openDrawer')
            ?.parentElement.querySelector('.drawer-toggle .drawer-icon')
            ?.click();
    };
    restore.onclick = () => place('clear');
    hide.onclick = tuck;
    function status(placing, temp) {
        hide.textContent = temp ? '叫猫猫回来' : '先藏起来';
        hide.disabled = !settings.visible;
        location.disabled = !settings.visible || temp;
        location.textContent = placing ? '取消选窝' : '选睡窝';
        location.setAttribute('aria-pressed', String(placing));
        restore.disabled = !settings.home;
        panel.querySelector('.pet-hint').textContent = placing
            ? '拖动猫猫，松手记住新窝。点一下取消。'
            : temp
              ? '这次先藏起来，刷新后恢复。'
              : !settings.visible
                ? '已关闭桌宠，仍然可以打开聊天小记。'
                : settings.home
                  ? '睡窝已记住，困了会回去。'
                  : '点「选睡窝」，再把猫拖到喜欢的位置。';
    }
    status(false, false);
    addProbe(panel, settings);
    document.querySelector('#extensions_settings')?.append(panel);
    function showCount() {
        panel.querySelector('.pet-credit').textContent =
            '下一孔已攒 ' +
            (settings.inputRemainder || 0).toLocaleString() +
            ' / 10,000 token' +
            (settings.estimated ? '（估算）' : '');
    }
    showCount();
    function waitForRest() {
        panel.querySelector('.pet-hint').textContent = '猫猫正在忙，等它回来就能选窝了。';
    }
    function motion(reduced) {
        const note = panel.querySelector('.pet-motion');
        note.textContent = reduced ? '系统已开启减少动态，回复时猫猫会留在原处。' : '';
        note.hidden = !reduced;
        reply.disabled = reduced;
    }
    return { showCount, status, waitForRest, motion };
}
