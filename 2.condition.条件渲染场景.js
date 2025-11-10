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
// WeakMap<target, Map<key, Set<effectFn<{fn, deps: Array<Set>}>>>>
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
    // 因为遍历过程修改了原Set, 这会导致重新遍历, 以致无限循环, 因此重新new一个相同内容的Set
    const effectsToRun = new Set(effects)
    effectsToRun.forEach(fn => fn())
}

/*
    条件渲染的情况下会导致依赖收集错误的问题
    解决方案：每次执行时都清除掉之前的依赖, 并重新收集
    实现：封装一个副作用方法，然后给这个方法添加deps属性, deps反向关联这个方法所关联的所有依赖，这个方法执行时能清理这个deps，并且具有原来effect方法的作用
    注意：不能直接在fn上挂deps, 除了要保证用户提供fn的纯洁性, 这个fn可能会被多次effect, 它们应该是独立的
*/
function effect(fn){
    const effectFn = () => {
        cleanup(effectFn)
        activeEffect = effectFn
        fn()
        activeEffect = undefined
    }
    effectFn.deps = []
    effectFn()
}

function cleanup(effectFn){
    for(let i=0; i<effectFn.deps.length; i++){
        const deps = effectFn.deps[i]
        deps.delete(effectFn)
    }
    // 原地清空deps, 指针指向的引用数组都会被清空
    effectFn.deps.length = 0
}

const conditionApp = document.getElementById('app-condition')
const btn = document.getElementById('btn')
btn.addEventListener('click', () => proxyObj.bool = !proxyObj.bool)

effect(() => {
    conditionApp.innerText = proxyObj.bool ? proxyObj.num : 'hidden'
})