import { probe } from './link.js';
import { startTiming, measured, measure, ownCallback } from './timing.js';
import { attachTrace, detachTrace, armTrace } from './trace.js';
import { switches, browserUA, liveWindow, trial } from './frames.js';
import { meter, showReport } from './display.js';

// 离线小样和不提供 getExtensionManifest 的旧宿主用这一版。测试与发布清单校对。
export const release = '0.3.2';
function snapshot(settings) {
    let current;
    try { current = probe.version?.(); } catch { /* 旧版宿主没有可用的清单接口。 */ }
    return {
        version:typeof current === 'string' && /^\d+\.\d+\.\d+$/.test(current) ? current : release,
        flags:{...probe.flags}, scale:Number(settings.scale),
        idle:settings.idleMode === 'rare' ? '偶尔' : settings.idleMode === 'quiet' ? '安静' : '照常',
        dpr:devicePixelRatio, screen:screen.width+'×'+screen.height, view:innerWidth+'×'+innerHeight,
        reduced:matchMedia('(prefers-reduced-motion: reduce)').matches, ua:browserUA(navigator.userAgent),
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
            <fieldset class="probe-mode">
                <legend>录制方式</legend>
                <label class="checkbox_label"><input type="checkbox" autocomplete="off" class="probe-quiet">不显示角标，只记录</label>
                <label class="checkbox_label"><input type="checkbox" autocomplete="off" class="probe-trace">追查其他扩展</label>
                <small>追查会临时计时本页新注册的回调，报告列出耗时靠前的扩展文件夹名。不读取事件内容。测完自动撤回。</small>
                <div hidden class="probe-early">
                    <label class="checkbox_label"><input type="checkbox" autocomplete="off">下次刷新提前接入一次</label>
                    <small>漏掉早启动的扩展时才用。勾选后刷新本页，90 秒内开始检查。只留一个一次性开关。</small>
                </div>
            </fieldset>
            <small>开册后点两次下方翻页按钮，再在彩色票面上来回慢拖。没点到会自动补测，不影响收藏。</small>
            <button type="button" class="probe-start">开始测 20 秒</button>
            <button type="button" class="probe-last" hidden>查看上次报告</button>
            <small role="status">报告含性能、猫动作、设置和设备信息（含 UA）。追查时还列出扩展文件夹名。不读聊天或输入，不自动发送。</small>
        </div>`;
    panel.querySelector('.inline-drawer-content').append(holder);
    const $ = selector => holder.querySelector(selector);
    const enable = $('.probe-enable'), body = $('.probe-body'), options = $('fieldset'),
        start = $('.probe-start'), last = $('.probe-last'), status = $('[role=status]');
    const modes = $('.probe-mode'), silent = $('.probe-quiet'), trace = $('.probe-trace'),
        early = $('.probe-early'), once = $('.probe-early input');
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
        modes.disabled = options.disabled = !!run;
        last.hidden = !report || !!run;
        start.textContent = run ? '停止检查' : '开始测 20 秒';
    }
    function end(reason, save = true) {
        const trial = run;
        run = null;
        detachTrace();
        if (trial) {
            const elapsed = performance.now()-trial.began;
            trial.timing.stop();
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
        if (run.stage === 1) return run.ready ? '② 已到第 04 版，稍等' :
            run.turns ? '② 再点一次翻到 04' : '② 点下方按钮翻到下一版';
        if (run.dragged) return '③ 已测到拖动，可以继续';
        if (run.swept) return '③ 已启动补测，也可以手拖';
        return probe.flags.plain ? '③ 特效已关，仍请慢拖票面' : '③ 在彩色票面上慢慢拖动';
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
                    turn(ready, automatic) {
                        if (!run) return;
                        run.log.mark('turn',performance.now(),automatic);
                        run.turns++;
                        run.ready = ready;
                        nextUpdate = 0;
                    },
                    drag(automatic) {
                        if (!run) return;
                        run.log.mark('drag', performance.now(), automatic);
                        if (!automatic && !run.dragged) {
                            run.dragged = true;
                            nextUpdate = 0;
                        }
                    },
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
        } else if (run.stage === 1 && !run.ready && elapsed >= (run.turns ? 11500 : 9000)) {
            // 给手动操作留时间，错过时也走两次正式的翻页路径，每次最多前进一版。
            run.album.advance();
        } else if (run.stage === 2 && elapsed >= 16500 && !run.dragged && !run.swept && run.ready) {
            run.swept = true;
            run.album.sweep();
            nextUpdate = 0;
        } else if (elapsed >= 3000 && run.stage === 0 && !run.again) {
            run.again = true;
            run.walk = measure('cat', probe.walk);
        }
    }
    function tick() {
        if (!enable.checked || document.hidden || (!hud && !run)) return;
        const now = performance.now();
        // 在当前采样逻辑之前切分，一帧只结算一次。检查自己的工作算到下一帧，单独列出。
        const work = run?.timing.take();
        collect(now,work);
    }
    const collect = measured('probe', (now,work) => {
        if (prior !== null && now > prior) {
            const dt = now-prior;
            if (hud) window10.add(now,dt);
            if (run) {
                const action = pet.hidden ? 'hidden' : probe.flags.pause ? 'paused' : pet.dataset.phase;
                run.log.sample(run.stage, now, dt, action, changed, work);
            }
        }
        changed = 0;
        prior = now;
        if (run) advance(now);
        if (hud && now >= nextUpdate) {
            const prompt = run ? guide()+' · '+Math.ceil(20-(now-run.began)/1000)+'s' : '';
            hud.show(window10.read(now),prompt);
            nextUpdate = now+1000;
        }
        if (hud || run) frame = requestAnimationFrame(tick);
    });
    ownCallback(tick);
    function visibility() {
        cancelAnimationFrame(frame);
        resetLive();
        if (document.hidden) {
            detachTrace();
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
        if (once.checked) armTrace(false);
        silent.checked = trace.checked = once.checked = false;
        early.hidden = true;
        for (const box of boxes) box.checked = false;
        flags();
        window10 = report = null;
        interrupted = false;
        status.textContent = disclaimer;
        document.getElementById('little-study-probe-result')?.remove();
        formState();
    }
    function updateMeter() {
        cancelAnimationFrame(frame);
        hud?.remove();
        hud = probe.layer = null;
        resetLive();
        // 静默模式连角标节点都不创建。也不做 10 秒窗口汇总或读猫的位置。
        if (silent.checked) return;
        // 只在启用时取一次当前坐标。歇着时可能很久不会换图。
        const box = pet.shadowRoot.querySelector('button')?.getBoundingClientRect();
        hud = meter();
        if (box?.width) hud.avoid({x:box.left+box.width/2,y:box.bottom},box.width);
        probe.layer = hud.layer;
        tick();
    }
    silent.onchange = updateMeter;
    trace.onchange = () => {
        early.hidden = !trace.checked || !probe.root;
        if (trace.checked) attachTrace(probe.root);
        else {
            detachTrace();
            if (once.checked) armTrace(false);
            once.checked = false;
        }
    };
    once.onchange = () => {
        if (!armTrace(once.checked)) {
            once.checked = false;
            status.textContent = '当前环境不允许保留开关，仍可直接开始。';
        }
    };
    enable.onchange = () => {
        body.hidden = !enable.checked;
        if (!enable.checked) return disable();
        updateMeter();
        probe.draw = (id, point, size) => {
            hud?.avoid(point, size);
            if (id !== lastDrawing) {
                changed = id.startsWith('#ink-') ? 2 : 1;
                lastDrawing = id;
            }
        };
        document.addEventListener('visibilitychange',visibility);
        if (!probe.early) holder.scrollIntoView({block:'nearest'});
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
        info.silent = silent.checked;
        if (trace.checked) info.trace = attachTrace(probe.root);
        const began = performance.now();
        // 不把点击开始之前的等待算进第一段。
        prior = began;
        changed = 0;
        const timing = startTiming(undefined, !!info.trace);
        run = {info, began, log:trial(), timing, stage:0, turns:0, walk:measure('cat', probe.walk)};
        nextUpdate = 0;
        formState();
        if (!hud) frame = requestAnimationFrame(tick);
    };
    if (probe.early) {
        trace.checked = enable.checked = true;
        trace.onchange();
        enable.onchange();
        probe.early = false;
    }
}
