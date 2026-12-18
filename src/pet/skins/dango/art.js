// 共用脚底原点，主体宽约 220 单位。图层只在初始化时创建。
export const drawing = `<style>
:host{--shade:#713e2638}
:host([data-dark]){--shade:#0c05166b}
svg,canvas{position:absolute;left:0;top:0;pointer-events:none;overflow:visible}
:host{--pet-edge:#51263a33}
:host([data-dark]){--pet-edge:#ffe2bd80}
.pet-edge{fill:none;stroke:var(--pet-edge);stroke-width:10}
[hidden]{display:none}
:host([data-placing]) button{outline:2px dashed #ffb56c;outline-offset:4px}
.watching [data-id=eyes]{transform-box:fill-box;transform-origin:center}
/* 让合成层缩放整幅静止图，脚底支点为视框高度的 316 / 338。 */
:host(:not([data-placing])) svg:is(.watching,.asleep){transform-box:border-box;transform-origin:50% 93.491%;animation:breathe 2.95s ease-in-out infinite}
.asleep [data-id=sign]{opacity:0}
@keyframes breathe{0%,100%{transform:scale(1,.977)}50%{transform:scale(.992,1.023)}}
</style>
<canvas hidden aria-hidden="true"></canvas>
<svg viewBox="-110 -316 220 338" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="#674137" stroke-width="4.5" aria-hidden="true">
<defs>
 <linearGradient id="coat" x1=".15" y1="0" x2=".45" y2="1"><stop stop-color="#ffd994"/><stop offset=".46" stop-color="#ffc174"/><stop offset=".86" stop-color="#ffad5d"/><stop offset="1" stop-color="#f39a4f"/></linearGradient>
 <linearGradient id="vanilla" x1=".3" y1="0" x2=".5" y2="1"><stop stop-color="#fffef1"/><stop offset="1" stop-color="#ffedcf"/></linearGradient>
 <linearGradient id="mint" x1="0" y1="0" x2=".4" y2="1"><stop stop-color="#c2efd2"/><stop offset="1" stop-color="#70ccae"/></linearGradient>
 <linearGradient id="pink" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffc2b2"/><stop offset="1" stop-color="#f68e91"/></linearGradient>
 <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff2c0"/><stop offset="1" stop-color="#efab5c"/></linearGradient>
 <radialGradient id="rouge"><stop stop-color="#ff8079"/><stop offset="1" stop-color="#ff978b" stop-opacity="0"/></radialGradient>
 <g id="fringe" fill="#ea8039" stroke="none">
  <path d="M-32 4Q-19 29 -16 20Q-14 16 -18 2ZM-10 1Q-7 31 1 28Q7 26 9 1ZM16 2Q14 22 18 22Q24 23 31 5Z"/>
  <path d="M-48 18l-5 4M-41 14h.1" stroke="#ffebae" stroke-width="5"/>
 </g>
 <g id="chin" stroke="none">
  <path d="M-86 -25C-64 -36 -40 -21 -18 -37Q-1 -49 15 -38C39 -20 66 -36 86 -24C83 1 48 0 0 0C-53 0 -81 -6 -86 -25Z" fill="url(#vanilla)"/>
  <path d="M-77 -13Q-35 0 19 -7Q72 -10 83 -30Q86 -3 31 -1Q-50 5 -77 -13Z" fill="#d68343" opacity=".19"/>
 </g>
 <!-- 底边为共同支点，耳形与身形画在同一个轮廓里。 -->
 <path id="loafLine" d="M-91 -25Q-91 -42 -78 -55C-78 -69 -82 -100 -70 -99Q-60 -99 -40 -81Q-9 -90 31 -82C43 -96 61 -105 66 -96Q72 -85 70 -66C81 -52 91 -51 93 -29C96 -2 57 0 7 0C-49 1 -93 -1 -91 -25Z"/>
 <g id="loaf">
   <use href="#loafLine" fill="url(#coat)"/>
   <path d="M-69 -62Q-74 -89 -67 -88L-50 -75ZM40 -76Q56 -90 59 -87L62 -64Z" fill="#ff9985" stroke="none"/>
   <use href="#fringe" transform="translate(-5 -86) scale(1 .8)"/>
   <use href="#chin" transform="scale(1.06 .83)"/>
   <path d="M-84 -42Q-63 -40 -68 -35L-89 -33ZM86 -44Q65 -42 69 -37L91 -35Z" fill="#eb873c" stroke="none"/>
   <use href="#loafLine"/>
 </g>
 <path id="roundLine" d="M-79 -67Q-78 -88 -67 -103Q-71 -149 -56 -147Q-49 -148 -31 -129Q-3 -138 26 -130C41 -145 54 -154 60 -141Q66 -131 64 -105Q78 -92 80 -69C89 -12 65 -1 6 0C-60 2 -92 -10 -79 -67Z"/>
 <g id="round">
   <use href="#roundLine" fill="url(#coat)"/>
   <path d="M-58 -107Q-62 -140 -54 -136L-39 -119ZM35 -119Q50 -140 53 -135L55 -106Z" fill="#ff9a89" stroke="none"/>
   <use href="#fringe" transform="translate(-3 -133)"/>
   <path d="M-75 -77Q-54 -74 -63 -68L-78 -66ZM-78 -60Q-60 -58 -63 -53L-79 -49ZM78 -76Q56 -73 62 -68L80 -65ZM79 -60Q59 -58 65 -52L80 -50Z" fill="#e9803a" stroke="none"/>
   <use href="#chin" transform="scale(.935 1.36)"/>
   <use href="#roundLine"/>
 </g>
 <path id="dropLine" d="M-76 -50Q-72 -84 -61 -107C-65 -119 -66 -163 -51 -161L-28 -142Q-4 -147 22 -142Q54 -173 56 -148L58 -109C72 -80 84 -44 73 -26C65 -8 38 0 5 0C-43 0 -82 -12 -76 -50Z"/>
 <g id="drop">
   <use href="#dropLine" fill="url(#coat)"/>
   <path d="M-53 -117L-54 -149L-36 -133ZM31 -133L48 -148L50 -116Z" fill="#fb9a83" stroke="none"/>
   <use href="#fringe" transform="translate(-3 -144) scale(.9)"/>
   <path d="M-50 -11Q-81 -24 -67 -42C-27 -44 -21 -63 2 -61Q21 -62 34 -49Q49 -41 75 -43C73 -6 21 14 -50 -11" fill="url(#vanilla)" stroke="none"/>
   <path d="M-68 -80Q-46 -77 -51 -72L-70 -68ZM69 -80Q48 -77 51 -71L73 -67Z" fill="#ed8338" stroke="none"/>
   <path d="M-64 -20Q13 6 71 -31Q65 -1 5 -1Q-41 -2 -64 -20" fill="#e5a16b" opacity=".42" stroke="none"/>
   <use href="#dropLine"/>
 </g>
 <path id="panicLine" d="M-82 -48Q-82 -72 -70 -87Q-108 -108 -86 -115Q-73 -119 -41 -109Q-10 -125 34 -110Q75 -127 88 -114Q97 -105 70 -88Q83 -73 82 -51C90 -8 54 1 2 0C-39 1 -88 -2 -82 -48Z"/>
 <g id="panic">
   <use href="#panicLine" fill="url(#coat)"/>
   <path d="M-83 -107L-57 -103L-67 -94ZM53 -102L81 -110L68 -94Z" fill="#fc9183" stroke="none"/>
   <use href="#fringe" transform="translate(-4 -118) scale(.96 .85)"/>
   <path d="M-80 -62Q-56 -60 -61 -55L-82 -52ZM80 -62Q54 -60 60 -55L80 -52Z" fill="#ed8138" stroke="none"/>
   <use href="#chin" transform="scale(.96 1.13)"/>
   <use href="#panicLine"/>
 </g>
 <path id="squashLine" d="M-94 -26Q-92 -40 -78 -46Q-99 -75 -77 -75L-44 -65Q-2 -77 38 -66Q75 -86 79 -73Q83 -61 76 -48Q94 -38 95 -24Q101 1 6 0Q-99 2 -94 -26Z"/>
 <g id="squash">
   <use href="#squashLine" fill="url(#coat)"/>
   <path d="M-76 -67L-57 -61L-70 -55ZM52 -61L73 -68L69 -54Z" fill="#ff9b83" stroke="none"/>
   <use href="#fringe" transform="translate(-4 -70) scale(1 .54)"/>
   <use href="#chin" transform="scale(1.09 .74)"/>
   <use href="#squashLine"/>
 </g>
 <g id="tail">
  <path class="pet-edge" d="M0 -34C-16 -30 -22 -52 -5 -58C25 -70 50 -40 36 -14Q22 11 -9 10"/>
  <path d="M-9 10C-28 -14 4 -14 8 -23C11 -29 7 -36 0 -34C-16 -30 -22 -52 -5 -58C25 -70 50 -40 36 -14Q22 11 -9 10Z" fill="url(#coat)"/>
  <path d="M19 -20Q32 -17 33 -9L27 -3Q23 -13 14 -14ZM6 -12Q21 -4 17 3L8 6Q9 -4 -3 -7Z" fill="#e87d39" stroke="none"/>
  <path d="M6 -35Q2 -38 -4 -35Q-15 -33 -14 -47Q-5 -64 23 -53Q12 -50 13 -40L6 -43Z" fill="url(#vanilla)" stroke="none"/>
 </g>
 <g id="kerchief">
   <path d="M0 1Q27 -2 48 -17L50 -4Q23 14 3 11Z" fill="url(#mint)" stroke-width="3"/>
   <path d="M42 -7Q57 -5 62 6Q56 7 53 5L55 13Q41 9 39 -3Z" fill="url(#mint)" stroke-width="3"/>
   <path d="M20 4Q37 -5 43 -10Q49 2 39 20Q26 16 20 4Z" fill="url(#mint)" stroke-width="3"/>
   <path d="M31 6L36 10L41 4" stroke="#efffe8" stroke-width="3"/>
   <circle cx="43" cy="-6" r="7" stroke-width="3" fill="#a7e9cf"/>
 </g>
 <g id="mitten">
  <path d="M-19 -1C-19 -21 19 -22 19 -1C20 17 -17 21 -19 -1Z" fill="url(#vanilla)"/>
  <path d="M-16 2Q-4 17 16 1Q13 12 1 13Q-10 15 -16 2" fill="#edc493" stroke="none"/>
  <path d="M-8 12V6M2 14V7" stroke-width="3.1" stroke="#b87855"/>
 </g>
 <g id="pupil" stroke="none">
   <ellipse rx="10.8" ry="12.5" fill="#462931"/>
   <circle cx="-3.2" cy="-4" r="4.25" fill="#fffffb"/>
   <ellipse cy="6.2" cx="3.6" rx="2.5" ry="1.9" fill="#d09378"/>
 </g>
 <g id="cheek" stroke="none">
   <ellipse rx="20.5" ry="12.5" fill="url(#rouge)"/>
   <path d="M-7 2L-4 -2M2 3L5 -1" stroke="#fff0c3" stroke-width="3"/>
 </g>
 <g id="question">
   <path d="M-16 -24C-15 -47 21 -44 16 -23C14 -15 1 -15 1 -3" stroke-width="16"/>
   <path d="M-16 -24C-15 -47 21 -44 16 -23C14 -15 1 -15 1 -3" stroke="#ffb661" stroke-width="8"/>
   <circle cx="1" cy="13" r="6.8" fill="#ffb661" stroke-width="3.7"/>
 </g>
 <g id="bang">
   <path d="M-5 -6L-11 -40Q-11 -49 -1 -49Q10 -50 9 -40L5 -6Q0 0 -5 -6Z" fill="url(#pink)"/>
   <circle cy="12" r="7" fill="#ff9688"/>
 </g>
 <g id="bubble">
   <path d="M0 0C-8 -15 -42 -4 -43 -32C-44 -60 -4 -60 -7 -29Q-10 -12 0 0Z" fill="#bce7ee" fill-opacity=".72" stroke="#6996aa" stroke-width="3"/>
   <path d="M-34 -34Q-32 -43 -24 -43M-34 -26L-33 -25" stroke="white" stroke-width="5"/>
 </g>
 <g id="burst" stroke="#69a7bb" stroke-width="4.6">
   <path d="M-18 -4L-27 -7M-5 -17L-8 -28M11 -13L17 -20M-15 10L-21 15"/>
   <circle cx="21" cy="5" r="3.5" fill="#beeced" stroke-width="2"/>
 </g>
 <g id="bell">
    <path d="M-19 3Q-11 -5 -13 -16Q-12 -29 0 -29Q12 -29 14 -14Q12 -5 19 3Z" fill="url(#gold)"/>
    <circle cy="8" r="5" fill="#ff965c"/><path d="M-7 -14L-6 -18" stroke="white"/>
    <path d="M-22 -20L-29 -25M19 -22L25 -28M0 -38V-45" stroke="#e58c44" stroke-width="5.5"/>
 </g>
 <!-- 转身露出虎纹后脑和领巾结。翻肚皮时脸侧向左，四个肉垫另画。 -->
 <path id="backLine" d="M-80 -52Q-79 -85 -62 -98Q-66 -145 -52 -143L-25 -123Q1 -130 29 -122Q63 -158 62 -131L63 -99C100 -45 82 -1 24 0C-39 4 -85 0 -80 -52Z"/>
 <g id="back">
  <use href="#backLine" fill="url(#coat)"/>
  <use href="#fringe" transform="translate(1 -124)"/>
  <path fill="#ed803a" stroke="none" d="M-78 -67Q-39 -64 -42 -59Q-46 -52 -80 -53ZM78 -68Q42 -66 43 -61Q45 -54 80 -54ZM-23 -3Q-17 -31 -10 -23L-8 -1ZM6 -1Q12 -37 18 -21L19 -1Z"/>
  <path d="M-72 -84Q0 -62 71 -84L76 -71Q0 -47 -76 -71Z" fill="url(#mint)" stroke-width="3.5"/>
  <path d="M0 -67Q-26 -88 -27 -63L-24 -53L-2 -61L16 -48L24 -58Q28 -77 0 -67Z" fill="url(#mint)" stroke-width="3.5"/>
  <circle cy="-64" r="8" fill="#bcf4d6" stroke-width="3"/>
 </g>
 <path id="bellyLine" d="M-87 -36Q-102 -60 -93 -86L-101 -114Q-100 -126 -73 -113Q-50 -134 -24 -129Q-4 -150 1 -136L3 -111C48 -119 93 -96 95 -58Q102 -2 45 0C-13 2 -68 3 -87 -36Z"/>
 <g id="belly">
  <use href="#bellyLine" fill="url(#coat)"/>
  <path d="M-93 -111L-82 -106L-90 -97ZM-17 -124L-6 -131L-6 -118" fill="#ff978a" stroke="none"/>
  <use href="#fringe" transform="translate(-60 -120) rotate(-26) scale(.79)"/>
  <path d="M-82 -47Q-79 -70 -48 -68C-29 -79 -19 -89 3 -85Q42 -102 72 -73C106 -26 64 -5 27 -6Q-67 2 -82 -47" fill="url(#vanilla)" stroke="none"/>
  <path d="M-48 -12Q-7 -27 4 -89L16 -82Q5 -26 -34 -9Z" fill="url(#mint)" stroke-width="3.2"/>
  <path d="M37 -47q5 5 9 0" stroke="#e89b80" stroke-width="3"/>
 </g>
 <g id="padFoot">
  <use href="#mitten"/>
  <use href="#pad" transform="scale(.48)" fill="#fb9798"/>
 </g>
 <g id="grump" stroke-width="6">
  <path d="M-20 -6Q-4 -4 -6 -22M7 -21Q5 -5 21 -7M20 6Q5 4 7 21M-6 21Q-4 5 -20 6" stroke="#ffe6cd" stroke-width="11"/>
  <path d="M-20 -6Q-4 -4 -6 -22M7 -21Q5 -5 21 -7M20 6Q5 4 7 21M-6 21Q-4 5 -20 6" stroke="#e15c56"/>
 </g>
 <g id="sweat">
   <path d="M-1 -31C0 -26 -19 -7 -14 4C-8 20 16 17 15 2Q14 -11 -1 -31Z" fill="#8cddee" stroke-width="3.5"/>
   <path d="M-7 -3Q-9 3 -5 5" stroke="#e6ffff" stroke-width="4.5"/>
 </g>
<!-- 睡着时侧身团起来，后背从右耳后鼓出，尾尖叠在下巴前。 -->
<path id="napLine" d="M-90 -46Q-88 -70 -75 -83C-76 -101 -76 -126 -66 -125Q-55 -125 -35 -108Q-8 -117 20 -109Q48 -132 52 -120L58 -96C82 -92 99 -72 100 -47C103 -9 75 0 21 0C-39 0 -95 -1 -90 -46Z"/>
<g id="nap">
 <use href="#napLine" fill="url(#coat)"/>
 <path d="M-66 -88Q-69 -114 -63 -113L-46 -101ZM30 -103L45 -113L49 -89Z" fill="#ff9e93" stroke="none"/>
 <use href="#fringe" transform="translate(-9 -112) scale(.98 .83)"/>
 <path d="M65 -91C78 -65 78 -39 68 -27Q98 -23 98 -50Q95 -80 65 -91" fill="#e69544" opacity=".37" stroke="none"/>
 <path d="M-87 -60Q-59 -58 -69 -52L-88 -50ZM-88 -44Q-68 -46 -71 -39L-87 -35ZM68 -60Q42 -57 49 -51L72 -51Z" fill="#eb873c" stroke="none"/>
 <use href="#chin" transform="translate(-6 0) scale(.95 1.06)"/>
 <use href="#napLine"/>
</g>
<g id="wrap">
 <path d="M100 -47C108 -6 74 2 25 3C1 3 -6 -1 -5 -14C-4 -33 31 -22 58 -31C74 -36 71 -52 85 -56Q96 -58 100 -47Z" fill="url(#coat)"/>
 <path d="M42 -26Q58 -21 54 -1L65 -3Q66 -22 54 -29ZM67 -36Q84 -34 87 -12L94 -19Q90 -38 73 -44Z" fill="#eb853d" stroke="none"/>
 <path d="M24 -22Q8 -14 20 1C4 1 -5 -3 -3 -15Q1 -25 24 -22Z" stroke="none" fill="url(#vanilla)"/>
 <path d="M12 -14L7 -13" stroke="#fffdf1"/>
</g>
<g id="flower">
 <path fill="url(#pink)" d="M-9 -14C-10 -40 17 -37 11 -13C35 -27 41 2 17 3C37 24 8 33 1 14C-9 36 -32 17 -16 3C-44 -3 -25 -27 -9 -14Z"/>
 <circle cy="-3" r="8" fill="url(#gold)"/>
</g>
<g id="dash">
 <path d="M3 -16H41M-11 3H29M15 22H39" stroke="#ffe9b4" stroke-width="10"/>
 <path d="M3 -16H41M-11 3H29M15 22H39" stroke="#cb7041" stroke-width="4.5"/>
</g>
<g id="smoke" fill="url(#vanilla)" stroke-width="3">
 <path d="M-79 0Q-118 6 -112 -14Q-117 -28 -103 -29Q-88 -43 -86 -24L-71 -7M70 -4Q77 -25 93 -24Q100 -34 108 -24Q128 -7 103 -3Z"/>
 <circle cx="100" cy="-42" r="5"/><circle cx="-89" cy="-47" r="5"/>
</g>
<g id="yarn">
 <circle r="54" fill="url(#pink)"/>
 <g stroke-width="3.5">
 <path d="M-47 24Q-4 -23 44 -28M-38 36Q0 -8 52 -16M-27 46Q12 2 54 -3M-15 51Q10 17 51 10"/>
 <path d="M-45 -29Q-43 -3 -36 11M-32 -42Q-33 -17 -24 4M-18 -49Q-21 -21 -14 -3M-17 -31Q8 -48 22 -48M-16 -16Q6 -35 38 -37M1 32L33 41M12 21L46 27"/>
 </g>
 <path d="M-33 19Q-9 -7 27 -17M-25 -33L-24 -24" stroke="#ffe9cf" stroke-width="5"/>
 <circle r="54"/>
</g>
<g id="pad" fill="#d77872" stroke="none">
 <path d="M-18 9C-19 2 -12 1 -8 -6Q0 -14 8 -6C14 0 22 5 18 13C13 21 5 15 0 15C-7 15 -16 23 -18 9Z"/>
 <ellipse cx="-21" cy="-7" rx="5" ry="7" transform="rotate(-24 -21 -7)"/><ellipse cx="-8" cy="-18" rx="5.8" ry="7.5"/><ellipse cx="8" cy="-18" rx="5.8" ry="7.5"/><ellipse cx="21" cy="-7" rx="5" ry="7" transform="rotate(24 21 -7)"/>
</g>
<g id="rollEnd">
 <rect x="-119" y="-13" width="238" height="26" rx="12" fill="url(#gold)"/>
 <rect x="-104" y="-16" width="208" height="33" rx="12" fill="url(#vanilla)"/>
 <path d="M-98 8H91Q97 8 96 0" stroke="#dfa46e" stroke-width="6"/>
 <path d="M-96 -6V1M96 -6V1" stroke="#d78263" stroke-width="3.2"/>
 <path d="M-94 -7H72" stroke="#fff"/>
 <path d="M-87 -13V13M86 -13V13" stroke="#ed9291" stroke-width="6"/>
</g>
<g id="feather">
 <path d="M0 0L-7 -23L8 -32L11 -16Z" fill="url(#gold)" stroke-width="3.4"/>
 <path d="M0 0L3 -14" stroke-width="3.4"/>
 <path d="M1 -24L24 -103" stroke-width="14"/>
 <path d="M1 -24L24 -103" stroke="#eb9b63" stroke-width="8"/>
 <g data-id="vane">
 <path d="M12 -62C-3 -81 -8 -98 7 -122L9 -104C10 -150 41 -168 74 -197Q81 -166 60 -143L75 -149Q72 -125 43 -114L62 -116Q52 -81 12 -62Z" fill="url(#mint)"/>
 <path d="M13 -65Q23 -116 60 -172Q69 -169 51 -132L62 -136Q49 -123 32 -104L48 -109Q36 -84 13 -65" fill="#51ae95" stroke="none"/>
 <path d="M13 -63Q23 -116 58 -169" stroke="#fff6db" stroke-width="6.5"/>
 <path d="M24 -101L35 -106M38 -131L54 -139" stroke="#2f816e" stroke-width="3.6"/>
 </g>
 <path d="M-1 -30L11 -26M1 -39L13 -35" stroke-width="5" stroke="#fff1b0"/>
</g>
<!-- 清醒的团子把前爪搭在桌沿。耳根藏在额毛下，听见键响时左右轮流转。 -->
 <g id="antenna">
    <path class="pet-edge" d="M-18 -1Q-22 -44 -11 -45Q-4 -48 19 -15"/>
    <path d="M-18 7Q-22 -44 -11 -45Q-4 -48 19 -15L19 7" fill="url(#coat)"/>
    <path d="M-11 -5Q-14 -34 -9 -34Q-4 -34 8 -17Z" stroke="none" fill="#ff988e"/>
 </g>
 <path id="perchLine" d="M-81 -60C-80 -96 -56 -127 -5 -127C44 -128 74 -106 79 -67Q94 -1 21 -1C-46 2 -92 -3 -81 -60Z"/>
 <g id="perch">
  <use href="#perchLine" fill="url(#coat)"/>
  <path fill="#ffca7d" stroke="none" d="M-66 -96L-65 -109L-36 -122L-31 -107ZM24 -117L56 -110L64 -96L31 -96Z"/>
  <use href="#fringe" transform="translate(-6 -127) scale(.98)"/>
  <path d="M-79 -75Q-52 -74 -62 -68L-80 -65ZM-80 -59Q-61 -59 -65 -54L-80 -49ZM76 -76Q55 -72 62 -67L78 -65ZM79 -60Q60 -59 65 -51L80 -49Z" fill="#ed8038" stroke="none"/>
  <use href="#chin" transform="scale(.94 1.35)"/>
  <path d="M-67 -99Q-80 -83 -81 -60C-92 -3 -46 2 21 -1Q94 -1 79 -67Q76 -85 64 -101M-37 -121Q-7 -133 30 -123"/>
 </g>
 <g id="spiral">
   <path d="M12 11C-12 25 -28 -5 -10 -16C9 -26 26 -3 13 5Q8 8 6 3C-6 16 -14 0 -7 -6Q2 -13 7 -4L6 3" stroke="#754538" stroke-width="11"/>
   <path d="M12 11C-12 25 -28 -5 -10 -16C9 -26 26 -3 13 5Q8 8 6 3C-6 16 -14 0 -7 -6Q2 -13 7 -4L6 3" stroke="#ffe392" stroke-width="5"/>
 </g>
 <g id="swirls">
  <use href="#spiral" x="-61" y="6"/><use href="#spiral" y="-11"/><use href="#spiral" x="61" y="4"/>
 </g>
 <g id="dizzyEyes" stroke="#503230" stroke-width="5.4">
   <path d="M-31 0C-30 -9 -44 -9 -44 1C-44 16 -21 13 -22 -1C-22 -15 -39 -17 -46 -9M39 0C40 -9 26 -9 26 1C26 16 49 13 48 -1C48 -15 31 -17 24 -9"/>
 </g>
 <g id="yawn">
  <path fill="#754246" d="M-12 20C-12 8 12 8 12 21C12 42 -12 43 -12 20Z" stroke-width="3.5"/>
  <path fill="#fa9697" stroke="none" d="M-9 27Q0 22 9 27Q0 42 -9 27"/>
 </g>
</defs>
 <ellipse data-id="floor" fill="var(--shade)" stroke="none" rx="85" ry="9"/>
 <g data-id="writer" display="none">
   <ellipse cx="-105" cy="2" rx="92" ry="8" fill="var(--shade)" stroke="none"/>
   <g transform="translate(-104 0)">
    <rect class="pet-edge" x="-81" y="-47" width="162" height="48" rx="17"/>
    <rect x="-64" y="-15" width="128" height="18" rx="8" fill="#745455"/>
    <rect x="-71" y="-104" width="142" height="72" rx="14" fill="#d57767"/>
    <g data-id="carriage">
     <g data-id="paper">
      <path d="M-53 -99V-185Q-53 -191 -47 -191H35L54 -173V-101Z" fill="url(#vanilla)"/>
      <path d="M35 -190V-172H53" fill="#ffdda8" stroke-width="3.5"/>
      <path d="M-39 -163H-11M-2 -163H19M-39 -149H13M22 -149H39M-39 -135H7" stroke-width="5.2" stroke="#9b7060"/>
     </g>
     <path d="M-80 -114H82" stroke-width="10"/>
     <rect x="-69" y="-129" width="138" height="29" rx="10" fill="#785558"/>
     <path d="M-60 -120H60" stroke="#bb8777"/><path d="M-49 -118V-110M49 -118V-110" stroke="#fdebb9" stroke-width="6"/>
     <rect x="-84" y="-128" width="13" height="29" rx="6" fill="url(#mint)"/>
     <rect x="71" y="-128" width="13" height="29" rx="6" fill="url(#mint)"/>
     <rect x="-64" y="-111" width="128" height="10" rx="4" fill="url(#gold)" stroke-width="3"/>
    </g>
    <path d="M-70 -86Q-68 -101-55 -101H54Q67 -101 70 -86L82 -30V-18Q82 -2 66 -2H-66Q-82 -2 -82 -18V-30Z" fill="#d26d68"/>
    <path d="M-70 -86Q-68 -101-55 -101H54Q67 -101 70 -86L82 -30Q83 -15 67 -15H-67Q-83 -15 -82 -30Z" fill="url(#pink)"/>
    <path d="M-64 -78L-70 -46" stroke="#ffe7cb"/>
    <ellipse cx="-41" cy="-95" rx="20" ry="10" fill="#745359"/>
    <ellipse cx="41" cy="-95" rx="20" ry="10" fill="#745359"/>
    <path d="M-51 -96Q-40 -102 -31 -96M31 -96Q42 -102 50 -96" stroke="#bc8681" stroke-width="3.2"/>
    <path d="M-46 -93H-37M37 -93H46" stroke="#ffdb8c"/>
    <path d="M-14 -98L-9 -82H9L14 -98L0 -93Z" fill="url(#gold)"/>
    <path d="M-57 -75H57L67 -29H-67Z" fill="#925859"/>
    <g data-id="keys" stroke-width="2.8"></g>
    <rect x="-37" y="-31" width="74" height="14" rx="6" fill="#bf7a55" stroke-width="3.3"/>
    <rect data-id="space" x="-37" y="-33" width="74" height="12" rx="6" fill="url(#vanilla)" stroke-width="3.3"/>
   </g>
   <g data-id="leverArm">
      <path d="M0 0H144" stroke-width="20"/>
      <path d="M0 0H144" stroke-width="12" stroke="#eba362"/>
      <path d="M16 -2H132" stroke="#fff0ba"/>
   </g>
   <circle cx="-49" cy="-101" r="13" fill="url(#gold)"/><circle cx="-49" cy="-101" r="4" fill="#936457" stroke="none"/>
 </g>
 <g data-id="puncher" display="none">
   <ellipse cy="1" rx="105" ry="9" fill="var(--shade)" stroke="none"/>
   <rect class="pet-edge" x="-92" y="-108" width="184" height="109" rx="22"/>
   <rect x="-92" y="-105" width="184" height="105" rx="22" fill="#e7ae83"/>
   <rect x="-92" y="-110" width="184" height="101" rx="22" fill="url(#vanilla)"/>
   <rect x="-79" y="-96" width="158" height="50" rx="10" fill="#705261"/>
   <g data-id="ticket">
     <path d="M-65 -100H48L65 -84V-27H-65Z" fill="url(#mint)"/>
     <path d="M-60 -64V-90" stroke="#e7fbd9" stroke-width="3"/>
     <path d="M48 -99V-84H63" stroke-width="3" fill="#e0f8c4" stroke="#699073"/>
     <g data-id="holes" stroke="#e9fadb" stroke-width="1.9" fill="#593d40"></g>
   </g>
   <rect x="-82" y="-49" width="164" height="34" rx="11" fill="#7398a0"/>
   <rect x="-80" y="-43" width="160" height="28" rx="8" fill="#ccebea" stroke-width="2.6"/>
   <g data-id="tray" stroke-width="2"></g>
   <path d="M-69 -30V-36H-44M43 -20L57 -39M57 -20L69 -36" stroke="white" opacity=".81"/>
   <path d="M-75 -51H74" stroke="#9e6d55" stroke-width="3"/>
   <path d="M-76 -83V-100M76 -83V-100" stroke-width="19"/>
   <path d="M-76 -83V-100M76 -83V-100" stroke-width="11" stroke="#ffc373"/>
   <g data-id="beam">
     <rect x="-98" y="0" width="196" height="43" rx="16" fill="#ce6768"/>
     <rect x="-98" y="0" width="196" height="34" rx="15" fill="url(#pink)"/>
     <path d="M-84 9H-43" stroke="#ffebcf" stroke-width="4"/>
     <circle cx="-73" cy="20" r="6" fill="url(#gold)" stroke-width="3"/>
     <circle cx="73" cy="20" r="6" fill="url(#gold)" stroke-width="3"/>
     <rect x="-25" y="4" width="50" height="26" rx="6" fill="#523941" stroke-width="3"/>
     <path d="M0 7V26" stroke="#966460" stroke-width="2"/>
     <text data-id="counter" y="24.5" x="1" text-anchor="middle" font-family="monospace" font-size="21" letter-spacing="4" font-weight="bold" stroke="none" fill="#ffefce">00</text>
   </g>
   <g data-id="confetti" stroke-width="2"></g>
 </g>
<g data-id="page">
 <ellipse cy="-1" rx="117" ry="10" fill="var(--shade)" stroke="none"/>
 <use data-id="paperTop" href="#rollEnd"/>
 <path data-id="sheet" fill="url(#vanilla)"/>
 <path data-id="margin" stroke="#f2a5a1" stroke-width="2.6"/>
 <g data-id="ink" stroke="#865841" stroke-width="4.8"></g>
 <path data-id="wet" stroke="#7e4f3c" stroke-width="4.8"/>
 <use data-id="seal" href="#pad"/>
 <use href="#rollEnd" y="-13"/>
</g>

 <use data-id="ball" href="#yarn"/>
 <g data-id="cat" data-cat="">
   <g data-id="breath"><g data-id="body">
     <use data-id="curl" href="#tail"/>
     <g data-id="skin">
       <use data-id="outline" href="#loafLine" class="pet-edge" y="1.5"/>
       <use data-id="leftEar" href="#antenna"/><use data-id="rightEar" href="#antenna"/>
       <use data-id="figure" href="#loaf"/>
     </g>
     <use data-id="scarf" href="#kerchief"/>
     <use data-id="wrap" href="#wrap"/>
     <g data-id="face">
      <use href="#cheek" x="-53" y="13"/><use href="#cheek" x="53" y="13"/>
      <g data-id="eyes">
       <use href="#pupil" x="-35"/><use href="#pupil" x="35"/>
      </g>
      <path data-id="lids" stroke-width="5.6" stroke="#4b3031"/>
      <use data-id="swirlEyes" href="#dizzyEyes"/>
      <g data-id="mouth">
       <use data-id="yawn" href="#yawn"/>
       <path data-id="tongue" fill="#ff9597" stroke-width="2.7" d="M2 16Q4 35 13 26Q18 23 11 15Z"/>
       <path data-id="omega" d="M-12 14Q-10 21 0 14Q9 21 12 14M0 14V10" stroke-width="3.1"/>
       <path data-id="teeth" fill="#fff7e8" stroke-width="3.2" d="M-14 21Q-14 12 -7 15L0 14L6 15Q14 12 14 21Q14 26 5 25H-6Q-14 26-14 21Z"/>
       <ellipse data-id="gasp" cy="21" rx="6" ry="5.7" fill="#995257" stroke-width="3"/>
       <path d="M-6 7Q-6 3 0 3Q7 3 6 7Q5 10 0 12Q-5 11-6 7Z" stroke="#a0544d" stroke-width="2.2" fill="#fd9293"/>
      </g>
     </g>
   </g>
   </g>
   <g data-id="grip">
    <rect x="-50" y="-12" width="100" height="24" rx="12" fill="url(#mint)"/>
    <path d="M-40 -6H38" stroke="#e2ffe3"/>
   </g>
   <use data-id="pen" href="#feather"/>
   <use data-id="footL" href="#padFoot" display="none"/>
   <use data-id="footR" href="#padFoot" display="none"/>
   <use data-id="sweep" href="#tail" display="none"/>
   <use data-id="pawL" href="#mitten"/>
   <use data-id="pawR" href="#mitten"/><use data-id="beans" href="#pad"/>
 </g>
 <use data-id="sign" pointer-events="none"/>
</svg>
`;
