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
        return res // 返回方法执行结果, 待使用
    }
    effectFn.options = options
    effectFn.deps = []
    // lazy时不执行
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

// 封装一个包含value属性的对象, value的getter触发track, computed改变时, 触发trigger
// 由于要惰性求值, 添加一个dirty标志, trigger触发之前, 将dirty置为true
// 只有在dirty为true时，value的getter才会重新执行computedGetter, 否则直接返回上次计算的值
function computed(computedGetter){
    let val, dirty = true
    const effectFn = effect(computedGetter, {
        lazy: true,
        scheduler(){
            dirty = true
            trigger(computedObj, 'value')
        }
    })
    const computedObj = {
        get value(){
            if(dirty){
                val = effectFn()
                dirty = false
            }
            track(computedObj, 'value')            
            return val
        }
    }
    return computedObj
}

const computedApp = document.getElementById('app-computed')
const btn = document.getElementById('btn')
btn.addEventListener('click', () => { 
    proxyObj.bool = !proxyObj.bool
})

const computedString = computed(() => `${proxyObj.num} - ${proxyObj.bool ? 'show' : 'hidden'}`)

effect(()=>{
    computedApp.innerHTML = computedString.value
})

