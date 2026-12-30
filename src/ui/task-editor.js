import { esc } from './draw.js'
import { $, ask } from './feedback.js'
import { solve } from '../core/scheduler.js'
export function openEditor({ id, settings, p, r, update, stop, render }) {
  const dialog = $('editor'),
    trigger = document.activeElement
  stop()
  render()
  dialog.addEventListener(
    'close',
    () => {
      const fallback = id && document.querySelector('#tasks [data-id="' + id + '"]')
      const target = trigger.isConnected ? trigger : fallback || $('query')
      target.focus({ preventScroll: true })
    },
    { once: true },
  )
  const old = r.g.nodes.get(id)
  let n = 0,
    code
  do {
    code = n < 26 ? String.fromCharCode(65 + n) : 'T' + n
    n++
  } while (r.g.nodes.has(code))
  const field = (name, label, val, type = 'text', options = 'required') =>
    `<label>${label}<input name="${name}" type="${type}" value="${esc(val)}" ${options}></label>`
  $('caption').textContent = settings ? '排程设置' : old ? '编辑任务 ' + id : '添加任务'
  $('error').textContent = ''
  $('remove').hidden = !old
  $('fields').innerHTML = settings
    ? field('name', '项目名称', p.projectName) +
      field('start', '开始日期', p.startDate, 'date') +
      field('end', '截止日期（选填）', p.deadline || '', 'date', '') +
      field('daily', '每天可用分钟数（含周末）', p.dailyMinutes, 'number', 'required min="1" max="1440"')
    : field('name', '任务名称', old?.name || '') +
      field('minutes', '预计耗时（分钟）', old?.durationMinutes ?? 60, 'number', 'required min="1"') +
      (old?.dependencies.includes(id)
        ? '<label class="self"><input type="checkbox" name="unlink">检测到自环，勾选移除自身依赖</label>'
        : '') +
      '<label>前置任务（可多选）<input type="search" id="depQuery" placeholder="搜索编号或任务名称"></label><div class="deps"></div>'
  const selected = new Set(old?.dependencies)
  if (!settings) {
    const box = document.querySelector('.deps')
    let limit = 50
    function choices() {
      const q = $('depQuery').value.toLowerCase()
      const matches = p.tasks.filter(
        (t) => t.id !== id && (t.id + ' ' + t.name).toLowerCase().includes(q),
      )
      matches.sort((a, b) => Number(selected.has(b.id)) - Number(selected.has(a.id)))
      box.innerHTML =
        matches
          .slice(0, limit)
          .map(
            (t) =>
              `<label><input type="checkbox" name="deps" value="${t.id}" ${selected.has(t.id) ? 'checked' : ''}>${t.id}　${esc(t.name)}</label>`,
          )
          .join('') || '无匹配任务'
      if (matches.length > limit) {
        const more = document.createElement('button')
        more.type = 'button'
        more.textContent = '加载更多'
        more.onclick = () => {
          limit += 50
          choices()
        }
        box.append(more)
      }
    }
    box.onchange = ({ target }) =>
      target.checked ? selected.add(target.value) : selected.delete(target.value)
    $('depQuery').oninput = () => {
      limit = 50
      choices()
    }
    // 搜索框在表单内，回车会触发提交，任务会在选好前置项之前被保存。
    $('depQuery').onkeydown = (e) => {
      if (e.key === 'Enter') e.preventDefault()
    }
    choices()
  }
  function save(next) {
    try {
      update(next, solve(next), settings ? '排程设置已更新' : '任务清单已更新')
      dialog.close()
      if (
        !settings &&
        next.tasks.some((t) => t.id === (id || code)) &&
        !document.querySelector('#tasks [data-id="' + (id || code) + '"]')
      )
        $('notice').querySelector('span').textContent += ' · 任务位于其他页或被筛选隐藏'
    } catch (e) {
      $('error').textContent = e.message
    }
  }
  $('remove').onclick = async () => {
    const refs = r.g.out.get(id)
    if (
      !(await ask(
        '删除任务 ' + id + '？',
        old.name +
          (refs.length ? '\n将同时解除 ' + refs.join('、') + ' 对它的依赖。' : '\n可在当前工作区撤销。'),
        '确认删除',
      ))
    )
      return
    save({
      ...p,
      tasks: p.tasks
        .filter((t) => t.id !== id)
        .map((t) => ({ ...t, dependencies: t.dependencies.filter((v) => v !== id) })),
    })
  }
  $('form').onsubmit = (e) => {
    e.preventDefault()
    const f = new FormData(e.target),
      name = f.get('name').trim()
    if (settings)
      return save({
        ...p,
        projectName: name,
        startDate: f.get('start'),
        deadline: f.get('end') || null,
        dailyMinutes: Number(f.get('daily')),
      })
    const task = {
      id: id || code,
      name,
      durationMinutes: Number(f.get('minutes')),
      dependencies: [...selected].filter((v) => v !== id || !f.has('unlink')),
    }
    save({ ...p, tasks: old ? p.tasks.map((t) => (t.id === id ? task : t)) : [...p.tasks, task] })
  }
  dialog.showModal()
  $('fields').querySelector('input').focus()
}
