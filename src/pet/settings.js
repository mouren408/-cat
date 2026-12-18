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
                <label class="pet-line">闲时小动作
                    <select class="pet-idle" aria-label="闲时小动作">
                        <option value="normal">照常</option>
                        <option value="rare">偶尔</option>
                        <option value="quiet">安静</option>
                    </select>
                </label>
                <label class="pet-size">猫猫大小 <output></output>
                    <input type="range" aria-label="猫猫大小" min="65" max="150" step="5">
                </label>
                <div class="pet-buttons">
                    <button type="button" class="pet-place" aria-pressed="false">让猫猫待在这里</button>
                    <button type="button" class="pet-reset" disabled>重置位置</button>
                </div>
                <small class="pet-hint" role="status"></small>
            </div>
            <div class="pet-group">
                <div class="pet-buttons">
                    <button type="button" class="pet-stats">打开统计页</button>
                    <button type="button" class="pet-clear">清空统计</button>
                </div>
                <small>轻点逗它，左右摸摸，按住再拖动。长按不动看聊天小记。</small>
                <small class="pet-credit"></small>
            </div>
        </div>
    </div>`;
    const show = panel.querySelector('.pet-show'),
        slider = panel.querySelector('[type=range]');
    const output = panel.querySelector('output');
    const type = panel.querySelector('select[aria-label="猫猫类型"]');
    const idle = panel.querySelector('.pet-idle');
    idle.value = settings.idleMode || 'normal';
    idle.onchange = () => {
        settings.idleMode = idle.value;
        update(true);
        ctx.saveSettingsDebounced();
    };
    for (const [key, skin] of Object.entries(skins)) type.add(new Option(skin.name, key));
    type.value = settings.skin;
    type.onchange = () => {
        settings.skin = type.value;
        settings.skinChosen = true;
        update();
        ctx.saveSettingsDebounced();
    };
    show.checked = settings.visible;
    slider.value = settings.scale;
    output.value = slider.value + '%';
    show.onchange = slider.oninput = () => {
        settings.visible = show.checked;
        settings.scale = slider.valueAsNumber;
        output.value = slider.value + '%';
        update();
        ctx.saveSettingsDebounced();
    };
    const location = panel.querySelector('.pet-place'),
        hide = panel.querySelector('.pet-hide'),
        restore = panel.querySelector('.pet-reset');
    panel.querySelector('.pet-stats').onclick = stats.open;
    panel.querySelector('.pet-clear').onclick = stats.askClear;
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
        location.textContent = placing ? '取消选窝' : '让猫猫待在这里';
        location.setAttribute('aria-pressed', String(placing));
        restore.disabled = !settings.home;
        panel.querySelector('.pet-hint').textContent = placing
            ? '拖动猫猫，松手记住新窝。点一下取消。'
            : temp
              ? '这次先藏起来，刷新后恢复。'
              : !settings.visible
                ? '已关闭桌宠，仍然可以查看统计。'
                : settings.home
                  ? '困了会回窝睡觉，平时拎走不改窝。'
                  : '选窝后拖动猫猫，松手就能记住位置。';
    }
    status(false, false);
    document.querySelector('#extensions_settings')?.append(panel);
    function showCount() {
        panel.querySelector('.pet-credit').textContent =
            '打孔余数 ' +
            (settings.inputRemainder || 0).toLocaleString() +
            ' / 10,000 token' +
            (settings.estimated ? '（估算）' : '');
    }
    showCount();
    function waitForRest() {
        panel.querySelector('.pet-hint').textContent = '猫猫正在忙，等它回来就能选窝了。';
    }
    return { showCount, status, waitForRest };
}
