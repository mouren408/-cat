import { paperCache } from './paper.js';
import { sheets, stamps } from './catalog.js';
import { postmark, mascot } from './art.js';
import { plates, pane, print, picture } from './press.js';
import { film, reflect } from './foil.js';
import { albumStyle } from './style.js';
import { probe } from '../probe/link.js';
import { later, onFrame, measured } from '../probe/timing.js';

const icons = {
    back:'M15 5L8 12L15 19', next:'M9 5L16 12L9 19', down:'M5 9L12 16L19 9',
    close:'M6 6L18 18M18 6L6 18',
    cover:'M4 5Q4 3 7 3H19V18H7Q4 18 4 21ZM4 21H19V18M8 4V18M11 7H16',
    hills:'M2 19L9 8L12 12L16 5L23 19ZM10 15L12 12M13 10L16 12L19 10M16 5V1H21L20 3H16',
    garden:'M12 9C6 -3 0 8 7 10C-3 16 8 21 11 14C14 23 24 16 17 12C26 7 17 2 12 9ZM12 12Q10 19 16 22',
    hearth:'M16 8Q24 7 20 13L17 15M3 8H17Q17 20 10 20Q3 20 3 8ZM3 21H19M7 1Q5 3 8 5M12 1Q10 3 13 5',
    desk:'M6 4H18Q21 4 21 7V18Q21 21 18 21H6Q3 21 3 18V7Q3 4 6 4ZM8 9V10M12 12V13M16 15V16',
    hand:'M12 7Q7 4 2 6V20Q7 18 12 21Q17 18 22 20V6Q17 4 12 7V21M16 3V12L18 10L20 12V3Z',
    boat:'M2 13L12 2L22 13L18 19H6ZM2 13L12 16L22 13M12 2V16M2 22Q5 20 8 22T14 22T20 22',
    tree:'M10 21H14L13 15C23 18 24 9 19 8C20 0 6 0 6 7C0 8 1 18 11 15ZM11 15L8 10M13 15L17 10M12 13V7',
    sky:'M3 6H21V19H3ZM3 7L12 14L21 7M3 19L9 12M21 19L15 12',
};
const icon = key => `<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="${icons[key]}"/></svg>`;
const no = i => String(i+1).padStart(2,'0');
const total = Object.keys(stamps).length;
const heading = `<h1>邮票册</h1><div class="progress"><div>已收集 <b></b> / ${total}</div><div class="track"><i></i></div></div>`;
const layout = `
<dialog class="album" aria-label="邮票册">
 <div class="book">
  <aside>
    <div class="drawing">${mascot}</div>
    ${heading}
    <nav aria-label="邮票目录"></nav>
  </aside>
  <div class="rings" aria-hidden="true">${'<i></i>'.repeat(6)}</div>
  <main>
   <header>
    <div class="mobile">${heading}</div>
    <div class="caption"></div>
    <button class="key theme" aria-label="切换封皮">${icon('cover')}</button>
    <button class="key close" aria-label="合上邮票册" autofocus>${icon('close')}</button>
   </header>
   <div class="leaf">
    <div class="sheet"></div>
    <div class="grid"></div>
   </div>
   <footer>
    <button class="key prev" aria-label="上一版">${icon('back')}</button>
    <button class="page" aria-label="打开目录"></button>
    <button class="key next" aria-label="下一版">${icon('next')}</button>
    <output class="step"></output>
   </footer>
  </main>
 </div>
</dialog>
<dialog class="detail" aria-label="邮票详情">
 <button class="key close" aria-label="返回邮票册" autofocus>${icon('close')}</button>
 <article></article><p role="status"></p>
</dialog>`;

// 独立挂载，只依赖邮票快照、订阅和已读写入。关闭时不保留画稿节点。
export function createAlbum({ source, saveCounts, dark, flush }) {
    const host = document.createElement('div');
    host.id = 'little-study-album';
    const root = host.attachShadow({mode:'open'});
    document.body.append(host);
    root.innerHTML = '<style>'+albumStyle+'</style>'+layout;
    const $ = selector => root.querySelector(selector);
    const book = $('.album'), detail = $('.detail'), leaf = $('.leaf');
    const entries = [], presented = new Set();
    const paper = paperCache();
    let reflection, trial;
    let page = 0, theme, data, active, start, scheduled;

    // 共用一只手动双骰盘。用同一个按钮保留本局落定的骰面，合册即清。
    let rolled = false;
    const tray = document.createElement('button');
    tray.className = 'dice';
    tray.innerHTML = '<strong aria-hidden="true"></strong> <span></span>';
    function resetDice() {
        rolled = false;
        tray.querySelector('strong').textContent = '⚂ ⚄';
        tray.querySelector('span').textContent = '掷一对骰子';
        tray.removeAttribute('aria-label');
    }
    resetDice();
    function throwDice(button) {
        const roll = () => 1 + Math.floor(Math.random()*6);
        const a = roll(), b = roll();
        const faces = '⚀⚁⚂⚃⚄⚅';
        button.querySelector('strong').textContent = faces[a-1]+' '+faces[b-1];
        button.querySelector('span').textContent = '再掷一次';
        $('.detail p').textContent = a+' 点 · '+b+' 点';
        const again = rolled;
        rolled = true;
        button.setAttribute('aria-label', a+' 点和 '+b+' 点，再掷一次');
        if ((again && !data['07']) || ((a===6 || b===6) && !data['06'])) {
            Promise.resolve(saveCounts({ die:Math.max(a,b), stampEvent:again?'again':undefined, at:Date.now() }))
                .catch(()=>{ $('.detail p').textContent = '这次没有保存成功，请稍后再试。'; });
        }
    }
    function light(surface) {
        reflection?.release();
        reflection=probe.flags.plain ? null : reflect(surface);
    }
    function bind(button, before) {
        entries.push(button);
        button.onclick = () => { before?.(); open(); };
        notify();
    }
    function notify() {
        if (trial) {
            trial.changed = true;
            return;
        }
        data = source.getStamps();
        const unread = Object.values(data).some(item => !item.seen);
        for (const button of entries) {
            button.classList.toggle('unread', unread);
            button.setAttribute('aria-label',unread ? '邮票册，有新邮票' : '邮票册');
        }
    }
    function applyTheme() {
        const black = theme ?? dark();
        for (const dialog of [book, detail]) dialog.classList.toggle('black', black);
        $('.theme').title = black ? '换浅色封皮' : '换黑色封皮';
        $('.theme').setAttribute('aria-pressed',black);
    }
    function loadPlates() {
        book.querySelector('svg[width="0"]')?.remove();
        book.insertAdjacentHTML('afterbegin',plates(probe.flags.plain));
    }
    function layer() {
        probe.layer?.(detail.open ? detail : book.open ? book : null);
    }
    // 只在对照开关变化时重建纸面。停用小检查时，同样恢复底图、纸纹和触摸反光。
    function syncEffects() {
        const off = probe.flags.plain;
        if (book.classList.contains('no-fx') === off) return;
        for (const dialog of [book,detail]) dialog.classList.toggle('no-fx',off);
        if (!book.open) return;
        paper.clear();
        loadPlates();
        draw();
        if (detail.open) light($('.big,.whole'));
    }
    const open = measured('album', () => {
        if (book.open) return;
        // 酒馆已关闭模糊时，邮票册不单独给全屏再加 5px。独立小样的桌面是实色渐变，
        // 再模糊它背后的页面也看不到。详情仍按酒馆偏好处理。
        const css = getComputedStyle(document.body);
        const plain = document.body.classList.contains('no-blur') ||
            css.getPropertyValue('--blurStrength').trim() === '0';
        const desk = css.getPropertyValue('--album-desk').trim();
        book.classList.toggle('plain', plain || !!desk);
        detail.classList.toggle('plain', plain);
        if (!trial) notify();
        applyTheme();
        if (!trial) void flush?.();
        syncEffects();
        loadPlates();
        draw();
        book.showModal();
        layer();
        if (!trial && !data['48']) Promise.resolve(saveCounts({stampEvent:'album',at:Date.now()})).catch(()=>{});
        turn(1);
    });
    const count = sheet => sheet.ids.filter(id=>data[id]).length;
    function directory() {
        return sheets.map((s,i) => {
            const fresh = s.ids.some(id=>data[id] && !data[id].seen);
            const n = count(s);
            return `<button data-index="${i}" aria-current="${page===i}" class="${fresh?'unread':''}">
                ${icon(s.art)}<span>${s.title}</span>${n===s.ids.length?'<em>齐</em>':''}
                <small>${n} / ${s.ids.length}</small></button>`;
        }).join('');
    }
    function draw(turning = false) {
        const sheet = sheets[page], n = count(sheet);
        const current = root.activeElement?.dataset;
        if (turning) {
            // 目录和总进度只在收票时更新。翻页只换选中项，先滚目录再写新画，
            // 避免 scrollIntoView 强迫浏览器在点击回调里排版整张 SVG。
            const target = $('nav [data-index="'+page+'"]');
            if (!matchMedia('(max-width:840px)').matches) target.scrollIntoView({block:'nearest'});
            $('nav [aria-current=true]').setAttribute('aria-current','false');
            target.setAttribute('aria-current','true');
        } else {
            const scroll = $('nav').scrollTop;
            for (const progress of root.querySelectorAll('.progress')) {
                const size = Object.keys(data).length;
                progress.querySelector('b').textContent = size;
                progress.querySelector('i').style.width = size / total * 100 + '%';
            }
            $('nav').innerHTML = directory();
            $('nav').scrollTop = scroll;
        }
        const title = `<span class="serial">${no(page)}</span><h2>${sheet.title}</h2><small>${n} / ${sheet.ids.length}</small>`;
        const complete = n === sheet.ids.length;
        const badge = complete ? `<button class="badge" aria-label="已集齐，放大整版">${postmark}已集齐 ${icon('next')}</button>` : '';
        $('.caption').innerHTML = title + badge;
        $('.sheet').innerHTML = `<button class="choose" aria-label="选择邮票版">${title}${icon('down')}</button>` + badge;
        let arrivals = 0;
        const delays = [];
        const buttons = sheet.ids.map((id,i) => {
            const item = data[id], [name,hint,hidden] = stamps[id];
            const fresh = item && !item.seen, land = fresh && !presented.has(id);
            if (land) { presented.add(id); delays[i] = ++arrivals * 85; }
            const label = item ? name+'，'+item.date+' 收到' : hidden ? '？' : hint;
            return `<button data-stamp="${id}" aria-label="${label}${fresh?'，新收到':''}"
                class="slot ${item?'filled':'empty'} ${land?'arrival':''}" style="--delay:${delays[i] || 0}ms">
                ${!item ? '<span class="hint '+(hidden?'secret':'')+'">'+(hidden?'？':hint)+'</span>' : ''}
                ${fresh ? '<span class="new">NEW</span>' : ''}
                ${land ? '<span class="strike">'+postmark+'</span><i class="burst"></i>' : ''}
            </button>`;
        }).join('');
        $('.grid').innerHTML = `<div class="pane ${sheet.finish}">${pane(sheet,page,data,delays)}${probe.flags.plain?'':film(sheet,data)}
            <div class="fields">${buttons}</div></div>`;
        const el = $('.pane');
        if (!detail.open) light(el);
        // 新票须等落印结束。收票/已读也会重建纸面，不能接上旧版的异步结果。
        if (el.querySelector('.rainbow') && (arrivals || (!turning && book.open))) {
            const refresh = () => {
                if (el.isConnected && !matchMedia('(prefers-reduced-motion: reduce)').matches)
                    paper.place(el,page,data);
            };
            if (arrivals) later(refresh, 1100 + 85*arrivals);
            else refresh();
        }
        $('.page').innerHTML = `<b>${no(page)}</b><span>/</span>${String(sheets.length).padStart(2,'0')}`;
        $('.prev').disabled = !!trial || !page;
        $('.next').disabled = page === (trial?.holo ?? sheets.length-1);
        if (trial) {
            $('.step').textContent = page === trial.holo ? '已到 04 · 等提示开始拖动' : '';
            $('.next').textContent = page === trial.holo-2 ? '点这里翻到 03  →' : '再点一次翻到 04  →';
        }
        $('.grid').classList.toggle('celebrate',complete && arrivals>0);
        if (current?.stamp) $('[data-stamp="'+current.stamp+'"]')?.focus({preventScroll:true});
        if (!turning && current?.index) $('nav [data-index="'+current.index+'"]')?.focus({preventScroll:true});
    }
    function turn(step) {
        if (!probe.flags.plain && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            // 版张更换时连同旧动画一起移除，常驻页不保留上一版的变换和点击区域。
            const el = $('.pane');
            // 原来的 brightness 会把阴影、蒙版和反光一起送进离屏滤镜。
            // 叠一张同亮度的黑片，只需要合成透明度，不再改变整页的滤镜。
            const dim = document.createElement('i');
            dim.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:black;opacity:0';
            el.append(dim);
            const timing = {duration:335,easing:'ease-out'};
            const shade = dim.animate([{opacity:.16},{opacity:0}],timing);
            shade.onfinish = shade.oncancel = measured('album', () => dim.remove());
            el.classList.add('turning');
            const animation = el.animate([
                {transform:`perspective(950px) rotateY(${step*26}deg) translateX(${step*5}%)`,opacity:.24},
                {transform:`perspective(950px) rotateY(${-step*2}deg)`,opacity:1,offset:.76},
                {transform:'none'}
            ],timing);
            animation.onfinish = animation.oncancel = measured('album', () => el.classList.remove('turning'));
            if (!el.querySelector('.arrival')) paper.place(el,page,data,step,animation);
        }
    }
    const go = measured('album', (index, automatic = false) => {
        if (!sheets[index] || page===index) return;
        if (trial) {
            if (index !== page+1 || index > trial.holo) return;
            trial.hooks.turn(index === trial.holo, automatic);
        }
        const step = Math.sign(index-page);
        page = index;
        draw(true);
        turn(step);
    });
    function show(key) {
        const sheet = sheets[page], item = data[key];
        let html, label;
        active = key;
        if (key==='directory') {
            label = '邮票目录';
            html = '<h2>邮票目录</h2><nav>'+directory()+'</nav>';
        } else if (key==='full') {
            if (count(sheet)!==sheet.ids.length) return;
            label = sheet.title+'整版画';
            html = `<div class="whole ${sheet.finish}">${picture(sheet)}${film(sheet)}</div><h2>${sheet.title}</h2><div>第 ${no(page)} 版 · 已集齐</div>`;
        } else {
            const [name,hint,hidden] = stamps[key];
            // 老朝露、周末来信可能只在一天或一周内达成，不能倒推收件经历。
            const memory = { '09':'露珠闪了一下，窗边多了一封信。', '10':'翻过一页日历，信还在这里。' };
            const reason = item && memory[key] ? memory[key]+'<br>现在的收信条件 · '+hint : hint;
            label = item || !hidden ? name : '？';
            html = `<div class="big ${sheet.finish} ${item?'':'empty'}">${print(sheet,sheet.ids.indexOf(key),item)}${item?film(sheet):'<span>？</span>'}</div>
                <h2>${label}</h2><div>${!item && hidden ? '还是秘密' : reason}</div>`+
                (item ? `<time>${item.date.replaceAll('-','.')} 收到</time>` : '');
        }
        $('article').innerHTML = html;
        if (key==='06' || key==='07') $('article').append(tray);
        $('.detail p').textContent = '';
        detail.setAttribute('aria-label',label);
        if (!detail.open) detail.showModal();
        layer();
        light($('.big,.whole'));
        if (item && !item.seen) {
            Promise.resolve(saveCounts({seen:key})).catch(()=>{
                if (active===key) $('.detail p').textContent = '已读状态未能保存，请稍后再试。';
            });
        }
    }
    source.subscribe(({type})=>{
        if (!['stampUnlocked','stampChanged','stats:cleared'].includes(type)) return;
        notify();
        if (type==='stats:cleared') { presented.clear(); resetDice(); }
        if (trial) return;
        if (type==='stats:cleared' && detail.open) detail.close();
        if (!book.open || scheduled) return;
        // 一笔计数可能同时收到好几枚，不让后一次重绘截断前一次。
        scheduled = true;
        queueMicrotask(measured('album',()=>{
            scheduled = false;
            if (!book.open || trial) return;
            draw();
            if (detail.open && active==='directory') $('.detail nav').innerHTML = directory();
            if (detail.open && stamps[active] && data[active] && $('.big.empty')) show(active);
        }));
    });
    for (const dialog of [book,detail]) {
        dialog.onclick = e => {
            const b = e.target.closest('button');
            if (e.target===dialog || b?.matches('.close')) dialog.close();
            if (!b || (trial && !b.matches('.next'))) return;
            if (b.matches('.dice')) throwDice(b);
            if (b.dataset.index) {
                if (detail.open) detail.close();
                go(+b.dataset.index);
            }
            if (b.dataset.stamp) show(b.dataset.stamp);
            if (b.matches('.choose,.page')) show('directory');
            if (b.matches('.badge')) show('full');
            if (b.matches('.prev')) go(page-1);
            if (b.matches('.next')) go(page+1);
            if (b.matches('.theme')) { theme = !book.classList.contains('black'); applyTheme(); }
        };
        dialog.onkeydown = e => {
            e.stopPropagation();
            if (dialog!==book) return;
            if (e.key==='ArrowRight') go(page+1);
            if (e.key==='ArrowLeft') go(page-1);
        };
    }
    // 临时样票走正式开册、翻页与追光路径。不写入解锁或已读状态，也不让
    // 拖动结束时 iOS 补发的 click 误开详情或触发双骰。
    const trackDrag = measured('album', e => {
        if (!trial || page !== trial.holo || !e.target.closest('.pane')) return;
        if (e.type === 'touchmove') {
            // 部分 WebView 只给 touchmove。两种都发时，同一次手势只跟随指针流。
            if (trial.pointer || e.touches.length !== 1) return;
            reflection?.follow(e.touches[0]);
        } else {
            if (e.isPrimary === false || (e.pointerType === 'mouse' && !e.buttons)) return;
            if (e.pointerType === 'touch') trial.pointer = true;
        }
        if (!trial.dragged) {
            trial.dragged = true;
            cancelAnimationFrame(trial.sweep);
            $('.step').textContent = '已测到拖动 · 可以继续慢拖';
        }
        trial.hooks.drag(false);
    });
    const moves = ['pointermove','touchmove'];
    function probeOpen(hooks) {
        if (book.open || detail.open || trial) return null;
        const holo = sheets.findIndex(sheet => sheet.finish === 'holo');
        const sample = trial = {hooks, holo, page, data};
        page = holo - 2;
        data = Object.fromEntries(Object.keys(stamps).map(id => [id, {date:'2026-10-01',seen:true}]));
        book.classList.add('probe-book');
        for (const h of book.querySelectorAll('h1')) h.textContent = '测试样票';
        for (const event of moves) leaf.addEventListener(event,trackDrag,{passive:true});
        try {
            open();
        } catch (error) {
            if (book.open) book.close();
            closed(false);
            throw error;
        }
        const current = () => trial === sample && book.open;
        function advance() {
            if (current() && page < holo) go(page+1,true);
        }
        function foil() {
            if (!current()) return;
            // 前台卡住错过了两次补翻的时刻，也逐版执行。让中间页有一次绘制机会。
            advance();
            if (page < holo) {
                sample.pending = onFrame(foil);
                return;
            }
            if (!sample.dragged) $('.step').textContent = '请在上方票面来回慢拖 ↔';
        }
        return {
            advance,
            foil,
            sweep() {
                if (!current() || page !== holo || sample.dragged || sample.sweep) return;
                const began = performance.now();
                $('.step').textContent = '自动补测中 · 也可以直接拖动';
                function step() {
                    if (!current() || sample.dragged) return;
                    const t = Math.min(1, (performance.now() - began) / 2000);
                    // 关闭特效时沿用同一段采样时钟，不创建反光膜或改写票面。
                    hooks.drag(true);
                    reflection?.sweep(t);
                    if (t < 1) sample.sweep = onFrame(step);
                    else $('.step').textContent = '已完成自动补测';
                }
                sample.sweep = onFrame(step);
            },
            close() {
                if (trial !== sample) return;
                book.close();
                closed(false);
            },
        };
    }
    probe.openAlbum = probeOpen;
    probe.albumChanged = syncEffects;
    function closed(manual) {
        // close 事件异步到达。定时合册已经同步清理时，不碰下一次打开的读数。
        if (book.open || (!trial && !$('.pane'))) return;
        resetDice();
        book.querySelector('svg[width="0"]')?.remove();
        light(null);
        paper.clear();
        $('.grid').replaceChildren();
        layer();
        if (trial) {
            const sample = trial;
            trial = start = null;
            cancelAnimationFrame(sample.sweep);
            cancelAnimationFrame(sample.pending);
            book.classList.remove('probe-book');
            $('.next').innerHTML = icon('next');
            $('.step').textContent = '';
            page = sample.page;
            data = sample.data;
            for (const event of moves) leaf.removeEventListener(event,trackDrag);
            for (const h of book.querySelectorAll('h1')) h.textContent = '邮票册';
            if (sample.changed) notify();
            if (manual) sample.hooks.closed();
        }
    }
    book.onclose = () => closed(true);
    detail.onclose = () => {
        if (detail.open) return;
        layer();
        if (book.open && stamps[active]) $('[data-stamp="'+active+'"]')?.focus({preventScroll:true});
        $('article').replaceChildren();
        active = null;
        light(book.open ? $('.pane') : null);
    };
    leaf.ontouchstart = e => {
        if (trial) trial.pointer = false;
        if (e.touches.length!==1) { start=null; return; }
        const touch=e.touches[0];
        const drag=(trial && page===trial.holo) || e.target.closest('.pane')?.querySelector('.rainbow') &&
            !matchMedia('(prefers-reduced-motion: reduce)').matches;
        start={clientX:touch.clientX, clientY:touch.clientY, time:e.timeStamp, drag};
    };
    leaf.ontouchend = e => {
        if (!start) return;
        const dx = e.changedTouches[0].clientX-start.clientX;
        const dy = e.changedTouches[0].clientY-start.clientY;
        // 在全息票上，快划翻版，慢拖看流光。版外的左右滑动仍然翻版。
        if ((!start.drag || e.timeStamp-start.time<350) && Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.5) go(page-Math.sign(dx));
        start = null;
    };
    return { open, bind, probeOpen };
}
