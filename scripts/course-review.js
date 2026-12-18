import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {solve} from '../src/core/scheduler.js'

function load(name){
  return JSON.parse(readFileSync(new URL('../examples/'+name+'.json',import.meta.url),'utf8'))
}

// 每次读取独立输入，避免覆盖原始样例。
const baseline=load('course-project')
const changed=structuredClone(baseline)
for(const t of changed.tasks){
  t.durationMinutes=({B:150,C:330,D:150})[t.id]??t.durationMinutes
}
const budget=load('course-review')
const cases=[baseline,changed,budget,...[105,106,107].map(dailyMinutes=>({...budget,dailyMinutes}))]
const output=cases.map(p=>{
  const r=solve(p)
  return {project:p.projectName,dailyMinutes:p.dailyMinutes,
    durations:p.tasks.map(t=>[t.id,t.durationMinutes]),path:r.path.join(''),
    parallel:r.total,work:r.g.sum,order:r.order.join(''),sequence:r.sequence.join(''),
    count:r.days.length,finish:r.finish,margin:r.margin,
    times:Object.fromEntries([...r.times].map(([k,t])=>[k,[t.es,t.ef,t.ls,t.lf,t.slack]])),
    days:r.days}
})
console.log(JSON.stringify(output,null,2))
const [a,b,c,d]=output
assert.deepEqual(a.times,{A:[0,120,0,120,0],B:[120,360,120,360,0],C:[120,300,180,360,60],
 D:[360,480,360,480,0],E:[480,660,480,660,0],F:[660,720,660,720,0]})
assert.deepEqual([a.path,a.parallel,a.work,a.count,a.finish],['ABDEF',720,900,8,'2026-12-28'])
assert.deepEqual([b.path,b.parallel,b.work,b.times.B[4],b.order,b.sequence,b.count,b.finish,b.margin],
 ['ACDEF',840,990,180,'ABCDEF','ACBDEF',9,'2026-12-29',20])
assert.deepEqual(b.days[3].slots,[{id:'C',start:0,minutes:90},{id:'B',start:90,minutes:30}])
assert.equal(b.days.at(-1).slots[0].minutes,30)
assert.deepEqual([c.work,c.count,c.finish,c.margin],[3420,29,'2027-01-14',3])
assert.deepEqual([d.count,d.finish,d.margin],[33,'2027-01-18',-1])
assert.deepEqual(output.slice(4).map(r=>[r.count,r.finish,r.margin]),[[33,'2027-01-18',-1],[32,'2027-01-17',0]])
