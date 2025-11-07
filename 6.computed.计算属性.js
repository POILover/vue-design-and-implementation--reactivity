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
        const { scheduler } = effect.options
        if (scheduler) {
            scheduler(effect);
        } else {
            effect()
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
        const res = fn();
        effectStack.pop();
        activeEffect = effectStack[effectStack.length - 1]
        return res
    }
    hofn.options = options;
    hofn.deps = [];
    if(!options.lazy){
        hofn()
    }
    return hofn;
}

function cleanup(hofn){
    for(let i=0; i<hofn.deps.length; i++){
        const deps = hofn.deps[i];
        deps.delete(hofn)
    }
    hofn.deps.length = 0;
}


function computed(getter){
    let dirty = true;
    let val;
    const effectFn = effect(getter,{
        lazy: true,
        scheduler(){
            dirty = true;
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
    return computedObj;
}

const computedApp = document.getElementById('app-computed')
const btn = document.getElementById('btn')
const computedString = computed(() => `${proxyObj.num} - ${proxyObj.bool ? 'show' : 'hidden'}`)

effect(()=>{
    computedApp.innerHTML = computedString.value
})

