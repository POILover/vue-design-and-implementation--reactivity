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
    effetsToRun.forEach(effect=>effect())
}

const effectStack = []
function effect(fn){
    const hofn = () => {
        cleanup(hofn);
        activeEffect = hofn;
        effectStack.push(hofn);
        fn();
        effectStack.pop();
        activeEffect = effectStack[effectStack.length - 1]
    }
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

const app = document.getElementById('app')

effect(() => {
    app.innerHTML = proxyObj.bool ? proxyObj.num++ : 'hidden'
})

app.addEventListener('click', ()=>proxyObj.num++)

effect(() => {
    console.log('before')
    effect(() => {
        console.log(proxyObj.bool, 'inner')
    })
    console.log(proxyObj.num, 'outer'); // 外层渲染在最后, 若无stack, 此时activeEffect还是内层的effect
})

// effect收集依赖和后期再次访问是两种情况