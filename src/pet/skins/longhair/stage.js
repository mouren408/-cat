import { drawings } from './art.js';
import { trials } from './paths.js';

// 插件在影子根内放一份，样片里的六只猫共用一份。只给用过的姿势准备另外两套笔迹。
let originals;
export function installBook(root, lazy = false) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none';
    const book = trials.art ? drawings + trials.art : drawings;
    svg.innerHTML = '<defs>' + (lazy ? '' : book) + '</defs>';
    // 布偶只在第一次用到某个姿势时装入该组，避免酒馆每次改主题都带上万条路径。
    if (lazy) originals ??= new Map(Array.from(book.matchAll(/<g id="([^"]+)">[\s\S]*?<\/g>/g), m => [m[1], m[0]]));
    root.append(svg);
    const defs = svg.firstElementChild;
    const images = new Map(Array.from(defs.children, (node) => [node.id, node]));
    const ready = new Set();
    return (name, pen) => {
        const id = pen ? name + '-' + pen : name;
        if (!ready.has(id)) {
            if (lazy && !images.has(name)) {
                defs.insertAdjacentHTML('beforeend', originals.get(name));
                images.set(name, defs.lastElementChild);
            }
            const cat = images.get(name);
            const copy = pen ? cat.cloneNode(true) : cat;
            if (pen) {
                copy.id = id;
                for (const clip of copy.querySelectorAll('clipPath')) {
                    const area = copy.querySelector('[clip-path="url(#' + clip.id + ')"]');
                    clip.id += '-' + pen;
                    area.setAttribute('clip-path', 'url(#' + clip.id + ')');
                }
            }
            const phase = pen * 2.0944;
            copy.querySelectorAll('path').forEach((path, i) => {
                if (path.getAttribute('fill') === 'var(--eye)') {
                    path.style.transform = 'translate(var(--gaze,0px),' +
                        (name.startsWith('peek') ? '1px' : 'var(--gaze-y,0px)') + ')';
                }
                const w = path.getAttribute('stroke-width');
                if (w) {
                    const weight = Number(w);
                    path.style.strokeWidth = 'calc(' + weight.toFixed(2) + 'px + var(--edge,0px))';
                }
                if (!pen) return;
                // 同一位置的填色边和轮廓一起偏移，不改变骨架。
                const d = path.getAttribute('d').replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => {
                    const x = Number(a),
                        y = Number(b);
                    return (
                        (x + 0.73 * Math.sin(x * 0.14 + y * 0.06 + phase)).toFixed(2) +
                        ' ' +
                        (y + 0.84 * Math.cos(y * 0.13 - x * 0.07 + phase)).toFixed(2)
                    );
                });
                path.setAttribute('d', d);
            });
            if (pen) defs.append(copy);
            ready.add(id);
        }
        return '#' + id;
    };
}

const many = (n, item) => Array.from({ length: n }, (_, i) => item(i)).join('');
const confetti = ['#ffaaa4', '#97d8c0', '#ffd384', '#c6bbe8'];
export const stage = `
<style>
.rag{--coat:#fff9e9;--point:#cdb8aa;--cap:#b49785;--tip:#dfcabc;--mask:#e3cfc0;--brush:#eee0d2;--plume:#c0a899;--eye:#315c79}
.silver{--coat:#fffefc;--point:#f9faf9;--cap:#cfced0;--tip:#dddfe2;--mask:transparent;--brush:#d3d7da;--plume:#e1e3e5;--eye:#28735c}
.rag,.silver{--ink:#51372d;--pink:#ffa99f;stroke:var(--ink);fill:none;stroke-linejoin:round;stroke-linecap:round}
.studio,.cube,.toy{position:absolute;top:0;left:0;overflow:visible;pointer-events:none;user-select:none}
.cube[hidden],.toy[hidden],.rim{display:none}
:host([data-placing]) button{outline:2px dashed #ffb56c;outline-offset:4px}
:host([data-dark]) .rim,.dark .rim{display:inline;--edge:5px;stroke:#fff4e6}
@keyframes longhair-breathe {44%{transform:translateY(-0.88px)}}
@media (prefers-reduced-motion:no-preference){.studio [data-id=breath],.rag-paper canvas{animation:longhair-breathe 4.1s ease-in-out infinite}
.studio.paused [data-id=breath],:host([data-probe-paused]) .studio [data-id=breath],
:host([data-probe-paused]) .rag-paper canvas{animation-play-state:paused}}
:host([data-probe-paused]) button{pointer-events:none!important}
.toy{z-index:1;pointer-events:auto;touch-action:none;border-radius:50%;cursor:pointer}
</style>
<svg class="studio" viewBox="-120 -200 240 240" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
 <g data-id="writer" stroke-width="5">
  <g data-id="carriage">
   <g data-id="paper">
    <path fill="#fff7e2" d="M54 -87L57 -145Q57 -152 64 -152L147 -150L161 -136V-88Z"/>
    <path d="M146 -149L145 -136H160M73 -129H112M73 -117H140M73 -105H122" stroke-width="4"/>
   </g>
   <rect x="31" y="-101" width="154" height="30" rx="10" fill="#826555"/>
   <path d="M47 -89H161" stroke="#412e2a" stroke-width="10"/>
   <path d="M31 -98V-76M181 -98V-76" stroke-width="18"/>
   <path d="M31 -98V-76M181 -98V-76" stroke="#9fd8c9" stroke-width="10"/>
   <path d="M33 -91L19 -92L12 -36Q12 -32 7 -32H-8" stroke-width="12"/>
   <path d="M33 -91L19 -92L12 -36Q12 -32 7 -32H-8" stroke="#cac1b6" stroke-width="4"/>
   <circle cx="-8" cy="-32" r="11" fill="#ffcc7c"/>
  </g>
  <path fill="#ffa59e" d="M52 -74Q53 -83 66 -82L178 -81Q189 -81 190 -72L204 -19Q208 -4 190 -3L52 -4Q37 -4 39 -22Z"/>
  <path d="M44 -15H201M80 -73Q119 -60 163 -73"/>
  <g fill="#825a50"><ellipse cx="81" cy="-73" rx="16" ry="9"/><ellipse cx="162" cy="-73" rx="16" ry="9"/></g>
  <path d="M68 -55H175L184 -26H58Z" fill="#956959"/>
  <g fill="#fff3d8" stroke-width="3">${many(15, (i) => '<circle cx="' + (70 + (i % 5) * 24 + (i >= 5 && i < 10 ? 6 : 0)) + '" cy="' + (-53 + Math.floor(i / 5) * 12) + '" r="6.5"/>')}</g>
  <path d="M100 -18H144" stroke="#fff2d1" stroke-width="7"/>
  <g data-id="ding" transform="translate(194 -142) rotate(15)">
    <circle cy="9" r="6" fill="#ef966b"/>
    <path fill="#ffcf74" d="M-16 7Q-10 1 -10 -5C-10 -22 11 -22 11 -5Q11 1 17 7Q0 11 -16 7Z"/>
    <path d="M-19 -8L-25 -16M19 -10L23 -19M23 -2L32 -4" stroke="#dc8950"/>
  </g>
 </g>
 <g data-id="press" stroke-width="5">
  <g data-id="card">
   <path d="M-158 -42L-157 -125L-142 -140H-73V-42Z" fill="#a0ddbe"/>
   <g fill="#73514a" stroke="none" data-id="holes">${many(12, (i) => '<circle cx="' + (-144 + (i % 4) * 19) + '" cy="' + (-118 + Math.floor(i / 4) * 18) + '" r="6"/>')}</g>
  </g>
  <path d="M-164 -59H126Q136 -58 136 -45V-13Q136 -3 125 -3H-156Q-169 -3 -169 -14V-50Q-169 -59 -164 -59Z" fill="#fff0d3"/>
  <path d="M-149 -39H-83M-145 -25H-104" stroke-width="7"/>
  <rect x="-57" y="-38" width="175" height="26" rx="9" fill="#bae4d8"/>
  <path d="M-38 -23H-22M0 -23H18M50 -23H62M88 -23H101" stroke-width="10" stroke="#f9c082"/>
  <rect data-id="beam" x="-72" y="-72" width="219" height="23" rx="11" fill="#ffa59f"/>
  <g data-id="bits" stroke-width="2">${many(6, (i) => '<circle r="6" fill="' + confetti[i % 4] + '"/>')}</g>
 </g>
 <g data-id="print" stroke="none" fill="#c17865">
  <path d="M-16 4Q-6 -16 5 -9C12 -6 23 8 15 14Q10 18 0 14C-11 21 -24 17 -16 4Z"/>
  <ellipse cx="-19" cy="-7" rx="5" ry="7"/><ellipse cx="-7" cy="-17" rx="5" ry="7"/><ellipse cx="7" cy="-17" rx="5" ry="7"/><ellipse cx="19" cy="-7" rx="5" ry="7"/>
 </g>
 <g data-id="skin"><g data-id="breath"><use class="rim"/><use data-id="figure"/><use data-id="between"/><g data-id="layer" style="display:none"/></g></g>
 <g data-id="ball" stroke-width="4.6">
   <circle r="41" fill="#ffa59b"/>
   <path d="M-37 -15Q0 -6 27 29M-25 -30Q9 -19 37 12M-34 23Q-29 7 -11 -2M-20 34Q-16 19 3 9M-7 -23L10 -38"/>
 </g>
 <g data-id="moth" stroke-width="2.6">
  <g data-id="butterfly" fill="#ffa781" stroke-width="2.9">
   <g data-id="flutter">
    <path d="M0 4C-33 1 -23 -29 -9 -17Q-3 -13 0 -3Q5 -17 14 -18C29 -20 26 0 0 4Z"/>
    <path d="M0 1Q-17 -4 -15 9C-13 17 -4 12 0 5C7 17 17 14 15 6Q14 -1 0 1Z" fill="#ffd17e"/>
    <path d="M-16 -10L-13 -8M15 -10L12 -8" stroke="#fff5cf" stroke-width="4"/>
   </g>
   <path d="M-4 -10L0 -5L5 -10M0 -5V7" fill="none"/>
  </g>
  <g data-id="leaf" fill="#e5a75d">
   <path d="M-17 5Q-10 -14 21 -9Q11 15 -17 5Z"/>
   <path d="M-24 10L7 -3M-9 4L-6 -3" fill="none"/>
  </g>
  <g data-id="sunspot" stroke="none">
   <ellipse rx="21" ry="12" fill="#ffcd4e" opacity=".33"/>
   <ellipse rx="14" ry="8" fill="#fff9ba" stroke="#f1ab43" stroke-width="2.4"/>
   <path d="M-8 -2L-3 -3" stroke="#fff" stroke-width="3"/>
  </g>
  <g data-id="cricket" fill="#a7bd7c">
   <path d="M-8 4Q-10 -8 -2 -6Q6 -6 13 1Q4 7 -8 4Z"/>
   <path d="M-7 -3L-14 -11M-4 -4L-7 -14M-2 5L5 -5L12 8" fill="none"/>
   <circle cx="-5" cy="-1" r=".6"/>
  </g>
  <g data-id="wings" fill="#ffd589">
   <path d="M0 1Q-14 -2 -10 -10Q-3 -12 0 -2Q3 -12 10 -10Q14 -2 0 1Z"/>
   <path d="M0 -2V4"/>
  </g>
 </g>
 <circle data-id="dot" fill="#fc544d" stroke="#fff7e4" stroke-width="3" r="10"/>
</svg>
<canvas hidden class="cube"></canvas><span hidden class="toy"></span>`;
