import { clamp, ease, mix, arc } from '../../motion.js';

// 抓住和扑空共用起跳。扑空后多等半拍看蝶绕回来，抓住则先松爪，等蝶飞稳才洗脸。
const spring = [
    ['watch',480], ['watchTip',320], ['watch',300], ['wiggle',210], ['coil',150],
    ['wiggle',180], ['coil',160], ['spring',120], ['swoop',630],
];
const wash = [
    ['reach',180], ['stand0',210], ['bend',120], ['haunch',125], ['hipFan',80],
    ['hipCurve',80], ['sweep',95], ['hipWrap',85], ['gather',110], ['seatFold',130],
    ['seat',140], ['lean',170], ['sit',320], ['sitRaise',150], ['sitCup',180],
    ['sitTaste',130], ['sitLick',210], ['sitTaste',135], ['sitLick',175],
    ['sitTaste',115], ['sitCup',140], ['sitRaise',160], ['sit',480],
];
export const games = {
    butterfly: [...spring, ['bat',540], ['watch',420], ['watchTip',300], ['watch',420], ...wash],
    butterflyMiss: [...spring, ['watch',320], ['watchTip',300], ['watch',360], ['watchTip',420], ['watch',530], ...wash],
    leaf: [
        ['stand0',320], ['lookHalf',260], ['look',570], ['lookHalf',250], ['stand0',180],
        ['reach',220], ['watch',420], ['swat',230], ['watch',340], ['wiggle',180], ['coil',160],
        ['spring',130], ['swoop',310], ['bat',450], ['watch',550], ['reach',200],
        ['stand0',150], ['sniff',530], ['stand0',350],
    ],
    sunspot: [
        ['watch',510], ['watchTip',270], ['watch',340], ['swat',240], ['watch',300],
        ['swat',170], ['watch',410], ['coil',190], ['spring',120], ['swoop',370],
        ['bat',510], ['watch',370], ['watchTip',320], ['watch',450], ['reach',200], ['stand0',400],
    ],
    cricket: [
        ['stand0',450], ['sniff',620], ['stand0',270], ['ear',200], ['fluff',410], ['stand1',180],
        ['fluff',350], ['stand1',290], ['stand0',290], ['blink',310], ['stand0',230],
        ['sniff',690], ['stand0',360],
    ],
};

const ramp = (t,a,b) => ease((t-a)/(b-a));
const pulse = (t,a,b) => arc(clamp((t-a)/(b-a)));
function track(t, keys) {
    for (let i=1; i<keys.length; i++) {
        const [a,x,y]=keys[i-1], [b,u,v]=keys[i];
        if (t<=b) {
            const k=ramp(t,a,b);
            return [mix(x,u,k),mix(y,v,k)];
        }
    }
    return keys.at(-1).slice(1);
}
// 仅供画稿页逐帧对比的两条固定样片。日常相遇走 hunt.js。
function butterfly(s,t,miss) {
    const leap = pulse(t,1.92,2.55);
    const wag = pulse(t,1.05,1.83)*Math.sin((t-1.05)*24);
    s.x = -12*ramp(t,.9,1.75)+45*ramp(t,1.92,2.55)-33*ramp(t,3.55,4.65)+4*wag;
    s.y = -93*leap;
    s.rot = -34*leap + 1.4*wag;
    const flight = arc(clamp((t-2.01)/.54));
    if (flight) s.ink = {from:'swoop',to:'dashAir',t:flight};
    // 只改变扇翅的速度，收翅时延续同一个拍子。
    const phase = 37*t - (miss ? 0 : 19*clamp(t-2.23,0,.95));
    const escape = miss ? 4.24 : 3.96;
    const path = [[0,-62,-170],[.74,92,-194],[1.24,142,-93],[1.81,120,-137]];
    if (miss) {
        path.push([2.24,142,-184],[2.53,157,-116]);
        if(t>=2.53 && t<3.79) {
            const a=(t-2.53)*2*Math.PI/1.26;
            path.push([t,44+113*Math.cos(a),-116-78*Math.sin(a)]);
        }
        path.push([3.79,157,-116],[4.43,69,-220]);
    } else {
        path.push([2.23,70,-171],[2.55,132,-16],[3.07,132,-16],[3.47,155,-98],[4.18,85,-217]);
    }
    const [x,y]=track(t,path);
    const loose = miss ? 1 : 1-ramp(t,2.05,2.23)+ramp(t,3.07,3.3);
    s.gaze=clamp((x-62)/55,-1,1);
    return { kind:'butterfly', x:x+loose*3*Math.sin(18*t),y:y+loose*5*Math.cos(16*t),
        angle:16*Math.cos(t*10), wing:.68+.32*Math.sin(phase), hold:1-loose,
        k:ramp(t,.12,.41)*(1-ramp(t,escape-.22,escape+.12))*(1-.32*(1-loose)) };
}
function leaf(s,t) {
    // 第一掌只拍到叶柄，叶片打着旋又飘开。第二次才压到叶子。
    const [x,y]=track(t,[[0,0,-214],[.82,133,-172],[1.42,60,-122],[2.24,108,-44],
        [2.42,103,-23],[2.94,155,-75],[3.57,134,-12],[4.13,134,-12],[5.42,161,-47]]);
    s.x=36*(ramp(t,3.26,3.57)-ramp(t,4.05,4.75));
    s.y=-42*pulse(t,3.26,3.57);
    if (s.pose==='swoop') s.ink={from:'swoop',to:'dashAir',t:pulse(t,3.34,3.57)};
    s.gaze=clamp((x-70)/65,-1,1);
    return {kind:'leaf',x,y,angle:57*Math.sin(5.7*t)+360*ramp(t,2.39,3.33)+98*ramp(t,4.1,5.3),
        k:ramp(t,.1,.4)*(1-ramp(t,4.89,5.36))};
}
function sunspot(s,t) {
    // 两次试探后光斑从爪缝漏出来，最后窜到身后，耳朵仍朝着它。
    const [x,y]=track(t,[[0,154,-30],[.74,100,-12],[1.16,107,-20],[1.38,147,-9],
        [1.77,102,-21],[2.14,146,-19],[2.88,137,-14],[3.32,137,-14],[3.8,59,-11],[4.42,-84,-39]]);
    s.x=7*pulse(t,.96,1.42)+6*pulse(t,1.53,1.95)+38*(ramp(t,2.55,2.92)-ramp(t,3.42,4.2));
    s.y=-49*pulse(t,2.55,2.92);
    if (s.pose==='swoop') s.ink={from:'swoop',to:'dashAir',t:pulse(t,2.63,2.92)};
    s.gaze=clamp((x-80)/64,-1,1);
    return {kind:'sunspot',x,y,angle:-14+13*Math.cos(t*8),
        k:ramp(t,.08,.32)*(1-ramp(t,4.08,4.45))*(1+.09*Math.sin(t*20))};
}
function cricket(s,t) {
    // 小虫先跳，猫才侧身弹开。第二跳短一些，最后凑回去闻原地。
    const x=128-61*ramp(t,1.35,1.69)+87*ramp(t,2.05,2.38)-42*ramp(t,3.21,4.03);
    const y=-9-95*pulse(t,1.35,1.69)-67*pulse(t,2.05,2.38)-10*pulse(t,3.21,3.43);
    s.x=-46*ramp(t,1.57,1.93)+24*ramp(t,2.14,2.44)+22*ramp(t,3.07,3.8);
    s.y=-54*pulse(t,1.57,1.93)-30*pulse(t,2.14,2.44);
    s.rot=9*pulse(t,1.57,1.93)-6*pulse(t,2.14,2.44);
    if (s.pose==='fluff') s.ink={from:'fluff',to:'ear',t:.8*pulse(t,1.62,1.94)+.63*pulse(t,2.21,2.47)};
    return {kind:'cricket',x,y,angle:10*Math.sin(t*12),k:ramp(t,.08,.32)*(1-ramp(t,3.31,3.75))};
}
export function game(s,name,t,{room=240, rear=240, height=280}={}) {
    const toy = name.startsWith('butterfly') ? butterfly(s,t,name==='butterflyMiss')
        : name==='leaf' ? leaf(s,t) : name==='sunspot' ? sunspot(s,t) : cricket(s,t);
    const dir=s.mirror?-1:1;
    const rise=clamp((height-158)/110);
    s.x=dir*clamp(s.x, Math.min(0,116-rear), Math.max(0,room-116));
    s.y*=rise;
    s.rot*=dir*rise;
    toy.x=dir*clamp(toy.x,16-rear,room-16);
    if (toy.hold) {
        const a=dir*s.rot*Math.PI/180;
        const h=-15-18*(s.ink?.t || 0);
        toy.x=mix(toy.x,s.x+dir*(99*Math.cos(a)-h*Math.sin(a)),toy.hold);
        toy.y=mix(toy.y,s.y+99*Math.sin(a)+h*Math.cos(a),toy.hold);
    }
    toy.y=Math.max(16-height,toy.y);
    toy.angle*=dir;
    s.moth=toy;
    s.inFlight=s.y<0 || s.pose==='spring' || s.pose==='swoop';
}
