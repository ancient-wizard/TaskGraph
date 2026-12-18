import {cpus,platform,release} from 'node:os'
import {generate} from './data.js'
import {graph} from '../src/core/graph.js'
import {sort} from '../src/core/topological-sort.js'
import {forward,backward} from '../src/core/critical-path.js'
import {schedule} from '../src/core/scheduler.js'
const results=[],seed=20261217
for(const kind of ['串行','并行','稀疏','较密']) for(const n of [10,50,100,500,1000]){
  const p=generate(n,seed,kind),raw=[]
  let operations
  for(let i=-5;i<20;i++){
    const t=performance.now(),g=graph(p),a=performance.now(),{order}=sort(g),b=performance.now()
    const f=forward(g,order),c=performance.now(),r=backward(g,order,f),d=performance.now()
    operations=schedule(g,p,r.times).operations
    const e=performance.now()
    if(i>=0) raw.push([a-t,b-a,c-b,d-c,e-d,e-t])
  }
  const stats=raw[0].map((_,i)=>{
    const x=raw.map(row=>row[i]).sort((a,b)=>a-b)
    return [(x[9]+x[10])/2,x[18]]
  })
  results.push({kind,n,edges:p.tasks.reduce((s,t)=>s+t.dependencies.length,0),operations,stats,raw})
}
console.log(JSON.stringify({cpu:cpus()[0].model,os:platform()+' '+release(),node:process.version,seed,ms:['构图','排序','正向','逆向','调度含切片','合计'],results},null,2))
