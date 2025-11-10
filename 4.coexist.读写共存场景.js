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

let activeEffect

function track(target, key){
    if(!activeEffect){
        return
    }
    let depsMap = bucket.get(target)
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
    const depsMap = bucket.get(target)
    if(!depsMap){
        return
    }
    const effects = depsMap.get(key)
    const effectsToRun = new Set()
    effects && effects.forEach(effectFn => {
        // 读写共存会导致副作用方法无限循环执行, 核心原因是收集和触发同时发生
        // 解决方案是依赖收集时[activeEffect===effectFn], 不执行这个依赖
        if(effectFn !== activeEffect){
            effectsToRun.add(effectFn)
        }
    })
    effectsToRun.forEach(fn => fn())
}

const effectStack = []
function effect(fn){
    const effectFn = () => {
        cleanup(effectFn)
        activeEffect = effectFn
        effectStack.push(effectFn)
        fn()
        effectStack.pop()
        activeEffect = effectStack[effectStack.length - 1]
    }
    effectFn.deps = []
    effectFn()
}

function cleanup(effectFn){
    for(let i=0; i<effectFn.deps.length; i++){
        const deps = effectFn.deps[i]
        deps.delete(effectFn)
    }
    effectFn.deps.length = 0
}

const coexistApp = document.getElementById('app-coexist')
const btn = document.getElementById('btn')
btn.addEventListener('click', () => proxyObj.bool = !proxyObj.bool)

effect(() => {
    coexistApp.innerText = proxyObj.bool ? proxyObj.num ++ : 'hidden'
})