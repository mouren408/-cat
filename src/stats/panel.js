import { later, measured } from '../probe/timing.js';
import { createAlbum } from '../stamps/panel.js';
import { transfer } from './transfer.js';
import { dateKey } from '../data/statistics.js';
import { makePicture } from './picture.js';
import { statsStyle } from './style.js';

const digits = new Intl.NumberFormat('en-US');
const number = (n) => digits.format(n);
const weekNames = [...'一二三四五六日'];
function dateLabel(key, year = false) {
    const [y, m, d] = key.split('-').map(Number);
    return (year ? y + ' 年 ' : '') + m + ' 月 ' + d + ' 日';
}
function parts(ms) {
    const seconds = Math.floor(ms / 1000);
    if (seconds < 60) return [[seconds, '秒']];
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60)
        return [
            [minutes, '分'],
            [seconds % 60, '秒'],
        ];
    return [
        [Math.floor(minutes / 60), '时'],
        [minutes % 60, '分'],
    ];
}
function shortTime(ms) {
    return parts(ms)
        .map(([v, u]) => v + u)
        .join(' ');
}
function duration(target, ms) {
    const nodes = [];
    for (const [value, unit] of parts(ms)) {
        const bold = document.createElement('b'),
            small = document.createElement('small');
        bold.textContent = number(value);
        if (ms >= 1000 * 3600000) bold.className = ms >= 10000 * 3600000 ? 'tiny' : 'extra';
        small.textContent = unit;
        nodes.push(bold, small);
    }
    target.replaceChildren(...nodes);
}
function quality(text) {
    return text === 'estimated' ? '估算' : text === 'partial' ? '部分缺失' : '';
}
const icons = {
    picture: 'M4 8V5q0-2 2-2h12q2 0 2 2v14q0 2-2 2H6q-2 0-2-2V8M4 17l6-6 4 4 2-2 4 4M15 8h.2',
    close: 'M6 6l12 12M6 18L18 6',
    week: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2zm3-2v4m8-4v4M3 10h18M8 15h1m4 0h3',
    people: 'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM3 20v-1a7 5 0 0 1 14 0v1M17 5q5 3 0 6m2 4q3 1 3 4',
    bars: 'M4 19v-7m8 7V5m8 14V9',
    input: 'M4 15v3q0 2 2 2h12q2 0 2-2v-3M12 15V3m-5 5 5-5 5 5',
    output: 'M4 15v3q0 2 2 2h12q2 0 2-2v-3M12 3v12m-5-5 5 5 5-5',
    info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0zM12 11v6m0-10v.5',
};
const icon = (name) => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + icons[name] + '"/></svg>';
const row =
    '<div class="person"><div class="face"></div><div class="line"><span class="rank-name"><b class="cut"></b><small class="tag"></small></span><div class="meter"><i></i></div></div><span class="score"><span></span><small>楼</small></span></div>';
const template = `
<dialog aria-labelledby="stats-title">
 <div class="wrap">
  <header>
   <button class="circle back" aria-label="返回聊天小记" hidden><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M15 5 8 12l7 7"/></svg></button><div class="title"><h1 id="stats-title">聊天小记</h1><span class="sample" hidden>示例</span></div>
   <button class="album-link">邮票册</button>
   <button class="save" aria-label="匿名存图" title="存一张不带名字和头像的图片">${icon('picture')}存图</button>
   <div class="seg" role="group" aria-label="统计范围"><button data-period="all" aria-pressed="true">累计</button><button data-period="today" aria-pressed="false">今天</button></div>
   <button class="circle close" aria-label="关闭统计页" autofocus>${icon('close')}</button>
  </header>
  <div class="scroll">
   <p class="hint" role="status" hidden></p>
   <div class="stats">
    <section class="card overview" aria-label="聊天概况">
     <div class="main">
      <div class="twins">
       <div><span class="label">聊天楼层</span><div class="value"><b id="floors"></b><small>楼</small></div></div>
       <div><span class="label">游玩时间</span><div id="played" class="value time"></div></div>
      </div>
      <div class="split" aria-hidden="true"><span class="mine"></span><span class="theirs"></span></div>
      <div class="between">
       <span class="who"><i class="mine"></i>你 <b id="mine"></b></span>
       <span class="who"><i class="theirs"></i>AI <b id="theirs"></b></span>
      </div>
     </div>
     <div class="totals">
      <div class="twins">
       <div><span class="mini label">${icon('input')}输入 token <span id="in-note" class="tag"></span></span><b class="number" id="input"></b></div>
       <div><span class="mini label">${icon('output')}AI 输出 token <span id="out-note" class="tag"></span></span><b class="number" id="output"></b></div>
      </div>
      <div class="between rerolls">
       <div class="row"><span class="label">重 roll</span><b id="roll"></b><small>次</small></div>
       <div class="row favorite"><span>最多</span><strong class="cut"></strong><span id="roll-count"></span></div>
      </div>
     </div>
    </section>
    <div class="columns">
     <section class="card week">
      <div class="between"><h2 class="chips">${icon('week')}本周游玩</h2><span class="badge"></span></div>
      <div class="between weekTotal"><div class="time" id="week"></div><small id="detail" aria-live="polite"></small></div>
      <div class="graph" role="group" aria-label="查看本周每天的时间和楼层">
       ${weekNames.map((day, i) => '<button data-day="' + i + '"><i></i><span>' + day + '</span></button>').join('')}
      </div>
     </section>
     <section class="card people">
      <div class="between rank-head"><h2 class="chips">${icon('people')}<span id="rank-title">常聊的角色</span></h2><small id="partners"></small><button id="order" aria-label="切换角色排行">看输出</button></div>
      <div class="list">${row.repeat(3)}</div>
      <p class="emptyText">开始聊天后，这里会出现常聊的角色。</p>
     </section>
    </div>
    <section class="card facts">
     <div class="between">
      <h2 class="chips">${icon('bars')}聊天习惯</h2><small id="days"></small>
     </div>
     <dl class="records">
      <div><dt>最常发言</dt><dd id="peak"></dd></div>
      <div><dt>平均等首字</dt><dd id="wait"></dd></div>
      <div><dt>平均每次输出</dt><dd id="avg"></dd></div>
      <div><dt>单次最长输出</dt><dd id="longest"></dd><dd id="author" class="cut"></dd></div>
     </dl>
     <div class="subtle footnote"><span id="record"></span><span id="quality"></span></div>
    </section>
    <section class="card transfer">
     <button class="export-counts">导出数据</button><button class="import-counts">导入数据</button>
     <small>备份只含数字、日期和匿名编号，不含聊天内容。</small>
    </section>
   </div>
   <div class="picture" hidden>
    <img alt="不含角色名、头像和对话的聊天小记">
    <p>图片不含名字和头像。手机或 iPad 也可以长按图片保存。</p>
    <a download>保存 PNG 图片</a>
   </div>
   <div class="explain" hidden>
    <h2>什么时候开始记？</h2>
    <p id="since"></p>
    <h2>一楼怎么算？</h2>
    <p>你发一条、AI 新回一条，各加一楼。已有的楼层即使编辑或删除，过去的记录也保留。群聊里，只有角色自己回复的楼层归给它。榜单默认按楼层显示前三位，点「看输出」按角色的 AI 输出 token 总量看，含重 roll 和续写新增的部分。单次最长输出并列时取先记录的一位。</p>
    <h2>重 roll 和续写</h2>
    <p>成功生成一个新候选回复或替换掉旧回复，记一次重 roll。翻看旧回复不计。重 roll 和续写都不加楼，续写只算新增的输出。</p>
    <h2>输入和输出</h2>
    <p>输入是酒馆为每次请求组好的整包，含角色卡、历史等，之后停止也保留输入。输出只算完成的生成，含重 roll 和续写。优先采用酒馆计数，缺少数字时只按本地长度估算，无法换算的部分标为缺失。</p>
    <h2>聊天习惯</h2>
    <p>最常发言按你发送的整点时段统计。等首字只看流式回复，从组包到第一次出字。连续天数按有发言或回复的本地日期计算。本周从周一开始，点柱子可查每天的数字。</p>
    <h2>什么时候算在玩？</h2>
    <p>点按、打字或滚动后留一分钟阅读时间，闲置、切到后台或离开窗口就停。多个标签页重叠的时间只计一次。</p>
    <h2>统计存在本机</h2>
    <p>统计按当前浏览器和酒馆账号分开存放，不存聊天内容。名字、头像用酒馆现有的角色资料。更换设备不会同步，清除站点数据会丢失本机记录。</p>
   </div>
   <footer><span id="period"></span><button id="more" aria-expanded="false">${icon('info')}<span>怎么统计的</span></button></footer>
  </div>
 </div>
</dialog>
<dialog class="erase" aria-labelledby="erase-title" aria-describedby="erase-body">
 <div class="confirm-box">
  <h2 id="erase-title">要清空聊天小记吗？</h2>
  <p id="erase-body"></p>
  <p class="error" role="alert" hidden>清空没有成功。请检查浏览器存储权限后重试。</p>
  <div class="choices"><button class="cancel" autofocus>取消</button><button class="confirm">确认清空</button></div>
 </div>
</dialog>`;

// 头像和文字只能从本机角色表取。角色名始终作为纯文本，不能拼入 HTML。
function face(el, name, url) {
    if (el.dataset.source === url && el.dataset.name === name) return;
    el.dataset.source = url;
    el.dataset.name = name;
    el.textContent = Array.from(name)[0] || '·';
    if (!url) return;
    const image = new Image();
    image.alt = '';
    image.onerror = () => image.remove();
    image.src = url;
    el.append(image);
}

export function createStats({ source, people, flush, clear, saveCounts, dark, preview = false, notice = () => '' }) {
    const host = document.createElement('div');
    host.id = 'little-study-stats';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>' + statsStyle + '</style>' + template;
    document.body.append(host);
    const $ = (selector) => root.querySelector(selector);
    const text = (selector, value) => {
        const node = $(selector);
        if (node.textContent !== String(value)) node.textContent = value;
    };
    const album = createAlbum({source,saveCounts,dark,flush});
    album.bind($('.album-link'));
    function attachAlbum(before) {
        const journal = document.querySelector('#little-study-pet-settings .pet-journal');
        if (!journal || journal.querySelector('.album-link')) return;
        const button = document.createElement('button');
        button.className = 'album-link';
        button.type = 'button';
        button.textContent = '邮票册';
        journal.append(button);
        album.bind(button,before);
    }
    const modal = $('dialog'),
        scroll = $('.scroll');
    const tabs = [...root.querySelectorAll('[data-period]')];
    const bars = [...root.querySelectorAll('[data-day]')];
    const rows = [...root.querySelectorAll('.person')];
    let scope = 'all',
        picked = -1,
        byOutput = false,
        catalog,
        latest,
        stop,
        midnight,
        update;
    $('.sample').hidden = !preview;
    const identify = (id) => catalog.get(id) || { name: '已移除的角色' };
    function drawPeople(set) {
        const ranked = byOutput ? set.writers : set.ranking;
        const count = byOutput ? set.authors : set.partners;
        const unit = byOutput ? 'tokens' : 'floors';
        text('#rank-title', byOutput ? '谁写得多' : '常聊的角色');
        text('#partners', count ? '共 ' + number(count) + ' 位' : '');
        text('#order', byOutput ? '看楼层' : '看输出');
        $('#order').hidden = !set.partners && !set.authors;
        $('.emptyText').hidden = !!count;
        text('.emptyText', byOutput ? '还没有记到角色的输出。' : '开始聊天后，这里会出现常聊的角色。');
        $('.list').hidden = !count;
        rows.forEach((el, i) => {
            const item = ranked[i];
            el.hidden = !item;
            const avatar = el.querySelector('.face');
            const title = el.querySelector('b');
            const label = el.querySelector('.score span');
            if (!item) {
                if (avatar.dataset.name) {
                    avatar.replaceChildren();
                    delete avatar.dataset.name;
                    delete avatar.dataset.source;
                    label.textContent = title.textContent = title.title = '';
                }
                return;
            }
            const person = identify(item.id);
            const name = person.name || '未命名角色';
            face(avatar, name, person.avatar || '');
            title.textContent = title.title = name;
            label.textContent = number(item[unit]);
            el.querySelector('.score small').textContent = byOutput ? 'token' : '楼';
            el.querySelector('.tag').textContent = byOutput ? quality(item.quality) : '';
            el.querySelector('i').style.width = (100 * item[unit]) / ranked[0][unit] + '%';
        });
    }
    function drawWeek() {
        const { date, week, streak, through } = latest;
        const max = Math.max(1, ...week.days.map((day) => day.time));
        duration($('#week'), week.time);
        $('.badge').hidden = !streak;
        text('.badge', (through !== date ? '截至昨天 ' : '') + '连聊 ' + number(streak) + ' 天');
        const selected = week.days[picked];
        text(
            '#detail',
            selected
                ? '周' +
                      weekNames[picked] +
                      ' · ' +
                      shortTime(selected.time) +
                      ' · ' +
                      number(selected.floors) +
                      ' 楼'
                : '上周 ' + shortTime(week.previous),
        );
        bars.forEach((bar, i) => {
            const day = week.days[i];
            const label = dateLabel(day.date) + '，' + shortTime(day.time) + '，' + number(day.floors) + ' 楼';
            bar.disabled = day.date > date;
            bar.setAttribute('aria-pressed', String(picked === i));
            bar.setAttribute('aria-label', label);
            bar.title = label;
            bar.classList.toggle('today', day.date === date);
            bar.classList.toggle('empty', !day.time);
            bar.style.setProperty('--bar', Math.round((day.time / max) * 55) + 'px');
        });
    }
    const draw = measured('stats', () => {
        if (!modal.open) return;
        const data = source.getReport();
        if (latest?.date !== data.date) picked = -1;
        latest = data;
        const set = data[scope];
        const all = scope === 'all';
        const hint = notice();
        $('.hint').hidden = !hint;
        text('.hint', hint);
        text(
            '#period',
            all
                ? '从 ' + dateLabel(data.started ? dateKey(data.started) : data.date, true) + ' 起'
                : dateLabel(data.date, true),
        );
        const old = dateKey(data.started) !== dateKey(data.since);
        text(
            '#since',
            (preview ? '这是可互动的示例数据，刷新后还原。' : '') +
                '累计从 ' +
                dateLabel(dateKey(data.started), true) +
                ' 开始。' +
                (old
                    ? '逐日明细、角色、输入和重 roll 从 ' + dateLabel(dateKey(data.since), true) + ' 开始。'
                    : '') +
                '不会读取以往的聊天补历史。',
        );
        text('#floors', number(set.floors));
        $('#floors').className = set.floors >= 1000000 ? 'tiny' : set.floors >= 100000 ? 'extra' : '';
        duration($('#played'), set.playTime);
        text('#mine', number(set.userFloors));
        text('#theirs', number(set.aiFloors));
        for (const [color, value] of [
            ['mine', set.userFloors],
            ['theirs', set.aiFloors],
        ]) {
            const bar = $('.split .' + color);
            bar.hidden = !value;
            bar.style.flex = String(value);
        }
        const width = number(Math.max(set.inputTokens, set.aiTokens)).length;
        for (const [key, value] of [
            ['input', set.inputTokens],
            ['output', set.aiTokens],
        ]) {
            const n = number(value);
            text('#' + key, n);
            $('#' + key).dataset.size = width > 11 ? 'long' : width > 9 ? 'mid' : '';
        }
        text('#in-note', quality(set.inputQuality));
        text('#out-note', quality(set.outputQuality));
        text('#roll', number(set.rerolls));
        const roll = set.favoriteRoll;
        $('.favorite').hidden = !roll;
        text('.favorite strong', roll ? identify(roll.id).name : '');
        text('#roll-count', roll ? '· ' + number(roll.rerolls) + ' 次' : '');
        drawWeek();
        drawPeople(set);
        text('#days', all ? '聊过 ' + number(data.activeDays) + ' 天' : '今天');
        text('#peak', set.peak == null ? '—' : set.peak + ' 点');
        text(
            '#wait',
            set.firstToken == null
                ? '—'
                : set.firstToken < 100
                  ? '< 0.1 秒'
                  : (set.firstToken / 1000).toFixed(1) + ' 秒',
        );
        text('#avg', set.average == null ? '—' : number(set.average) + ' token');
        text('#longest', set.longest ? number(set.longest) + ' token' : '—');
        const author = set.longestRole && identify(set.longestRole).name;
        text('#author', author || '');
        $('#author').hidden = !author;
        $('#author').title = author || '';
        const best = data.bestDay;
        text(
            '#record',
            all && best ? '玩得最久的那天 · ' + dateLabel(best.date) + '，' + shortTime(best.playTime) : '',
        );
        text('#quality', quality(set.outputQuality) ? '输出长度含' + quality(set.outputQuality) + '数据' : '');
        $('.footnote').hidden = !$('#record').textContent && !$('#quality').textContent;
    });
    let mode = 'summary',
        returnTo = 0;
    const picture = $('.picture img'),
        download = $('.picture a');
    function discardPicture() {
        picture.removeAttribute('src');
        download.removeAttribute('href');
    }
    function view(next) {
        if (mode === 'summary' && next !== mode) returnTo = scroll.scrollTop;
        mode = next;
        const info = next === 'info',
            save = next === 'picture',
            basic = next === 'summary';
        if (!save) discardPicture();
        modal.classList.toggle('saving', save);
        $('.picture').hidden = !save;
        $('.explain').hidden = !info;
        $('.stats').hidden = !basic;
        $('footer').hidden = save;
        $('#more').setAttribute('aria-expanded', String(info));
        text('#more span', info ? '返回聊天小记' : '怎么统计的');
        text('h1', info ? '统计说明' : save ? '匿名存图' : '聊天小记');
        $('.seg').hidden = !basic;
        $('.album-link').hidden = !basic;
        $('.save').hidden = !basic;
        $('.back').hidden = basic;
        scroll.scrollTop = basic ? returnTo : 0;
    }
    function showPicture() {
        try {
            const card = makePicture(latest, scope, preview, getComputedStyle(modal), {
                number,
                shortTime,
                quality,
                weekNames,
            });
            picture.src = download.href = card.url;
            download.download = card.name;
            view('picture');
            $('.back').focus({ preventScroll: true });
        } catch {
            $('.hint').hidden = false;
            text('.hint', '浏览器未能生成图片，请检查图片存储权限。');
        }
    }
    function refresh(event) {
        if (event.type === 'stats:cleared' && mode === 'picture') view('summary');
        if (update || !modal.open) return;
        update = later(() => {
            update = null;
            draw();
        }, 48);
    }
    function rollover() {
        const next = new Date();
        next.setHours(24, 0, 0, 0);
        midnight = later(
            () => {
                draw();
                rollover();
            },
            Math.max(20, next.getTime() - Date.now() + 20),
        );
    }
    function open() {
        if (modal.open) return true;
        release();
        catalog = people();
        modal.classList.toggle('dark', dark());
        returnTo = 0;
        byOutput = false;
        view('summary');
        modal.showModal();
        const received = source.getStamps();
        if (!received['24'] || !received['48'])
            Promise.resolve(saveCounts({ stampEvent:'journal', at:Date.now() })).catch(() => {});
        draw();
        scroll.scrollTop = 0;
        stop = source.subscribe(refresh);
        rollover();
        void flush?.();
        return modal.open;
    }
    function release() {
        stop?.();
        stop = null;
        clearTimeout(midnight);
        clearTimeout(update);
        update = latest = catalog = null;
        discardPicture();
    }
    modal.addEventListener('close', () => {
        if (!modal.open) release();
    });
    modal.addEventListener('click', (event) => {
        if (event.target === modal) modal.close();
    });
    modal.addEventListener('keydown', (event) => event.stopPropagation());
    $('.close').onclick = () => modal.close();
    $('.back').onclick = () => view('summary');
    $('.save').onclick = showPicture;
    $('#order').onclick = () => {
        byOutput = !byOutput;
        drawPeople(latest[scope]);
    };
    $('#more').onclick = () => view(mode === 'info' ? 'summary' : 'info');
    bars.forEach(
        (bar, i) =>
            (bar.onclick = () => {
                picked = picked === i ? -1 : i;
                drawWeek();
            }),
    );
    tabs.forEach(
        (tab) =>
            (tab.onclick = () => {
                scope = tab.dataset.period;
                for (const item of tabs) item.setAttribute('aria-pressed', String(item === tab));
                draw();
                scroll.scrollTop = 0;
            }),
    );
    const erase = $('.erase'),
        cancel = $('.cancel'),
        confirm = $('.confirm');
    function askClear() {
        if (modal.open || erase.open || !clear) return;
        erase.classList.toggle('dark', dark());
        $('.error').hidden = true;
        text(
            '#erase-body',
            preview
                ? '只清空本页的示例数字和邮票。猫窝和打孔进度会保留，刷新后示例数据会恢复。'
                : '本浏览器里当前酒馆账号的全部统计和邮票都会清空，无法撤销。聊天记录、猫窝和打孔进度会保留。',
        );
        erase.showModal();
        cancel.focus();
    }
    erase.onkeydown = (event) => event.stopPropagation();
    erase.oncancel = (event) => {
        if (confirm.disabled) event.preventDefault();
    };
    erase.onclick = (event) => {
        if (!confirm.disabled && (event.target === erase || event.target === cancel)) erase.close();
    };
    confirm.onclick = async () => {
        if (confirm.disabled || !erase.open) return;
        confirm.disabled = cancel.disabled = true;
        text('.confirm', '正在清空…');
        try {
            await clear();
            erase.close();
            picked = -1;
            open();
        } catch {
            $('.error').hidden = false;
        } finally {
            confirm.disabled = cancel.disabled = false;
            text('.confirm', '确认清空');
        }
    };
    const files=transfer(root, {source,flush,saveCounts,dark,preview,updated(){
        picked=-1;
        if (modal.open) draw();
        else open();
    }});
    return { open, askClear, attachAlbum, ...files };
}
