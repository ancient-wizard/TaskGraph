import test from 'node:test'
import assert from 'node:assert/strict'
import { workspace } from '../../src/io/storage.js'
import { solve } from '../../src/core/scheduler.js'
import { historyStack } from '../../src/state/project-state.js'
import { check } from '../reference/oracle.js'
import { generate } from '../../scripts/data.js'
test('三级优先级、入队竞争与乱序输入', () => {
  const project = generate(0, 1)
  project.tasks = [
    ['Z', 3, []],
    ['A', 1, ['Z']],
    ['B', 4, []],
    ['C', 2, []],
    ['Y', 1, ['Z']],
  ].map(([id, durationMinutes, dependencies]) => ({ id, name: id, durationMinutes, dependencies }))
  for (let i = 0; i < 5; i++) {
    project.tasks.push(project.tasks.shift())
    check(project)
    assert.deepEqual(solve(project).sequence, ['B', 'Z', 'A', 'Y', 'C'])
  }
})
test('多组环及被阻塞节点', () => {
  const p = generate(5, 1)
  p.tasks.reverse().forEach((t, i) => (t.dependencies = [['N1'], ['N0'], ['N2'], ['N1'], []][i]))
  const r = solve(p)
  assert.equal(r.groups.length, 2)
  assert.deepEqual([...r.blocked], ['N3'])
})
test('旧存档迁移、并发拒写及恢复草稿', async () => {
  const p = generate(2, 1)
  let raw = JSON.stringify(p)
  const store = { getItem: () => raw, setItem: (key, v) => (raw = v) }
  const a = workspace(store),
    b = workspace(store)
  assert.deepEqual(a.load().valid, p)
  b.load()
  const draft = generate(1, 1)
  draft.tasks[0].dependencies = ['N0']
  await a.save(draft, true, p)
  await assert.rejects(b.save(p, false), /其他窗口/)
  const record = b.load()
  assert.deepEqual(record.valid, p)
  assert.deepEqual(record.draft, draft)
  assert.equal(record.revision, 1)
  await b.clear()
  assert.equal(a.load().valid, undefined)
})
test('撤销上限、重做与分支', () => {
  const h = historyStack()
  for (let i = 0; i < 21; i++) h.push(i)
  assert.equal(h.past.length, 20)
  assert.equal(h.move(21, true), 20)
  assert.equal(h.move(20, false), 21)
  h.move(21, true)
  h.push(20)
  assert.equal(h.future.length, 0)
})

test('同余量下新就绪短链让位于更长的链', () => {
  const project = generate(0, 1)
  project.tasks = [
    ['A', 2, []],
    ['Z', 4, []],
    ['B', 2, ['A']],
  ].map(([id, durationMinutes, dependencies]) => ({ id, name: id, durationMinutes, dependencies }))
  check(project)
  assert.deepEqual(solve(project).sequence, ['A', 'Z', 'B'])
})

test('存档损坏或版本不识别时仍可清除和重新保存', async () => {
  for (const broken of ['{', '{"schemaVersion":2}']) {
    let raw = broken
    const w = workspace({ getItem: () => raw, setItem: (key, v) => (raw = v) })
    assert.throws(() => w.load())
    assert.equal(raw, broken)
    await w.clear()
    assert.equal(JSON.parse(raw).disabled, true)
    const p = generate(1, 1)
    await w.save(p, false)
    assert.deepEqual(w.load().valid, p)
  }
})
