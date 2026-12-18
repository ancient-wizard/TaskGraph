import {test} from 'node:test'
import assert from 'node:assert/strict'
import {generate} from '../../scripts/data.js'
import {solve} from '../../src/core/scheduler.js'
import {Heap} from '../../src/core/priority-queue.js'
import {parse} from '../../src/io/data.js'
for(const [label,change] of Object.entries({
  '重复编号':p=>p.tasks.push(p.tasks[0]),
  '空名':p=>p.tasks[0].name=' ',
  '零耗时':p=>p.tasks[0].durationMinutes=0,
  '小数耗时':p=>p.tasks[0].durationMinutes=.5,
  '重复依赖':p=>p.tasks[0].dependencies=['N0','N0'],
  '缺失依赖':p=>p.tasks[0].dependencies=['X'],
  '容量不足':p=>p.dailyMinutes=0,
  '超出一天':p=>p.dailyMinutes=1441,
  '日期不存在':p=>p.startDate='2026-02-29',
  '截止过早':p=>p.deadline='2020-12-31'
})) test(label,()=>{const p=generate(2,1);change(p);assert.throws(()=>solve(p))})
test('空项目',()=>assert.equal(solve(generate(0,1)).days.length,0))
test('自环',()=>{const p=generate(1,1);p.tasks[0].dependencies=['N0'];assert.deepEqual(solve(p).loop,['N0','N0'])})
test('长链',()=>assert.equal(solve(generate(2000,1,'串行')).path.length,2000))
test('跨年整天',()=>{
 const p=generate(1,1);p.startDate='2026-12-31';p.tasks[0].durationMinutes=240
 assert.equal(solve(p).finish,'2027-01-01')
})
test('非法 JSON',()=>assert.throws(()=>parse('{'),/格式/))
test('堆保序',()=>{
 const h=new Heap((a,b)=>a<b)
 for(const x of [3,0,1,7,9,5,0])h.push(x)
 assert.deepEqual(Array.from({length:7},()=>h.pop()),[0,0,1,3,5,7,9])
})
