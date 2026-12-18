import assert from 'node:assert/strict'
import {solve} from '../../src/core/scheduler.js'

// 不用生产邻接表，逐个扫描所有后继，枚举每条源汇路径。
export function check(p,enumerate=false){
  const r=solve(p), paths=[]
  function visit(t,ids,sum){
    const chain=ids.concat(t.id),cost=sum+t.durationMinutes
    const children=p.tasks.filter(v=>v.dependencies.includes(t.id))
    if(!children.length) paths.push({chain,cost})
    for(const child of children) visit(child,chain,cost)
  }
  for(const t of p.tasks) if(!t.dependencies.length) visit(t,[],0)
  const longest=Math.max(...paths.map(v=>v.cost))
  assert.equal(r.total,longest)
  const edges=new Set()
  for(const {chain,cost} of paths) if(cost===longest)
    for(let i=1;i<chain.length;i++) edges.add(chain[i-1]+'>'+chain[i])
  assert.deepEqual(r.edges,edges)
  assert.ok(paths.some(v=>v.cost===longest&&v.chain.join(',')===r.path.join(',')))
  for(const t of p.tasks){
    const through=paths.filter(v=>v.chain.includes(t.id))
    assert.equal(r.times.get(t.id).slack,longest-Math.max(...through.map(v=>v.cost)))
  }
  for(const order of [r.order,r.sequence]){
    assert.equal(new Set(order).size,p.tasks.length)
    for(const t of p.tasks){
      assert.ok(order.includes(t.id))
      for(const d of t.dependencies) assert.ok(order.indexOf(d)<order.indexOf(t.id))
    }
  }
  const done=new Map(),sequence=[]
  for(const [i,d] of r.days.entries()){
    let end=0
    assert.equal(Date.parse(d.date),Date.parse(p.startDate)+i*86400000)
    for(const s of d.slots){
      const t=p.tasks.find(t=>t.id===s.id)
      for(const id of t.dependencies) assert.equal(done.get(id),p.tasks.find(x=>x.id===id).durationMinutes)
      if(sequence.at(-1)!==s.id) sequence.push(s.id)
      assert.equal(s.start,end)
      end+=s.minutes
      assert.ok(s.minutes>0&&end<=p.dailyMinutes)
      done.set(s.id,(done.get(s.id)||0)+s.minutes)
    }
  }
  assert.deepEqual(sequence,r.sequence)
  for(const t of p.tasks) assert.equal(done.get(t.id),t.durationMinutes)
  let orders=0
  function permute(used,elapsed){
    if(used.size===p.tasks.length){
      assert.equal(r.days.length,Math.ceil(elapsed/p.dailyMinutes))
      orders++;return
    }
    for(const t of p.tasks) if(!used.has(t.id)&&t.dependencies.every(x=>used.has(x))){
      used.add(t.id);permute(used,elapsed+t.durationMinutes);used.delete(t.id)
    }
  }
  if(enumerate) permute(new Set(),0)
  return orders
}
