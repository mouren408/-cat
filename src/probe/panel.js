import { probe } from './link.js';
import { switches, browserUA, liveWindow, trial } from './frames.js';
import { meter, showReport } from './display.js';

// 离线小样和不提供 getExtensionManifest 的旧宿主用这一版。测试与发布清单校对。
export const release = '0.3.1';
function snapshot(settings) {
    let current;
    try { current = probe.version?.(); } catch { /* 旧版宿主没有可用的清单接口。 */ }
    return {
        version:typeof current === 'string' && /^\d+\.\d+\.\d+$/.test(current) ? current : release,
        flags:{...probe.flags}, scale:Number(settings.scale),
        idle:settings.idleMode === 'rare' ? '偶尔' : settings.idleMode === 'quiet' ? '安静' : '照常',
        dpr:devicePixelRatio, screen:screen.width+'×'+screen.height, view:innerWidth+'×'+innerHeight,
        ua:browserUA(navigator.userAgent),
    };
}

export function addProbe(panel, settings) {
    const holder = document.createElement('div');
    holder.className = 'pet-group pet-check';
    holder.innerHTML = `<label class="checkbox_label"><input type="checkbox" class="probe-enable" autocomplete="off">卡顿小检查</label>
        <div class="probe-body" hidden>
            <small>先保持下面四项都关，再任选一项重测。角落显示整页帧率，关掉小检查就恢复原状。</small>
            <fieldset>
                <legend>临时对照</legend>
                ${Object.entries(switches).map(([key,title])=>
                    '<label class="checkbox_label"><input type="checkbox" autocomplete="off" data-option="'+key+'">'+title+'</label>').join('')}
            </fieldset>
            <small>看猫走动。测试邮票册会自动打开，点两次下一版，再按提示慢拖票面。不影响收藏。</small>
            <button type="button" class="probe-start">开始测 20 秒</button>
            <button type="button" class="probe-last" hidden>查看上次报告</button>
            <small role="status">报告只有性能、猫动作、设置和设备信息（含 UA）。不读取聊天或输入，不自动发送。</small>
        </div>`;
    panel.querySelector('.inline-drawer-content').append(holder);
    const $ = selector => holder.querySelector(selector);
    const enable = $('.probe-enable'), body = $('.probe-body'), options = $('fieldset'),
        start = $('.probe-start'), last = $('.probe-last'), status = $('[role=status]');
    const disclaimer = status.textContent;
    const pet = document.getElementById('little-study-pet');
    const boxes = [...options.querySelectorAll('input')];
    let hud, window10, frame, prior, nextUpdate, lastDrawing, changed = 0, run, report;

    function resetLive() {
        window10 = liveWindow();
        prior = lastDrawing = null;
        changed = nextUpdate = 0;
    }
    function flags() {
        for (const box of boxes) probe.flags[box.dataset.option] = enable.checked && box.checked;
        probe.catChanged?.();
        probe.albumChanged?.();
        resetLive();
    }
    function formState() {
        options.disabled = !!run;
        last.hidden = !report || !!run;
        start.textContent = run ? '停止检查' : '开始测 20 秒';
    }
    function end(reason, save = true) {
        const trial = run;
        run = null;
        if (trial) {
            const elapsed = performance.now()-trial.began;
            trial.album?.close();
            if (save) report = trial.log.report(trial.info,elapsed,reason);
        }
        formState();
        nextUpdate = 0;
        if (save && report && !document.hidden) showReport(report);
    }
    function guide() {
        if (!run) return '';
        if (run.stage === 0) return probe.flags.pause ? '① 猫已暂停，观察页面' :
            run.walk ? '① 看猫走一会儿' : '① 猫正忙，先看当前动作';
        if (run.stage === 1) return run.ready ? '② 已到第 04 版，稍等' : '② 点下一版，翻到 04';
        return probe.flags.plain ? '③ 特效已关，仍请慢拖票面' : '③ 在镭射票上慢慢拖动';
    }
    function advance(now) {
        const elapsed = now-run.began;
        if (elapsed >= 20000) return end('前台');
        if (elapsed >= 6000 && run.stage === 0) {
            run.stage = 1;
            // 必须在 showModal、建版和首次 draw 前划段，保留横跨开册的长帧。
            run.log.mark('open',now);
            try {
                run.album = probe.openAlbum?.({
                    turn(ready) {
                        if (!run) return;
                        run.log.mark('turn',performance.now());
                        run.ready = ready;
                        nextUpdate = 0;
                    },
                    drag() { run?.log.mark('drag',performance.now()); },
                    closed() { if (run) end('前台·提前合册'); },
                });
            } catch {
                return end('前台·开册中断');
            }
            if (!run.album) return end('前台·未能开册');
            nextUpdate = 0;
        } else if (elapsed >= 13000 && run.stage === 1) {
            run.stage = 2;
            run.album.foil();
            nextUpdate = 0;
        } else if (elapsed >= 3000 && run.stage === 0 && !run.again) {
            run.again = true;
            run.walk = probe.walk();
        }
    }
    function tick() {
        if (!hud || document.hidden) return;
        const now = performance.now();
        if (prior !== null && now > prior) {
            const dt = now-prior;
            window10.add(now,dt);
            if (run) {
                const action = pet.hidden ? 'hidden' : probe.flags.pause ? 'paused' : pet.dataset.phase;
                run.log.sample(run.stage, now, dt, action, changed);
            }
        }
        changed = 0;
        prior = now;
        if (run) advance(now);
        if (now >= nextUpdate) {
            const prompt = run ? guide()+' · '+Math.ceil(20-(now-run.began)/1000)+'s' : '';
            hud.show(window10.read(now),prompt);
            nextUpdate = now+250;
        }
        frame = requestAnimationFrame(tick);
    }
    function visibility() {
        cancelAnimationFrame(frame);
        resetLive();
        if (document.hidden) {
            if (run) {
                interrupted = true;
                end('前台→后台·中断');
            }
        } else {
            if (report && !document.getElementById('little-study-probe-result') && interrupted)
                showReport(report);
            interrupted = false;
            frame = requestAnimationFrame(tick);
        }
    }
    let interrupted = false;
    function disable() {
        cancelAnimationFrame(frame);
        document.removeEventListener('visibilitychange',visibility);
        end('',false);
        hud?.remove();
        hud = probe.draw = probe.layer = null;
        for (const box of boxes) box.checked = false;
        flags();
        window10 = report = null;
        interrupted = false;
        status.textContent = disclaimer;
        document.getElementById('little-study-probe-result')?.remove();
        formState();
    }
    enable.onchange = () => {
        body.hidden = !enable.checked;
        if (!enable.checked) return disable();
        resetLive();
        // 只在启用时取一次当前坐标。歇着时可能很久不会换图。
        const box = pet.shadowRoot.querySelector('button')?.getBoundingClientRect();
        hud = meter();
        if (box?.width) hud.avoid({x:box.left+box.width/2,y:box.bottom},box.width);
        probe.layer = hud.layer;
        probe.draw = (id, point, size) => {
            hud.avoid(point, size);
            if (id !== lastDrawing) {
                changed = id.startsWith('#ink-') ? 2 : 1;
                lastDrawing = id;
            }
        };
        document.addEventListener('visibilitychange',visibility);
        tick();
        holder.scrollIntoView({block:'nearest'});
    };
    for (const box of boxes) box.onchange = flags;
    last.onclick = () => showReport(report);
    start.onclick = () => {
        if (run) return end('前台·手动停止');
        if (settings.skin !== 'ragdoll' || pet.hidden) {
            status.textContent = '请先显示布偶猫，再开始检查。';
            return;
        }
        status.textContent = disclaimer;
        // 和“选睡窝”相同，手机上先收起挡住画面的当前抽屉。
        panel.closest('#rm_extensions_block.openDrawer')?.parentElement
            .querySelector('.drawer-toggle .drawer-icon')?.click();
        const info = snapshot(settings);
        const began = performance.now();
        // 不把点击开始之前的等待算进第一段。
        prior = began;
        changed = 0;
        run = {info, began, log:trial(), stage:0, walk:probe.walk()};
        nextUpdate = 0;
        formState();
    };
}
