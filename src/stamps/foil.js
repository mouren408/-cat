import { onFrame, measured } from '../probe/timing.js';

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
    const shell=surface.closest('article,dialog');
    const cacheable=typeof ResizeObserver==='function' && surface.getAnimations && shell?.getAnimations;
    let events, frame, x, y, neutral, tiltAfter=0, box, moving=false;
    let pointer, lastX, lastY;
    const invalidate = () => { box = null; };
    function bounds() {
        if (box) return box;
        const rect = surface.getBoundingClientRect();
        // 首帧可能晚到，按翻页和打开详情的实际结束时间缓存。只看票面及外壳，
        // 不扫描整页，也不等待反光膜本身的持续过渡。
        if (!rect.width || !rect.height) return null;
        // 老 WebView 缺少动画或大小通知时不沿用旧坐标，仍然只在有输入的帧测一次。
        if (cacheable && !moving) {
            const turns = [...surface.getAnimations(), ...shell.getAnimations()].filter(a =>
                a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming?.().endTime));
            if (!turns.length) box = rect;
            else {
                moving = true;
                Promise.allSettled(turns.map(a => a.finished)).then(() => { moving = false; });
            }
        }
        return rect;
    }
    const signed = v=>Math.max(-1,Math.min(1,v));
    function paint() {
        if (x===lastX && y===lastY) return;
        lastX=x;
        lastY=y;
        rainbow.style.transform=`translate3d(${x*17}%,${y*13}%,0)`;
        shine.style.transform=`translate3d(${x*23}%,${y*23}%,0)`;
    }
    function schedule() {
        if (frame) return;
        frame=onFrame(()=>{
            frame=0;
            // 同一屏刷新内只取最后一个落点，横竖屏切换和滚动先使矩形失效。
            if (pointer) {
                const {clientX,clientY}=pointer;
                pointer=null;
                const rect=bounds();
                if (!rect) return;
                x=signed((clientX-rect.left)/rect.width*2-1);
                y=signed((clientY-rect.top)/rect.height*2-1);
            }
            paint();
        });
    }
    function follow(point) {
        if (reduced.matches) return;
        tiltAfter=performance.now()+1400;
        pointer={clientX:point.clientX,clientY:point.clientY};
        schedule();
    }
    const move = measured('album', e => {
        if (!e.isPrimary) return;
        if (e.type === 'pointerdown') invalidate();
        follow(e);
    });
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
        if (Math.abs(signed(dx)-x)>.03 || Math.abs(signed(dy)-y)>.03) {
            x=signed(dx); y=signed(dy);
            schedule();
        }
    }
    function stop() {
        events?.abort();
        cancelAnimationFrame(frame);
        frame=0;
        neutral=pointer=null;
        lastX=lastY=undefined;
        invalidate();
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
        if (cacheable) {
            surface.addEventListener('pointerenter',invalidate,options);
            window.addEventListener('resize',invalidate,options);
            window.addEventListener('pageshow',invalidate,options);
            window.visualViewport?.addEventListener('resize',invalidate,options);
            window.visualViewport?.addEventListener('scroll',invalidate,options);
            surface.getRootNode().addEventListener('scroll',invalidate,{...options,capture:true});
            const resize = new ResizeObserver(measured('resize',invalidate));
            resize.observe(surface);
            resize.observe(shell);
            events.signal.addEventListener('abort',()=>resize.disconnect(),{once:true});
        }
        // 不主动弹出传感器授权窗。浏览器不给读数时直接用手指拖动。
        if (navigator.maxTouchPoints) window.addEventListener('deviceorientation',measured('album',tilt),options);
    }
    reduced.addEventListener('change',sync);
    sync();
    return {
        follow,
        // 小检查的自动扫光只替代落点，沿用手拖时的反光膜和变换，不派发页面事件。
        sweep(progress) {
            if (reduced.matches) return;
            tiltAfter=performance.now()+1400;
            pointer=null;
            x=.78*Math.sin(progress*2*Math.PI);
            y=.46*Math.sin(progress*4*Math.PI);
            paint();
        },
        release() {
            reduced.removeEventListener('change',sync);
            stop();
        },
    };
}
