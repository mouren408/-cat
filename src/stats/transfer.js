import { later } from '../probe/timing.js';
import { parseBackup } from '../data/backup.js';

export function transfer(root, {source, flush, saveCounts, dark, preview, updated}) {
    let active;
    function dialog(title) {
        if (active?.open) active.close();
        const box=document.createElement('dialog');
        active=box;
        box.className='backup-dialog';
        box.classList.toggle('dark',dark());
        box.setAttribute('aria-label',title);
        box.innerHTML='<div class="confirm-box"><h2></h2><p role="status"></p>'+
            '<div class="choices"><button autofocus>取消</button></div></div>';
        box.querySelector('h2').textContent=title;
        box.querySelector('button').onclick=()=>box.close();
        box.onclose=()=>box.remove();
        box.onkeydown=e=>e.stopPropagation();
        root.append(box);
        return box;
    }
    function problem(msg) {
        const box=dialog('没有改动聊天小记');
        box.querySelector('p').textContent=msg;
        box.querySelector('button').textContent='知道了';
        box.showModal();
    }
    async function download() {
        try {
            await flush?.();
            const json=JSON.stringify(source.exportCounts());
            const link=document.createElement('a');
            link.download='聊天小记-'+source.getReport().date+'.json';
            link.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));
            link.click();
            later(()=>URL.revokeObjectURL(link.href),30000);
        } catch {
            problem('暂时无法导出，请检查浏览器存储和下载权限。');
        }
    }
    async function review(file) {
        if (!file) return;
        if (file.size>8*1024*1024) return problem('文件太大了，请选择 8 MB 以内的聊天小记 JSON 备份。');
        let backup;
        try {
            const text=await file.text();
            backup=parseBackup(text);
            await flush?.();
        } catch(error) {
            return problem(error instanceof DOMException?'没有读到文件，请重新选择。':error.message);
        }
        const box=dialog('导入聊天小记');
        const notice=box.querySelector('p');
        notice.insertAdjacentHTML('beforebegin',`
            <fieldset><legend>怎么导入？</legend>
            <label><input name="import-mode" type="radio" value="merge" checked>合并 · 保留本机，同一份不重复加</label>
            <label><input name="import-mode" type="radio" value="replace">替换 · 覆盖本机统计和邮票，无法撤销</label>
            </fieldset><div class="projection" aria-live="polite"></div>`);
        const confirm=document.createElement('button');
        confirm.className='apply-counts';
        box.querySelector('.choices').append(confirm);
        const replace=()=>box.querySelector('[value=replace]').checked;
        const describe=data=>[
            ['楼层',data.floors],['重 roll',data.rerolls],['输入 token',data.inputTokens],
            ['输出 token',data.aiTokens],['游玩时长',Math.floor(data.playTime/1000)+' 秒'],
        ];
        const draw=()=>{
            confirm.textContent=replace()?'确认替换':'确认合并';
            confirm.classList.toggle('danger',replace());
            const target=box.querySelector('.projection');
            target.replaceChildren();
            const add=(...fields)=>fields.forEach(value=>{
                const item=document.createElement('span');
                item.textContent=value.toLocaleString();
                target.append(item);
            });
            try {
                const before=describe(source.getReport().all);
                const after=describe(source.previewCounts(backup,replace()));
                add('累计','现在','导入后');
                after.forEach(([label,n],i)=>add(label,before[i][1],n));
                notice.textContent=preview?'这里只改试玩数据，刷新后恢复。':'导入统计和邮票，不动聊天记录、猫窝或打孔进度。';
                confirm.disabled=false;
            } catch(error) {
                notice.textContent=error.message;
                confirm.disabled=true;
            }
        };
        box.onchange=draw;
        confirm.onclick=async()=>{
            const mode=replace();
            box.oncancel=e=>e.preventDefault();
            box.querySelectorAll('input,button').forEach(el=>el.disabled=true);
            try {
                await saveCounts({backup,replace:mode});
                box.close();
                updated();
            } catch {
                box.oncancel=null;
                box.querySelectorAll('input,button').forEach(el=>el.disabled=false);
                notice.textContent='没有导入成功，请检查存储空间或重新选择备份。';
            }
        };
        draw();
        box.showModal();
    }
    function upload() {
        const input=document.createElement('input');
        input.type='file';
        input.accept='.json,application/json';
        input.onchange=()=>review(input.files[0]);
        input.click();
    }
    root.querySelector('.export-counts').onclick=download;
    root.querySelector('.import-counts').onclick=upload;
    return {download,upload};
}
