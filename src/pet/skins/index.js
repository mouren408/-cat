import { createLonghair } from './longhair/index.js';
import { createDango } from './dango/index.js';

// 新猫只需注册名字和渲染器。渲染器负责画动作、飞行、拍骰子，不接触酒馆事件或正文。
// render 的动作时间用秒，flight 接收归一化进度，roll 沿用物理引擎的毫秒。
export const skins = {
    ragdoll: { name: '布偶', create: root => createLonghair(root, 'ragdoll') },
    chinchilla: { name: '金吉拉', create: root => createLonghair(root, 'chinchilla') },
    dango: { name: '团子', create: createDango },
};
