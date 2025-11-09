const obj = { num: 1, bool: true }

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
// WeakMap<target, Map<key, Set<effectFn>>>
function track(target, key){
    // 不是在effect方法内部访问key时, activeEffect是undefined
    // 也就是说, effect内部场景外的代理对象访问, 是不会触发依赖收集的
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

}

// 这个方法的作用是执行对应依赖变化的派生事件
function trigger(target, key){
    const depsMap = bucket.get(target)
    if(!depsMap){
        return
    }
    const effects = depsMap.get(key)
    effects && effects.forEach(fn => fn())
}

// 这个方法的作用是收集依赖
// 提前将fn赋值给activeEffect, 在fn执行时, 触发内部对应key的getter, 使得这个方法和相应的key建立依赖关系，建立完成后, 重置activeEffect
// 注意：这个是很基础的实现, 如果不考虑后来的条件渲染场景, 这里的fn再次执行时，其实不应该重新触发依赖收集了
function effect(fn){
    activeEffect = fn
    fn()
    activeEffect = undefined
}

const baseApp = document.getElementById('app-base')
const btn = document.getElementById('btn')
btn.addEventListener('click', () => proxyObj.bool = !proxyObj.bool)

effect(() => {
    baseApp.innerText = proxyObj.bool ? 'show' : 'hidden'
})