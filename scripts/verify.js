import {check} from '../tests/reference/oracle.js'
import {generate} from './data.js'
import {solve} from '../src/core/scheduler.js'
import assert from 'node:assert/strict'
let orders=0
for(let i=0;i<200;i++){
  const seed=20261217+i,n=2+i%8,p=generate(n,seed)
  try{
    orders+=check(p,n<=6)
    const ring=generate(n,seed,'串行')
    ring.tasks.at(-1).dependencies.push('N'+(n-1))
    const {loop}=solve(ring)
    assert.equal(loop.length,n+1)
    assert.equal(loop.at(-1),loop[0])
    for(let j=1;j<loop.length;j++) assert.ok(ring.tasks.find(t=>t.id===loop[j]).dependencies.includes(loop[j-1]))
  }catch(e){console.error(JSON.stringify({seed,p}));throw e}
}
console.log(JSON.stringify({dag:200,cycles:200,orders,seed:20261217}))
