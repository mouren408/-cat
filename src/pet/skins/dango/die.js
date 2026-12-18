import { EDGE, R, halfCore, mod, clamp } from '../../motion.js';

const PI = Math.PI,
    PITCH = 31,
    HALF = EDGE / 2;

// 从 2D 骰子拆出的正交投影，只重绘骰子周围的一小块透明画布。
export function createDie(canvas, flat = false) {
    const ctx = canvas.getContext('2d');
    let dark = false;
    function rect(w, h, r) {
        ctx.beginPath();
        ctx.roundRect(-w, -h, 2 * w, 2 * h, r);
    }
    function fill(color) {
        ctx.fillStyle = color;
        ctx.fill();
    }
    function line(color, width) {
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.stroke();
    }
    function dot(x, y, r, color) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 2 * PI);
        fill(color);
    }
    function wash(x, y, a, b) {
        const g = ctx.createLinearGradient(x, y, -x, -y);
        g.addColorStop(0, a);
        g.addColorStop(1, b);
        return g;
    }

    // 侧面渐渐翻成正面。每个点的中心和短轴都按所在面的法向投影。
    function pips(face, span, offset, lx, ly) {
        if (span < 0.022) return;
        const radius = face.n === 1 ? 16.6 : 12.2;
        ctx.save();
        ctx.translate(offset, 0);
        ctx.scale(span, 1);
        const shade = flat ? '#ff949a' : wash(lx * radius, ly * radius, '#ffb7b3', '#ec7688');
        for (const i of face.dots) {
            const x = ((i % 3) - 1) * PITCH,
                y = (Math.floor(i / 3) - 1) * PITCH;
            if (flat) {
                dot(x, y, radius, shade);
                continue;
            }
            dot(x - lx * 0.9, y - ly * 0.9, radius + 1.5, dark ? '#87787c' : '#fffdf2');
            dot(x, y, radius, dark ? '#271f29' : '#a25053');
            dot(x - lx * 1.05, y - ly * 1.05, radius - 2.1, shade);
            dot(x + lx * radius * 0.37, y + ly * radius * 0.37, radius * 0.193, '#ffded3');
        }
        ctx.restore();
    }
    function cube(p) {
        const turn = Math.floor(p.phase),
            r = ((p.phase - turn) * PI) / 2;
        const c = Math.cos(r),
            s = Math.sin(r),
            w = halfCore(p.phase) + R;
        const a = Math.cos(p.angle),
            b = Math.sin(p.angle);
        const lx = -0.55 * a - 0.835 * b,
            ly = 0.55 * b - 0.835 * a;
        const ink = dark ? '#d8bdac' : '#674137';
        // 圆角半径含外轮廓的半笔宽，静止和翻到棱上时都与接触判定一致。
        rect(w - 2.3, HALF - 2.3, R - 2.3);
        if (flat) {
            fill('#fff6e4');
            line('#51372d', 5);
            if (Math.min(c, s) > .13) {
                const seam = (s - c) * HALF;
                ctx.beginPath();
                ctx.moveTo(seam,-HALF+4);
                ctx.lineTo(seam,HALF-4);
                line('#a16b54', 3.5);
            }
            pips(p.roll[mod(turn, 4)], c, HALF * s, lx, ly);
            pips(p.roll[mod(turn + 1, 4)], s, -HALF * c, lx, ly);
            return;
        }
        ctx.save();
        ctx.clip();
        fill(dark ? '#373440' : '#e5b995');
        ctx.translate(lx * 4, ly * 4);
        rect(w - 3, HALF - 3, R - 2);
        fill(wash(lx * 65, ly * 65, dark ? '#665d68' : '#fffef3', dark ? '#393844' : '#fff0d3'));
        ctx.clip();
        // 两个面共用一条圆棱，迎光面提亮，背光面保留一层薄阴影。
        const edge = (s - c) * HALF,
            fade = Math.min(1, 6 * s, 6 * c),
            width = 6 * fade;
        if (width > 0.01) {
            const g = ctx.createLinearGradient(edge - width, 0, edge + width, 0);
            const shade = (k, light) => 'rgba(85,47,47,' + clamp((1 - k) * 0.36 - light * 0.16, 0, 0.36) + ')';
            const left = shade(s, -c * lx),
                right = shade(c, s * lx);
            g.addColorStop(0, left);
            g.addColorStop(0.29, left);
            g.addColorStop(0.5, dark ? '#a3999a' : '#fffef2');
            g.addColorStop(0.72, right);
            g.addColorStop(1, right);
            ctx.globalAlpha = fade;
            ctx.fillStyle = g;
            ctx.fillRect(-w, -HALF, 2 * w, 2 * HALF);
            ctx.globalAlpha = 1;
            ctx.fillStyle = dark ? '#211e2777' : '#b47a4e77';
            ctx.fillRect(edge + width * 0.34, -HALF, 1.8 * fade, 2 * HALF);
        }
        rect(w - 6, HALF - 6, R - 4);
        line(wash(lx * 61, ly * 61, dark ? '#ffffff66' : '#ffffff', '#ffffff00'), 3.8);
        pips(p.roll[mod(turn, 4)], c, HALF * s, lx, ly);
        pips(p.roll[mod(turn + 1, 4)], s, -HALF * c, lx, ly);
        ctx.restore();
        rect(w - 2.3, HALF - 2.3, R - 2.3);
        if (p.glow) fill('rgba(255,241,175,' + p.glow * 0.42 + ')');
        line(ink, 4.6);
    }
    function cast(p) {
        ctx.save();
        ctx.translate(p.x + 4 + p.z * 0.3, p.y + 8 + p.z * 0.56);
        ctx.rotate(p.angle);
        const w = halfCore(p.phase) + R - 2;
        for (let i = 0; i < 4; i++) {
            rect(w + i * 2, HALF - 2 + i * 2, R + i * 2);
            ctx.globalAlpha = (dark ? 0.16 : 0.09) / (1 + p.z * 0.14) / (1 + i * 0.68);
            fill(dark ? '#0b1118' : '#402d2a');
        }
        ctx.restore();
    }

    return function draw(p, track, scale, opacity, isDark) {
        dark = isDark;
        const edge = track.edge,
            side = edge * 2;
        // 手机下的小点只占几像素，低倍率预览也用两倍采样，画布只覆盖骰子。
        const pixels = Math.ceil(side * clamp(devicePixelRatio * (window.visualViewport?.scale || 1), 2, 4));
        if (canvas.width !== pixels) {
            canvas.width = canvas.height = pixels;
        }
        canvas.style.width = canvas.style.height = side + 'px';
        const y = p.ground - edge * 0.5;
        canvas.style.transform = 'translate3d(' + (p.x - edge) + 'px,' + (y - edge) + 'px,0)';
        canvas.style.opacity = opacity;
        const unit = pixels / (EDGE * 2);
        ctx.setTransform(unit, 0, 0, unit, pixels / 2, pixels / 2);
        ctx.clearRect(-EDGE, -EDGE, 2 * EDGE, 2 * EDGE);
        ctx.save();
        ctx.translate(0, HALF * (1 - scale));
        ctx.scale(scale, scale);
        if (!flat) cast({ ...p, x: 0, y: 0 });
        ctx.translate(0, -p.z);
        ctx.scale(1 - p.press, 1 + p.press * 0.36);
        ctx.rotate(p.angle);
        cube(p);
        ctx.restore();
    };
}
