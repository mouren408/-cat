export const lettering = `.mono,.micro {font-family:ui-monospace,"SFMono-Regular",Consolas,monospace;font-weight:600}
.micro {letter-spacing:1.7px}
.serif {font-family:"Kaiti SC",KaiTi,"Noto Serif CJK SC",serif;font-weight:800;letter-spacing:1px}
.imprint {opacity:.94}
`;

export const albumStyle = `
:host { all:initial }
* { box-sizing:border-box }
dialog {
 --paper:#fbf7ed; --edge:#dfd8c7; --cover:#66847a; --base:#39584e; --ink:#3c413a; --soft:#716c60;
 --accent:#326959; --tint:#dce9da; --key:#fffdf7; --slot:#adab99; --line:#75553529;
 --dip:#65492026; --high:#ffffffed; --shade:#58482a26; --red:#b64832;
 font:15px/1.45 "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif; text-align:left; color:var(--ink);
 background:var(--paper); margin:auto; padding:0; border:none; max-width:none; max-height:96vh; max-height:96dvh;
 -webkit-text-size-adjust:100%; -webkit-tap-highlight-color:transparent; overscroll-behavior:contain;
 box-shadow:0 32px 54px -16px #261e1661,0 10px 16px #35261130; border-radius:22px;
}
.album::backdrop {background:var(--album-desk,#211f2073)}
.album.black::backdrop {background:var(--album-dark-desk,#18171792)}
.black {
 color-scheme:dark; --paper:#302f30; --edge:#494846; --cover:#1d1e20; --base:#0e0e10; --ink:#fcf4df; --soft:#cec4b4;
 --accent:#a6d4be; --tint:#40554d; --key:#39393b; --slot:#75716a; --line:#eadfc725;
 --dip:#0006; --high:#ffffff23; --shade:#0005; --red:#ff997c;
}
dialog::backdrop {background:#211f2073; backdrop-filter:blur(5px)}
dialog.plain::backdrop {backdrop-filter:none}
button { position:relative; color:inherit; border:0; background:none; font:inherit; padding:0; cursor:pointer; border-radius:10px; touch-action:manipulation }
button:disabled { opacity:.4; cursor:default }
button:focus-visible { outline:2px solid var(--accent); outline-offset:2px }
button:active:not(:disabled) { transform:translateY(2px); box-shadow:inset 0 2px 5px var(--dip) }
h1,h2,small,nav,footer,.page,.key,.badge,.choose,.caption,header { display:flex; align-items:center }
h1,h2 { font-family:"Kaiti SC",STKaiti,KaiTi,"Noto Serif CJK SC",serif; margin:0; letter-spacing:.09em; line-height:1.35 }
h1 { justify-content:center; font-size:32px; letter-spacing:.22em; padding-left:.22em }
h2 {font-size:23px}
svg { display:block; pointer-events:none }
svg:where(:not([width])) {width:100%}
.icon { width:19px; height:19px; flex:none; fill:none; stroke:currentColor; stroke-width:1.8 }
small,time,.page,.serial,.progress div { font:14px/1.35 ui-monospace,"SFMono-Regular",Consolas,monospace; color:var(--soft) }
.album {
 width:min(902px,96vw); background:var(--cover); padding:14px 15px 19px; overflow:auto;
 box-shadow:inset 0 2px 2px #ffffff57,inset 0 -5px 2px var(--base), 0 28px 57px -13px #1a191954,0 7px 11px #30261242;
}
.album:before { content:""; position:absolute; inset:6px 6px 11px; border:1px dashed #fff6; border-radius:17px; pointer-events:none }
.book { position:relative; display:grid; grid-template-columns:37% 63%; height:clamp(555px,86vh,704px);height:clamp(555px,86dvh,704px) }
aside,main,.detail { background-color:var(--paper); box-shadow:inset 0 1px var(--high),0 2px var(--edge),0 3px var(--soft),0 5px var(--edge),0 7px 6px #23180e4a }
aside,main { min-width:0; min-height:0; display:flex; flex-direction:column; isolation:isolate; position:relative; border-radius:13px 4px 4px 13px; padding:24px 36px 22px 26px }
aside { background-image:linear-gradient(to left,var(--dip),transparent 9%),radial-gradient(var(--line) .65px, transparent .85px);background-size:100% 100%,14px 14px }
main { background-image:linear-gradient(to right,var(--dip), transparent 6%);border-radius:4px 13px 13px 4px;padding:24px 31px 20px 43px }
main:after,aside:after {
 content:""; position:absolute; inset:0; pointer-events:none; border-radius:inherit; opacity:.18; mix-blend-mode:multiply;
 background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='136' height='136'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.69' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Cpath filter='url(%23n)' opacity='.88' d='M0 0h136v136H0z'/%3E%3C/svg%3E");
}
.rings { position:absolute; z-index:2; top:9%; bottom:9%; left:37%; width:38px; margin-left:-19px; display:flex; flex-direction:column; justify-content:space-between; pointer-events:none }
.rings i { position:relative; border-radius:10px; height:9px; background:linear-gradient(#6a5440,#ffeecb 28%,#c0a381 52%,#80664c 87%,#514638);box-shadow:0 4px 4px #39250d4d }
.rings i:before,.rings i:after {content:"";position:absolute; z-index:-1; width:12px; height:14px; top:-1px; left:-3px; border-radius:50%; background:#4c4136;box-shadow:inset 0 3px 3px #241b15,0 1px var(--high),0 0 0 2px var(--edge)}
.rings i:after {left:auto;right:-3px}
.rings i:nth-child(3){margin-bottom:230%}
.drawing { flex:none; position:relative; color:var(--red); align-self:center; width:min(100%,22vh,196px); margin:auto 0 10px }
.progress { margin:10px 6px 14px }
.progress div { font-size:14px;text-align:center;letter-spacing:.06em }
.progress b {color:var(--accent);font-size:19px}
.track {margin-top:9px; border-radius:12px;background:var(--line); box-shadow:inset 1px 2px 3px var(--dip),0 1px var(--high);height:8px}
.track i {display:block;height:100%;border-radius:inherit;background:repeating-linear-gradient(115deg,#ffffff23 0 4px,transparent 4px 8px),#66987d;box-shadow:inset 0 -1px 2px #183d3040}
nav { flex-direction:column;min-height:0; gap:4px; padding:5px; overflow-y:auto; scrollbar-width:thin; overscroll-behavior:contain; margin:auto -5px }
nav button { display:flex; gap:7px; align-items:center; width:100%; flex:none; height:clamp(39px,5.8vh,48px); padding:0 9px; border:1px solid transparent }
nav button[aria-current=true] {color:var(--accent); font-weight:bold; background:var(--tint); border-color:var(--line);box-shadow:inset 1px 2px 3px var(--dip),0 1px var(--high)}
nav span {margin-right:auto}
nav .icon {color:var(--accent);width:21px;height:21px}
nav em {font:bold 12px/18px serif; border:1.5px solid; width:19px; color:var(--red); border-radius:4px;transform:rotate(-10deg)}
.unread:after {content:"";position:absolute;right:4px;top:5px;background:#de553c;border-radius:50%;width:7px;height:7px}
header { flex:none; gap:10px; border-bottom:1px solid var(--line); padding-bottom:16px }
.caption,.choose { gap:13px;white-space:nowrap }
.badge {white-space:nowrap}
.caption {flex:1}
.serial { font-size:17px; font-weight:bold; color:var(--accent); border-bottom:2px solid; padding-bottom:1px }
.badge { color:var(--red);font-size:13px;gap:3px;font-weight:600;padding:4px;min-height:40px }
.badge svg:first-child {width:30px;transform:rotate(-17deg)}
.badge .icon {width:14px}
.key { flex:none; width:41px; height:40px; justify-content:center; background:var(--key); color:var(--ink); border:1px solid var(--line); border-radius:50%; box-shadow:inset 1px 1px 1px var(--high),0 2px 0 var(--edge),0 4px 6px var(--dip) }
.theme {color:var(--accent)}
.leaf { flex:1;min-height:0;display:flex;flex-direction:column;touch-action:pan-y pinch-zoom }
.grid { flex:1; min-height:0; display:grid; place-items:center; margin:19px 0; container-type:size }
.pane {
 transform-origin:left; position:relative; width:min(100%,87.93cqh); aspect-ratio:408/464; isolation:isolate;
 color-scheme:light; box-shadow:1px 1px 1px #36271187,2px 3px 4px #57341747;
}
.album .pane.turning {will-change:transform,opacity;box-shadow:none}
.book:has(.turning) main:after {visibility:hidden}
.pane.turning:before,.pane.turning:after {box-shadow:none}
.pane>canvas {position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.pane:before,.pane:after {content:"";position:absolute;inset:3% 1% 0; z-index:-1; border-radius:6%; pointer-events:none}
.pane:before {background:#301c0b42;transform:rotate(1.2deg);box-shadow:3px 7px 12px #36230f59}
.pane:after {top:80%;left:28%;transform:rotate(2deg);box-shadow:0 8px 9px #2716093d}

${lettering}
/* 只在同一张纸的画心上分四块触控区域，孔线没有间距。 */
.fields,.pane>.rainbow,.pane>.shine {position:absolute;inset:calc(52 / 464 * 100%) calc(24 / 408 * 100%)}
.fields {display:grid;grid-template:1fr 1fr / 1fr 1fr }
.slot {border-radius:0;min-width:0;min-height:0;touch-action:pan-y pinch-zoom}
.slot:active:not(:disabled) {transform:none;background:#7e56241c}
.slot:focus-visible {outline-color:#fff;outline-offset:-4px;box-shadow:inset 0 0 0 5px #534833}
.empty .hint,.big span {position:absolute; inset:12%;display:grid;place-items:center;text-align:center;text-wrap:balance;color:#6a573e;text-shadow:0 1px 0 #fff8de;font-size:14px;line-height:1.7 }
.big span,.empty .hint.secret {font-size:32px}
.big>svg {filter:drop-shadow(1px 2px 1px #34241161) drop-shadow(2px 7px 5px #34241147)}
.new {position:absolute;top:5%;right:4%;z-index:1; background:#cc5039;color:white;font:bold 12px/20px monospace;letter-spacing:1px; padding:0 7px;border-radius:4px 5px 5px 2px; box-shadow:0 2px 3px #5a2b2338,inset 0 1px 1px #fff7; transform:rotate(7deg) }
footer {justify-content:center;gap:24px;padding-top:12px;border-top:1px solid var(--line)}
footer .key {width:53px;border-radius:15px;height:38px}
.page { justify-content:center;gap:13px;min-width:100px;min-height:38px;letter-spacing:.08em }
.page b {color:var(--ink)}
.page span {opacity:.55}
.mobile,.sheet {display:none}
.detail {width:min(510px,94vw);padding:48px 26px 26px;text-align:center;border:6px double var(--edge);font-size:15px;line-height:1.8;box-shadow:0 15px 60px #1f151477}
.detail .close {position:absolute;right:12px;top:12px;z-index:2}
.detail h2 {justify-content:center;margin:16px 0 9px}
.detail time {font-size:15px;color:var(--accent);margin-top:11px}
.detail p {color:var(--red);font-size:13px;margin:5px 0}
.detail p:empty {display:none}
.big { width:min(70vw,46vh,342px);aspect-ratio:220/256;position:relative; margin:auto }
.whole { position:relative;margin:12px 0;border:8px solid #fff9e9;box-shadow:0 2px 8px var(--shade) }
.dice {display:flex; align-items:center; gap:10px; margin:12px auto 0; padding:4px 15px; border:1px solid var(--edge); background:var(--tint); border-radius:13px; color:var(--accent)}
.dice strong {font:28px/1.3 serif}
.dice:active {box-shadow:inset 0 2px 4px var(--dip)}
.detail nav {max-height:60dvh}
@media(hover:hover) {
 button:not(.slot):enabled:hover {background:var(--tint)}
 .pane:not(.holo) .slot:hover {background:linear-gradient(127deg,#ffffff28 12%,#fffced10 45%,transparent 85%);box-shadow:inset 0 0 0 3px #fff5cd5c}
}

@media(max-width:840px) {
 .album {width:min(522px,97vw);padding:10px 10px 16px}
 .album:before {inset:4px 4px 9px}
 .book {display:flex;height:clamp(560px,89dvh,min(732px,110vw + 215px))}
 aside,.rings,.caption {display:none}
 main {border-radius:12px;flex:1;padding:18px 12px 14px 14px}
 .mobile {display:flex;flex:1;align-items:center;gap:15px}
 h1 {font-size:21px;padding:0;letter-spacing:.1em}
 .progress {margin:0;flex:1;max-width:162px}
 .progress div {font-size:12px;letter-spacing:0}
 .progress b {font-size:15px}
 .track {margin-top:4px;height:6px}
 header {gap:9px;padding-bottom:14px}
 .key {width:37px;height:37px}
 .sheet {display:flex;align-items:center;gap:6px;justify-content:space-between;padding-top:9px}
 .choose {min-height:41px;gap:10px}
 h2 {font-size:19px}
 .serial,small {font-size:13px}
 .grid {margin:16px -3px}
 .new {right:4%;top:2%;font-size:10px;padding:0 5px}
 .empty .hint {font-size:13px;line-height:1.46;inset:8%}
 .empty .hint.secret {font-size:26px}
}
@media(min-width:841px) and (max-width:960px) {
 .caption {gap:8px}
 .caption h2 {font-size:20px;letter-spacing:.04em}
 .caption .badge .icon {display:none}
}
@media(max-width:420px) {
 .choose {gap:6px}
 .choose h2 {font-size:18px;letter-spacing:.04em}
 .sheet .badge {padding:0}
 .sheet .badge .icon {display:none}
}
@media(max-width:370px) {
 main {padding:11px}
 .mobile {gap:7px}
 h1,h2 {font-size:17px}
 .choose {gap:4px}
 .choose h2 {font-size:16px}
 .badge {font-size:12px}
 .badge svg:first-child {width:23px}
 .empty .hint {inset:6%;font-size:12px;line-height:1.35}
 header {gap:5px}
 .grid {margin:10px 0}
}
@media(min-width:841px) and (max-height:720px) {
 .drawing {width:185px;margin:0 auto 5px}
 aside {padding-top:13px}
 .progress {margin:10px 4px}
 .grid {margin:14px 0}
 main {padding-block:15px}
 header {padding-bottom:10px}
}

.pane.gold {box-shadow:0 1px #e6d6bc,0 3px #c9b499,1px 5px 6px #5c442c52}
.pane.cyan {box-shadow:0 1px #446e93,0 3px 5px #0a1c39a1}
.cyan .hint,.big.cyan span {color:#c4eaff;text-shadow:0 1px #162844}
.holo .hint,.big.holo span {color:#354366;text-shadow:0 1px #fff}
/* 码头猫的耳朵贴着右上角，把新签留在左侧水面。 */
.watercolor [data-stamp="28"] .new {left:4%;right:auto}
.whole.watercolor {border-color:#fffcf5}
.watercolor .hint,.big.watercolor span {color:#425c78;text-shadow:0 1px #fff}
.whole.cyan {border-color:#22456c}
.whole.holo {border-color:#b9d6f7}
.whole.gold {border-color:#f6deaa}
.big,.whole {isolation:isolate}
.rainbow,.shine {position:absolute; inset:0; pointer-events:none; overflow:hidden}

.big>.rainbow,.big>.shine {inset:7.8125% 9.09% 21.875%}
.rainbow {mix-blend-mode:hard-light;opacity:.53}
.shine {mix-blend-mode:screen;opacity:.42}
.rainbow i,.shine i {display:block;position:absolute;inset:-50%}
.rainbow i {
 background:repeating-linear-gradient(121deg,#fa61a3 0%,#fda957 4%,#f4e483 7%,#51ed91 10%,#41dbea 13%,#4466f3 17%,#a157f2 21%,#fa61a3 25%);
}
.shine i {
 background:radial-gradient(ellipse 23% 22% at center,#ebffffbf,transparent 95%),
 linear-gradient(120deg,transparent 36%,#ffffff50 44%,transparent 47%,#fff9fa80 49.6%,#ffffffaa 50%,#fff1fb65 50.8%,transparent 52%,#63ebfc54 56%,transparent 66%);
}
@media(prefers-reduced-motion:no-preference) {
 .holo:has(.rainbow),.holo:has(.rainbow) .slot {touch-action:pinch-zoom}
 .rainbow i,.shine i {will-change:transform;transition:transform .36s ease-out}
}
.reveal {opacity:0}
.strike,.burst {display:none}
@media(prefers-reduced-motion:no-preference) {
 .album[open] {animation:unfold .26s ease-out}
 .detail[open] article {animation:unfold .22s ease-out}
 @keyframes unfold {from{opacity:.25;transform:translateY(8px) scale(.95) rotate(-1deg)}}
 .reveal {animation:ink .49s ease-out var(--delay) both}
 @keyframes ink {from {opacity:1} to {opacity:0}}
 .strike {display:block;position:absolute;right:0;bottom:10%;width:57%;opacity:0;color:#a33829;animation:press .56s calc(var(--delay) + .32s)}
 @keyframes press {0%{transform:rotate(10deg) scale(1.75)}24%{opacity:1;transform:rotate(-19deg) scale(.94)}45%{opacity:.87;transform:rotate(-19deg)}100%{transform:rotate(-19deg);opacity:0}}
 .arrival:before {content:"";position:absolute;inset:5%;z-index:1;background:linear-gradient(115deg,transparent 36%,#fffce79e 46%,transparent 58%) 120% 50%/350% 100%;animation:sweep .64s ease-out calc(.36s + var(--delay))}
 @keyframes sweep {to{background-position:-30% 50%}}
 .burst {display:block;position:absolute;right:27%;bottom:33%;width:6px;height:8px;opacity:0;box-shadow:-43px 15px #ffc858,31px -29px #fff4c5,-21px -38px #ffd379,41px 13px #fff9bc,12px 33px #db6951;animation:pop .45s ease-out calc(.41s + var(--delay))}
 @keyframes pop {0%{transform:scale(.23);opacity:1}100%{transform:rotate(43deg) scale(1.7);opacity:0}}
 .celebrate .pane {animation:cheer .55s .66s}
 @keyframes cheer {45%{transform:translateY(-3px) rotate(-1deg);box-shadow:0 0 14px #e8b455ab}}
}
/* 小检查用一块原地不动的触区。说明在票面旁边，iPad 不必来回看角落。 */
.step,.probe-book .prev,.probe-book .page,.probe-book .next:disabled {display:none}
.probe-book .next:enabled,.probe-book .step:not(:empty) {
 display:flex;align-items:center;justify-content:center;width:min(100%,320px);height:48px;
 font-weight:bold;font-size:16px;border-radius:14px;background:var(--tint);color:var(--accent)
}
.probe-book .next:enabled,.probe-book button.next:enabled:hover {background:var(--accent);color:var(--paper)}
.probe-book .holo,.probe-book .holo .slot {touch-action:pinch-zoom}
/* 卡顿小检查的静态对照。保留同一张版画、孔位和触区，让手指仍能沿原路线滑动。 */
dialog.no-fx::backdrop {-webkit-backdrop-filter:none;backdrop-filter:none}
.no-fx,.no-fx *,.no-fx :before,.no-fx :after {
 animation:none!important;transition:none!important;box-shadow:none!important;
 text-shadow:none!important;filter:none!important;mix-blend-mode:normal!important;
}
.no-fx .rainbow,.no-fx .shine,.no-fx main:after,.no-fx aside:after,.no-fx .pane:before,
.no-fx .pane:after,.no-fx .arrival:before,.no-fx .burst,.no-fx .strike,
.no-fx [fill="url(#light)"],.no-fx [fill="url(#pulp)"],.no-fx [fill="url(#screen)"],.no-fx [fill="url(#linen)"] {display:none}
.no-fx [mask="url(#dry)"] {mask:none}
.no-fx .holo,.no-fx .holo .slot {touch-action:pinch-zoom}
`;
