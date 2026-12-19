import { later, measured } from '../probe/timing.js';
// 猫已经捕获的主指针才算。只旁听本次接触和猫公布的动作，不接管手势。
export function observeHand(ctx, source, commit) {
    const host = document.getElementById('little-study-pet');
    const button = host?.shadowRoot?.querySelector('button');
    if (!button) return;
    const received = id => !!source.getStamps()[id];
    const home = () => ctx.extensionSettings.littleStudy.pet.home;
    const send = stampEvent => commit({ stampEvent, at: Date.now() });
    let press, pending, origin;
    const landing = new MutationObserver(measured('mutation', checkLanding));
    function checkLanding() {
        if (host.dataset.phase !== 'land') return;
        const rect = button.getBoundingClientRect();
        if (Math.hypot(rect.x - origin.x, rect.y - origin.y) >= 4) send('land');
        cancel();
    }
    function cancel() {
        press = origin = null;
        landing.disconnect();
        clearTimeout(pending);
    }
    button.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0 || !button.hasPointerCapture(e.pointerId)) return;
        cancel();
        const tickets = source.getStamps();
        if (tickets['21'] && tickets['22'] && tickets['23']) return;
        press = { id: e.pointerId, x: e.clientX, y: e.clientY, placing: host.hasAttribute('data-placing'),
            home: home(), extreme: 0, start:button.getBoundingClientRect() };
    });
    function track(e) {
        if (e.pointerId !== press?.id) return;
        const dx = e.clientX - press.x;
        press.moved = Math.hypot(dx, e.clientY - press.y) >= 4;
        if (host.dataset.phase === 'lift') press.lift = true;
        if (host.dataset.phase !== 'rub' && !press.rub) return;
        press.rub = true;
        if ((press.extreme - dx) * Math.sign(press.extreme) >= 8) press.back = true;
        if (Math.abs(dx) > Math.abs(press.extreme)) press.extreme = dx;
    }
    button.addEventListener('pointermove', track);
    button.addEventListener('pointerup', e => {
        if (e.pointerId !== press?.id) return;
        track(e);
        const grip = press;
        press = null;
        if (grip.placing) {
            if (home() !== grip.home && !received('23')) send('land');
        } else if (grip.lift || host.dataset.phase === 'land') {
            if (!grip.moved || received('23')) return;
            // 长毛猫有时松手后才赶到落点。取消、打断或回到原位都不发。
            origin = grip.start;
            landing.observe(host, { attributes: true, attributeFilter: ['data-phase'] });
            pending = later(cancel, 3000);
            checkLanding();
        } else if (grip.rub) {
            if (grip.back && !received('22')) send('rub');
        } else if (!received('21') && ['meow','poke','slap','walk','tapBack','angry','away',
            'guard','nibble','rubback'].includes(host.dataset.phase)) send('tap');
    });
    for (const type of ['pointercancel','lostpointercapture']) {
        button.addEventListener(type, e => { if (e.pointerId === press?.id) cancel(); });
    }
    window.addEventListener('blur', cancel);
    button.addEventListener('click', e => {
        if (!e.detail && !press && !button.hidden && !received('21')) send('tap');
    });
}
