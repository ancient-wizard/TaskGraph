export const key = 'taskgraph-v1'
// 一个原子记录同时保留最近有效项目和待修复草稿。旧存档在下次写入时升级。
export function workspace(store) {
  let expected,
    record = {},
    queue = Promise.resolve()
  function load() {
    const raw = store.getItem(key)
    // 先记下快照。存档损坏时解析会抛错，之后仍要能清除或重新保存。
    expected = raw
    record = {}
    const data = JSON.parse(raw)
    if (data && data.schemaVersion !== 1 && !Number.isInteger(data.revision)) throw Error('无法识别存档')
    record = data?.schemaVersion === 1 ? { valid: data } : data || {}
    return record
  }
  function commit(change) {
    const write = () => {
      if (store.getItem(key) !== expected) throw Error('其他窗口已更新，请先导出当前副本')
      const next = {
        ...change(record),
        revision: (record.revision || 0) + 1,
        savedAt: new Date().toISOString(),
      }
      const raw = JSON.stringify(next)
      store.setItem(key, raw)
      record = next
      expected = raw
      return next
    }
    const run = () =>
      globalThis.window?.navigator?.locks ? navigator.locks.request(key, write) : write()
    queue = queue.then(run, run)
    return queue
  }
  return {
    load,
    changed: () => store.getItem(key) !== expected,
    save: (project, loop, baseline) =>
      commit((old) => ({ valid: loop ? old.valid : project, draft: loop ? project : null, baseline })),
    clear: () => commit(() => ({ disabled: true })),
  }
}
