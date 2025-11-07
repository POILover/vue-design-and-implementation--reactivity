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
    effetsToRun.forEach(effect=>effect())
}

function effect(fn){
    const effectFn = () => {
        cleanup(effectFn);
        activeEffect = effectFn;
        fn();
        activeEffect = undefined;
    }
    effectFn.deps = [];
    effectFn();
}

function cleanup(effectFn){
    for(let i=0; i<effectFn.deps.length; i++){
        const deps = effectFn.deps[i];
        deps.delete(effectFn)
    }
    effectFn.deps.length = 0;
}

const conditionApp = document.getElementById('app-condition')
const btn = document.getElementById('btn')
btn.addEventListener('click', () => proxyObj.bool = !proxyObj.bool)

effect(() => {
    conditionApp.innerHTML = proxyObj.bool ? proxyObj.num : 'hidden'
})