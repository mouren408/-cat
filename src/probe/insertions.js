// 只在追查开启到样式快照之间使用。异步观察器拿不到插入现场的栈，
// 所以仅在一批新元素首次挂到页面时取栈一次。只记根，后代由快照沿树继承。
export function watchInsertions(env, identify) {
    const {Element, DocumentFragment} = env;
    const owners = new WeakMap(), existing = new WeakSet(), mounted = new WeakSet();
    const undo = [];
    let live = true;
    // 已有宿主元素即使被扩展先摘下再装回，也不记在它名下。
    const trees = env.document ? [env.document] : [];
    for (const tree of trees) {
        for (const el of tree.querySelectorAll('*')) {
            existing.add(el);
            if (el.shadowRoot) trees.push(el.shadowRoot);
        }
    }

    function candidates(args, index) {
        const roots = [];
        function add(el) {
            if (!el.isConnected && !existing.has(el) && !mounted.has(el)) roots.push(el);
        }
        function collect(node) {
            if (node instanceof Element) add(node);
            // 片段挂载后会被清空，先取直接子元素。不遍历文本，也不接管 HTML 接口。
            else if (DocumentFragment && node instanceof DocumentFragment)
                for (const child of node.children) add(child);
        }
        if (index == null) args.forEach(collect);
        else collect(args[index]);
        return roots;
    }

    function patch(proto, name, index) {
        const saved = proto && Object.getOwnPropertyDescriptor(proto,name);
        if (typeof saved?.value !== 'function') return;
        const hook = new Proxy(saved.value, {
            apply(target,receiver,args) {
                let roots;
                try {
                    if (live && receiver?.isConnected) roots = candidates(args,index);
                } catch { /* 无法辨认结构也要照常执行原调用。 */ }
                const result = Reflect.apply(target,receiver,args);
                if (live && roots?.length) {
                    try {
                        const added = roots.filter(el=>el.isConnected && !mounted.has(el));
                        if (added.length) {
                            for (const el of added) mounted.add(el);
                            const name = identify();
                            if (name) for (const el of added) owners.set(el,name);
                        }
                    } catch { /* 接入失败时不改变原返回值。 */ }
                }
                return result;
            },
        });
        if (!Reflect.defineProperty(proto,name,{...saved,value:hook})) return;
        undo.push(()=>{
            if (Object.getOwnPropertyDescriptor(proto,name)?.value===hook)
                Reflect.defineProperty(proto,name,saved);
        });
    }
    function stop() {
        live = false;
        for (const off of undo) off();
        undo.length = 0;
    }
    try {
        for (const key of ['appendChild','insertBefore','replaceChild']) patch(env.Node?.prototype,key,0);
        for (const type of [Element,env.Document,DocumentFragment])
            for (const key of ['append','prepend','replaceChildren']) patch(type?.prototype,key);
        for (const key of ['before','after','replaceWith']) patch(Element?.prototype,key);
        patch(Element?.prototype,'insertAdjacentElement',1);
    } catch (error) {
        stop();
        throw error;
    }
    return {owners,existing,stop};
}
