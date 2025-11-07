const obj = { num: 1, bool: false }

const bucket = new WeakMap()

const proxyObj = new Proxy(obj, {
    get(target, key){
        track(target, key)
        return target[key]
    },
    set(target, key, value){
        target[key] = value
        trigger(target, key)
    }
})

let activeEffect;

function track(target, key){
    if(!activeEffect){
        return
    }
    let depsMap = bucket.get(target);
    if(!depsMap){
        bucket.set(target, depsMap = new Map())
    }
    let deps = depsMap.get(key)
    if(!deps){
        depsMap.set(key, deps = new Set())
    }
    deps.add(activeEffect)
    activeEffect.deps.push(deps)

}

function trigger(target, key){
    const depsMap = bucket.get(target);
    if(!depsMap){
        return
    }
    const effects = depsMap.get(key)
    const effetsToRun = new Set();
    effects && effects.forEach((effect)=>{
        if(activeEffect!==effect){
            effetsToRun.add(effect)
        }
    })
    effetsToRun.forEach(effect=>{
        if (effect.options.scheduler) {
            effect.options.scheduler(effect);
        } else {
            effect();
        }
    })
}

// 执行完后需要重新获取effectFn对应的依赖
const effectStack = []
function effect(fn, options = {}){
    const hofn = () => {
        cleanup(hofn);
        activeEffect = hofn;
        effectStack.push(hofn);
        fn();
        effectStack.pop();
        activeEffect = effectStack[effectStack.length - 1]
    }
    hofn.options = options;
    hofn.deps = [];
    hofn();
}

function cleanup(hofn){
    for(let i=0; i<hofn.deps.length; i++){
        const deps = hofn.deps[i];
        deps.delete(hofn)
    }
    hofn.deps.length = 0;
}
const jobQueue = new Set();
const p = Promise.resolve();
let isFlushing = false;
function flushJob() {
    if (isFlushing) {
        return;
    }
    isFlushing = true;
    // 异步执行队列
    p.then(() => {
        jobQueue.forEach(job => job())
    }).finally(() => {
        isFlushing = false;
    })
}
function scheduler(fn){
    jobQueue.add(fn);
    flushJob()
}

effect(() => {
    app1.innerHTML = proxyObj.bool ? proxyObj.num : 'hidden'
}, {scheduler})
effect(() => {
    app2.innerHTML = proxyObj.bool ? 'hidden' : proxyObj.num
}, {scheduler})

const app1 = document.getElementById('app1')
const app2 = document.getElementById('app2')
const btn = document.getElementById('btn')

app1.addEventListener('click', ()=>proxyObj.num++)
app2.addEventListener('click', ()=>proxyObj.num++)
btn.addEventListener('click', () => { proxyObj.bool = !proxyObj.bool })

effect(() => {
    console.log('before')
    effect(() => {
        console.log(proxyObj.bool, 'inner')
    })
    console.log(proxyObj.num, 'outer'); // 外层渲染在最后, 若无stack, 此时activeEffect还是内层的effect
})
console.log(bucket)
// effect收集依赖和后期再次访问是两种情况