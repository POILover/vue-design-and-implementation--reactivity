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
    const effectsToRun = new Set(effects)
    effectsToRun.forEach(fn => fn())
}

// 声明effect栈
const effectStack = []
function effect(fn){
    const effectFn = () => {
        cleanup(effectFn)
        activeEffect = effectFn
        effectStack.push(effectFn)
        fn()
        effectStack.pop()
        activeEffect = effectStack[effectStack.length - 1] // 最终还是undefined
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

const nestedApp = document.getElementById('app-nested')
const btn = document.getElementById('btn')
btn.addEventListener('click', () => proxyObj.bool = !proxyObj.bool)

effect(() => {
    const outerDiv = document.createElement('div')
    outerDiv.textContent = `Outer num: ${proxyObj.num}`
  
    const innerDiv = document.createElement('div')
    effect(() => {
      innerDiv.textContent = `- Inner bool: ${proxyObj.bool ? proxyObj.num : 'hidden'}`
    })
  
    outerDiv.appendChild(innerDiv)
    nestedApp.appendChild(outerDiv)
  })