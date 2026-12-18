export function generate(n,seed,kind='随机'){
  let state=seed
  const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  const tasks=[]
  for(let i=0;i<n;i++){
    const dependencies=[]
    for(let j=0;j<i;j++){
      if(kind==='串行'?j===i-1:kind==='并行'?false:rand()<(kind==='稀疏'?3/n:kind==='较密'?.12:.35)) dependencies.push('N'+j)
    }
    tasks.push({id:'N'+i,name:'任务'+i,durationMinutes:1+Math.floor(rand()*240),dependencies})
  }
  return {schemaVersion:1,projectName:'实验',tasks:tasks.reverse(),dailyMinutes:120,startDate:'2026-12-21'}
}
