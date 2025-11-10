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
        if(effectFn !== activeEffect){
            effectsToRun.add(effectFn)
        }
    })
    effectsToRun.forEach(effectFn => {
        if (effectFn.options.scheduler) {
            effectFn.options.scheduler(effectFn)
        } else {
            effectFn()
        }
    })
}

const effectStack = []
function effect(fn, options = {}){
    const effectFn = () => {
        cleanup(effectFn)
        activeEffect = effectFn
        effectStack.push(effectFn)
        const res = fn()
        effectStack.pop()
        activeEffect = effectStack[effectStack.length - 1]
        return res
    }
    effectFn.options = options
    effectFn.deps = []
    if(!options.lazy){
        effectFn()
    }
    return effectFn
}

function cleanup(effectFn){
    for(let i=0; i<effectFn.deps.length; i++){
        const deps = effectFn.deps[i]
        deps.delete(effectFn)
    }
    effectFn.deps.length = 0
}

// 仅考虑了一般响应式getter, 没有deep
// watch的实现要简单的多, 相当于给watchGetter添加一个额外的执行方法cb, 并存储了旧的watchGetter值
function watch(watchGetter, cb, options = {}){
    let oldVal, newVal
    function scheduler(){
        newVal = effectFn()
        cb(newVal, oldVal)
        oldVal = newVal
    }
    const effectFn = effect(watchGetter, {
        lazy: true,
        scheduler
    })
    if(options.immediate){
        scheduler()
    }else{
        oldVal = effectFn()
    }
}

const watchApp = document.getElementById('app-watch')

const btn = document.getElementById('btn')
btn.addEventListener('click', () => { proxyObj.bool = !proxyObj.bool })

effect(() => {
    watchApp.innerHTML = proxyObj.num
})

watch(() => proxyObj.bool, (newVal)=>{
    if(newVal){
        proxyObj.num++
    }
})
