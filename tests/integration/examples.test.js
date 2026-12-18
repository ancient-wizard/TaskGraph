import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {solve} from '../../src/core/scheduler.js'
import {check} from '../reference/oracle.js'
import {parse,csv} from '../../src/io/data.js'
const load=k=>parse('\ufeff'+readFileSync(new URL('../../examples/'+k+'.json',import.meta.url),'utf8'))
for(const [k,h,slack] of [
  ['course-project',12,[0,0,1,0,0,0]],['linear-chain',6,[0,0,0]],
  ['parallel-tasks',3,[1,2,0]],['multiple-critical-paths',4,[0,0,0,0]],
  ['disconnected',5,[2,2,0,0]],['single',1,[0]],['shortcut',4,[0,0,0]],['join',4,[2,0,0]]
]) test(k,()=>{
  const p=load(k),r=solve(p)
  assert.equal(r.total,h*60)
  assert.deepEqual(p.tasks.map(t=>r.times.get(t.id).slack/60),slack)
  check(p,true)
})
test('课程计划与 CSV',()=>{
  const p=load('course-project'),r=solve(p)
  assert.equal(r.finish,'2026-12-28')
  assert.equal(r.sequence.join(''),'ABCDEF')
  assert.equal(r.margin,21)
  assert.equal(r.days.length,8)
  assert.equal(r.g.sum,900)
  assert.match(csv(r),/网页界面设计/)
  assert.deepEqual(solve(parse(JSON.stringify(p))),r)
})
test('延期',()=>assert.equal(solve(load('deadline-risk')).margin,-3))
test('三元环',()=>assert.deepEqual(solve(load('cycle')).loop,['A','B','C','A']))
test('非法样例',()=>assert.throws(()=>solve(load('invalid-input')),/正整数/))
