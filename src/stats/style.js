// 面板独立于酒馆主题的全局样式，只继承界面的明暗。
export const statsStyle = `
:host{all:initial}
*{box-sizing:border-box}
[hidden]{display:none!important}
dialog{
 --paper:#fffbf5;--ink:#49312e;--soft:#796663;--muted:#876d63;--line:#eadfd4;--panel:#fff;
 --peach:#fff0df;--accent:#a24c24;--hot:#e9804b;--track:#eee6de;--rose:#f39a8e;--mint:#76bfae;--teal:#296c63;
 --wash:#f5ede4;--lift:#603a2914;
 color-scheme:light;color:var(--ink);background:var(--paper);
 width:min(714px,calc(100% - 48px));max-width:100%;max-height:none;margin:auto;
 padding:0;border:1px solid var(--line);border-radius:30px;
 overflow:hidden;box-shadow:0 9px 30px #24161726;
 font:15px/1.45 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif;
 font-variant-numeric:tabular-nums;letter-spacing:0;text-align:left;
 -webkit-text-size-adjust:100%;-webkit-tap-highlight-color:transparent;
}
dialog.dark {
 color-scheme:dark;--paper:#26252c;--ink:#fff3e8;--soft:#d3c5bf;--muted:#c8b7ac;--line:#46434b;--panel:#312f37;
 --peach:#44332e;--accent:#ffb986;--hot:#efa16e;--track:#49454d;--rose:#e29089;--mint:#75baac;--teal:#93dacf;
 --wash:#38363f;--lift:#0002;
}
dialog::backdrop{background:#17141c66}
/* 存图时也有人直接截屏。连面板外面的聊天和头像一起遮严。 */
dialog.saving::backdrop{background:#f3e8dd}
dialog.saving.dark::backdrop{background:#1d1c22}
dialog[open]{animation:open .19s ease-out}
@keyframes open{from{opacity:.2;transform:translateY(12px)}}
button{appearance:none;font:inherit;color:inherit;background:none;padding:0;border:none;border-radius:12px;cursor:pointer;touch-action:manipulation}
button:focus-visible{outline:2px solid var(--hot);outline-offset:1px}
button:active{transform:scale(.975)}
button:disabled{cursor:default}
svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.85;stroke-linecap:round;stroke-linejoin:round}
b,h1,h2,p,dl,dd,dt{margin:0}
b,h1,h2,strong{font-weight:700}
.wrap{display:flex;flex-direction:column;max-height:92vh;max-height:92dvh}
header,.row,.pair,.seg,.circle,.title,.chips,.between,.time,.who,.mini,.mark,footer,.person,.value{display:flex;align-items:center;min-width:0}
header,.between,.pair,.person,footer{justify-content:space-between}
header{padding:19px 22px 16px;gap:12px;flex:none}
.title{flex:1;gap:11px;flex-wrap:wrap}
h1{font-size:23px;line-height:1.2;letter-spacing:.03em}
h2{font-size:16px;letter-spacing:.01em;line-height:1.45}
.seg{padding:3px;background:var(--wash);border-radius:14px;gap:2px}
.seg button{min-width:60px;padding:5px 12px;height:34px;color:var(--soft);font-size:14px;font-weight:600}
.seg [aria-pressed=true]{background:var(--panel);color:var(--accent);box-shadow:0 1px 3px var(--lift)}
.circle{width:40px;height:40px;flex:none;justify-content:center;color:var(--soft);border-radius:50%;background:var(--wash)}
.circle svg{width:20px;height:20px}
.back{width:33px;margin-left:-5px}
small,.subtle,.note,.label{font-size:13px;color:var(--soft);line-height:1.45}
.sample,.tag{display:inline-flex;font-size:11px;font-weight:550;letter-spacing:.02em;border-radius:7px;padding:2px 6px;color:var(--accent);background:var(--wash);white-space:nowrap}
.tag:empty{display:none}
.scroll{padding:0 22px max(env(safe-area-inset-bottom),14px);overflow-y:auto;min-height:0;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
.card{padding:18px;border:1px solid var(--line);border-radius:20px;background:var(--panel);min-width:0}
.overview{background:var(--peach);border-color:transparent;display:grid;grid-template-columns:1.04fr 1fr;gap:23px;align-items:center}
.main{min-width:0}
.twins{display:grid;grid-template-columns:1fr 1.1fr;gap:10px}
.label{font-weight:550}
.value{gap:5px;flex-wrap:wrap;align-items:baseline;line-height:1.25;margin:4px 0 0;overflow-wrap:anywhere}
.value b,.time b,.score,.number{font-family:ui-rounded,"SF Pro Rounded","Avenir Next",system-ui,sans-serif;font-weight:740;font-variant-numeric:tabular-nums;letter-spacing:-.035em}
.value b,.time b{font-size:28px}
.value .extra{font-size:22px}
.value .tiny{font-size:18px}
.value small,.time small{font-weight:520;color:var(--ink);white-space:nowrap}
.time{gap:4px;line-height:1.25;align-items:baseline;flex-wrap:wrap;overflow-wrap:anywhere}
.split,.meter{border-radius:20px;overflow:hidden;display:flex;background:var(--track);align-items:stretch}
.split{height:9px;margin:17px 0 8px;gap:3px}
.split span{border-radius:20px}
.mine{background:var(--rose)}
.theirs{background:var(--mint)}
.who{font-size:13px;gap:6px;flex-wrap:wrap}
.who i{width:8px;height:8px;border-radius:50%;display:inline-block}
.who b{font-size:14px}
.totals{padding-left:21px;border-left:1px solid var(--line);min-width:0}
.totals .twins{grid-template-columns:1fr 1.08fr;row-gap:0;align-items:end}
.totals .twins>div{min-width:0}
.totals .tag{padding:1px 4px;font-weight:600;background:var(--paper)}
.totals .mini{font-size:12px;min-height:20px;gap:4px}
.totals .mini svg{width:14px;height:14px}
.totals .number{line-height:28px}
@media(max-width:380px),(min-width:711px) and (max-width:770px){.totals .mini svg{display:none}}
.mini{gap:5px;flex-wrap:wrap}
.mini svg{width:15px;height:15px;color:var(--accent)}
.number{display:block;font-size:21px;line-height:1.35;margin-top:2px;overflow-wrap:anywhere}
.number[data-size=mid]{font-size:18px}
.number[data-size=long]{font-size:15px}
.rerolls{padding-top:10px;border-top:1px solid var(--line);margin-top:11px;gap:8px;flex-wrap:wrap}
.rerolls .row{gap:6px}
.rerolls b{font-size:17px;overflow-wrap:anywhere}
.favorite{max-width:100%;white-space:nowrap;gap:4px;min-width:0;font-size:12px;color:var(--soft)}
.cut{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.columns{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:14px 0}
.chips{gap:7px}
.chips svg{color:var(--accent)}
.badge{font-size:12px;font-weight:600;color:var(--teal);background:color-mix(in srgb,var(--mint) 17%,transparent);border-radius:10px;padding:3px 9px}
.week .time b{font-size:22px}
.weekTotal{margin:11px 0 4px;gap:6px;flex-wrap:wrap}
.weekTotal small{font-size:12px}
.graph{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin:4px -5px 0}
.graph button{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:87px;gap:5px;color:var(--soft);font-size:12px}
.graph button[aria-pressed=true]{background:var(--wash)}
.graph .today{font-weight:bold;color:var(--accent)}
.graph i{width:min(18px,62%);border-radius:6px;background:var(--mint);height:var(--bar);min-height:4px;transform-origin:center bottom}
.graph .today i{background:var(--hot)}
.graph .empty i{background:var(--track)}
.graph button:disabled span{opacity:.6}
.people{display:flex;flex-direction:column}
.rank-head{gap:9px;flex-wrap:wrap}
.rank-head h2{flex-shrink:0}
.rank-head #partners{font-size:12px;margin-right:auto}
#order{margin:-7px 0 -7px auto;padding:5px 9px;min-height:36px;font-size:13px;font-weight:600;color:var(--teal);background:color-mix(in srgb,var(--mint) 14%,transparent)}
.rank-name{display:flex;align-items:center;gap:3px}
.rank-name .tag{padding:1px 4px;flex:none}
.records #author{font-size:13px;font-weight:500;color:var(--soft);margin-top:4px}
.list{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin-top:14px}
.person{gap:10px}
.person .face{border-radius:50%;width:36px;height:36px;position:relative;display:grid;place-items:center;overflow:hidden;background:var(--peach);font-size:14px;color:var(--accent);flex:none}
.face img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.line{min-width:0;flex:1}
.person b{font-size:14px;font-weight:600}
.meter{height:5px;margin:5px 0 1px}
.meter i{display:block;min-width:4px;background:var(--rose);border-radius:inherit}
.person:nth-child(2) .meter i{background:var(--mint)}
.person:nth-child(3) .meter i{background:#b9a5d6}
.score{font-size:16px;flex:none;max-width:56%;overflow-wrap:anywhere;text-align:right}
.score small{white-space:nowrap}
.score small{font-weight:500;margin-left:4px;font-size:12px}
.emptyText{margin:auto;text-align:center;color:var(--soft);font-size:14px;padding:18px 0 7px}
.records{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:15px}
.records>div{min-width:0}
.records dt{font-size:13px;color:var(--soft)}
.records dd{font-size:18px;font-weight:650;margin-top:5px;line-height:1.3;overflow-wrap:anywhere}
.footnote{padding-top:12px;border-top:1px solid var(--line);margin-top:15px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px}
.footnote b{color:var(--ink);font-weight:600}
footer{font-size:12px;gap:10px;flex-wrap:wrap;color:var(--muted);padding:7px 2px 0}
footer button{display:flex;align-items:center;gap:5px;font-size:13px;min-height:36px}
footer svg{width:15px;height:15px}
.explain{font-size:14px;line-height:1.7;color:var(--soft);padding:4px 3px 12px}
.explain h2{margin:18px 0 5px;color:var(--ink)}
.explain h2:first-child{margin-top:0}
 .transfer{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.transfer button{min-height:44px;background:var(--wash);font-size:14px}
.transfer small{grid-column:1/-1}
.backup-dialog fieldset{margin:14px 0;padding:0;min-width:0;border:0}
.backup-dialog label{display:flex;align-items:center;gap:6px;min-height:42px;cursor:pointer;font-size:14px}
.backup-dialog input{margin:0;accent-color:var(--accent)}
.backup-dialog .projection{display:grid;grid-template-columns:auto 1fr 1fr;gap:7px;font-size:13px;font-variant-numeric:tabular-nums}
.projection span:not(:nth-child(3n+1)){text-align:right;overflow-wrap:anywhere}
.projection span:nth-child(3n){font-weight:700}
.choices .apply-counts{background:var(--ink);color:var(--paper)}
.choices .danger{background:#aa4237;color:white}
dialog.backup-dialog,dialog.erase{width:min(398px,calc(100% - 36px));margin:auto;inset:0;border-radius:23px;border:1px solid var(--line);max-height:90vh;max-height:90dvh;overflow:auto}
.confirm-box{padding:23px}
.confirm-box h2{font-size:19px}
.confirm-box p{margin:12px 0 0;font-size:14px;color:var(--soft);line-height:1.7}
.confirm-box .choices{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:22px}
.choices button{min-height:44px;background:var(--wash);font-weight:600}
.choices .confirm{background:#ab403c;color:#fff9f7}
.choices button:disabled{opacity:.6}
.confirm-box .error{color:var(--accent)}
.hint{font-size:13px;color:var(--accent);margin:0 2px 10px}
.album-link{position:relative;font-size:14px;color:var(--teal);font-weight:600;padding:0 10px;height:40px;background:var(--wash);flex:none}
.album-link.unread:after{content:"";position:absolute;right:1px;top:1px;background:#df553c;width:8px;height:8px;border-radius:50%}
@media(max-width:530px){.album-link{padding:0 6px;font-size:13px}header .title .sample{display:none}}
@media(max-width:400px){dialog header{flex-wrap:wrap}header .title h1{font-size:17px}dialog .seg button{min-width:36px;padding:4px}dialog header .circle{width:32px}}
button.save{font-size:14px;gap:5px;border-radius:13px;height:40px;color:var(--accent);background:var(--peach);font-weight:600;display:flex;align-items:center;padding:0 12px}
.save svg{width:18px;height:18px}
dialog.saving{width:min(430px,100%)}
.picture{padding-bottom:8px;text-align:center}
.picture img{display:block;width:100%;max-width:372px;margin:auto;border-radius:19px;border:1px solid var(--line);-webkit-touch-callout:default;user-select:auto}
.picture p{font-size:13px;line-height:1.55;color:var(--soft);margin:13px 0}
.picture a{display:block;padding:11px;margin:auto;width:min(100%,254px);border-radius:15px;color:var(--accent);background:var(--peach);font-weight:650;text-decoration:none;touch-action:manipulation}
@media(max-width:530px){button.save{padding:0;width:40px;justify-content:center}.save svg{display:none}}
@media(max-width:710px){dialog.saving{width:100%}}
@media(max-width:355px){dialog:not(.erase) header .title{gap:3px}button.save{width:34px;font-size:13px}.save+.seg{gap:0}}
@media(hover:hover){.circle:hover,.graph button:enabled:hover{background:var(--line)}footer button:hover{color:var(--ink)}}
@media(prefers-reduced-motion:no-preference){
 dialog[open] .meter i,dialog[open] .graph i,dialog[open] .split span{animation:grow .32s cubic-bezier(.2,.65,.3,1)}
 @keyframes grow{from{transform:scaleY(.22);opacity:.4}}
}
@media(prefers-reduced-motion:reduce){dialog[open]{animation:none}}
@media(max-width:710px){
 dialog{width:100%;border-radius:25px 25px 0 0;bottom:0;top:auto;margin:0;border-bottom:none}
 dialog[open]{animation-duration:.24s}
 .wrap{max-height:95vh;max-height:calc(100dvh - max(24px,env(safe-area-inset-top)))}
 header{padding:15px 15px 13px 18px;gap:9px}
 h1{font-size:20px}
 .sample{font-size:10px}
 .title{gap:6px}
 .seg button{min-width:46px;padding-inline:9px}
 .scroll{padding:0 13px max(env(safe-area-inset-bottom),12px)}
 .overview,.columns{grid-template-columns:minmax(0,1fr)}
 .card{padding:16px}
 .overview{gap:14px}
 .totals{padding:13px 0 0;border-left:0;border-top:1px solid var(--line)}
 .value b,.time b{font-size:29px}
 .totals .number{font-size:22px}
 .totals .number[data-size=mid]{font-size:19px}
 .totals .number[data-size=long]{font-size:16px}
 .columns{gap:10px;margin:10px 0}
 .records{grid-template-columns:1fr 1fr;gap:16px}
 .list{gap:11px}
 .person .face{width:34px;height:34px}
 .graph button{height:78px}
 .footnote{flex-direction:column}
}
@media(max-width:359px){
 header{padding-inline:12px;gap:6px}
 .scroll{padding-inline:9px}
 .card{padding:13px}
 .value b,.time b{font-size:24px}
 .totals .number{font-size:18px}
 .totals .number[data-size=long]{font-size:14px}
 .score{font-size:14px}
}
`;
