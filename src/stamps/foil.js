// 两张反光膜平移，纸纹、画和孔线不重绘。空位保留哑光底版。
export function film(sheet, data) {
    if (sheet.finish!=='holo') return '';
    const tiles = data && sheet.ids.flatMap((id,i)=>data[id] ?
        [`linear-gradient(white,white) ${i%2*100}% ${i<2?0:100}% / 50% 50% no-repeat`] : []);
    if (tiles?.length===0) return '';
    const mask = tiles && tiles.length<4 ? `style="-webkit-mask:${tiles};mask:${tiles}"` : '';
    return `<div class="rainbow" aria-hidden="true" ${mask}><i></i></div>
            <div class="shine" aria-hidden="true" ${mask}><i></i></div>`;
}

// 只跟踪最上层的票面。切版、合册、切换减少动态时释放事件和待处理的帧。
export function reflect(surface) {
    const rainbow=surface?.querySelector('.rainbow i');
    if (!rainbow) return;
    const shine=surface.querySelector('.shine i');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let events, frame, x, y, neutral, tiltAfter=0;
    const signed = v=>Math.max(-1,Math.min(1,v));
    function aim(u,v) {
        x=signed(u); y=signed(v);
        if (frame) return;
        frame=requestAnimationFrame(()=>{
            frame=0;
            rainbow.style.transform=`translate3d(${x*17}%,${y*13}%,0)`;
            shine.style.transform=`translate3d(${x*23}%,${y*23}%,0)`;
        });
    }
    function move(e) {
        if (!e.isPrimary) return;
        tiltAfter=performance.now()+1400;
        const bounds=surface.getBoundingClientRect();
        aim((e.clientX-bounds.left)/bounds.width*2-1,(e.clientY-bounds.top)/bounds.height*2-1);
    }
    function tilt({gamma,beta}) {
        if (!Number.isFinite(gamma)||!Number.isFinite(beta)||document.hidden||performance.now()<tiltAfter) return;
        const a=screen.orientation?.angle || 0;
        if (neutral?.a!==a) {
            neutral={gamma,beta,a};
            return;
        }
        // 半度内的噪声忽略，读数只在当前版打开时有效。
        const u=Math.round((gamma-neutral.gamma)*2)/44;
        const v=Math.round(((beta-neutral.beta+540)%360-180)*2)/44;
        const angle=a*Math.PI/180;
        const dx=u*Math.cos(angle)+v*Math.sin(angle);
        const dy=v*Math.cos(angle)-u*Math.sin(angle);
        if (Math.abs(signed(dx)-x)>.03 || Math.abs(signed(dy)-y)>.03) aim(dx,dy);
    }
    function stop() {
        events?.abort();
        cancelAnimationFrame(frame);
        frame=0;
        neutral=null;
        x=y=0;
    }
    function sync() {
        stop();
        if (reduced.matches) {
            rainbow.style.transform=shine.style.transform='';
            return;
        }
        events=new AbortController();
        const options={signal:events.signal,passive:true};
        surface.addEventListener('pointermove',move,options);
        surface.addEventListener('pointerdown',move,options);
        // 不主动弹出传感器授权窗。浏览器不给读数时直接用手指拖动。
        if (navigator.maxTouchPoints) window.addEventListener('deviceorientation',tilt,options);
    }
    reduced.addEventListener('change',sync);
    sync();
    return ()=>{
        reduced.removeEventListener('change',sync);
        stop();
    };
}
