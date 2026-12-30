import { solve } from './core/scheduler.js'
import { parse, csv, download } from './io/data.js'
import { diagram, daily, hours, esc, icon } from './ui/draw.js'

import { $, ask, notify } from './ui/feedback.js'
import { openEditor } from './ui/task-editor.js'
import { taskTable } from './ui/task-table.js'
import { playback } from './ui/playback.js'
import { historyStack, normalize } from './state/project-state.js'
import { delaySearch, clampPage } from './state/view-state.js'
import { workspace, key } from './io/storage.js'
const dialog = $('editor'),
  history = historyStack(),
  degrees = playback()
let storage,
  baseline,
  lastValid,
  auto = true,
  start = 0,
  expanded = false
const table = () => {
  start = taskTable(project, scheduleResult, details, valid, loopIds, start)
}
const edit = (id, settings = false) =>
  openEditor({ id, settings, p: project, r: scheduleResult, update, stop, render })
const samples = {
  'course-project': '课程大作业',
  'course-review': '九阶段课程预算',
  'multiple-critical-paths': '双关键路径',
  'parallel-tasks': '并行准备',
  'deadline-risk': '临近截止',
  cycle: '循环依赖',
}
let project,
  scheduleResult,
  view = 'graph',
  playbackStep = 0,
  playbackTimer,
  zoom = 1,
  dayPageOffset = 0,
  details = false
let loopIds = new Set()
const stop = () => {
  clearInterval(playbackTimer)
  playbackTimer = null
}
const valid = () => project.tasks.length > 0 && !scheduleResult.loop.length
const chain = (ids) => ids.join(' → ')
const stamp = () =>
  new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '_')
document.querySelectorAll('i[data-i]').forEach((i) => (i.outerHTML = icon(i.dataset.i)))

function clearFilters() {
  start = 0
  $('query').value = ''
  $('filter').value = 'all'
}
function warning(text) {
  $('conflict').hidden = !text
  $('conflict').querySelector('span').textContent = text
  if (text) {
    $('saved').textContent = '尚未保存'
    $('saved').className = 'unsaved'
  }
}
window.addEventListener('storage', (e) => {
  if (e.key === key || e.key === null) {
    try {
      if (storage?.changed()) warning('其他窗口已更新，当前副本不会覆盖本机记录。')
    } catch {
      warning('无法访问本机记录')
    }
  }
})
let saveAttempt = 0
async function persistProject(write = true) {
  const attempt = ++saveAttempt
  $('auto').textContent = '自动保存 · ' + (auto ? '开' : '关')
  $('auto').setAttribute('aria-pressed', auto)
  $('restore').hidden = !scheduleResult.loop.length || !lastValid
  $('compare').hidden = !baseline || !valid()
  $('base').disabled = !valid()
  $('undo').disabled = !history.past.length
  $('redo').disabled = !history.future.length
  const status = $('saved')
  status.className = 'unsaved'
  if (!auto) return (status.textContent = '仅本页有效')
  const draft = !!scheduleResult.loop.length
  try {
    if (write) {
      status.textContent = '保存中'
      await storage.save(project, draft, baseline)
      if (attempt !== saveAttempt) return
    }
    status.className = ''
    status.textContent = draft ? '草稿已保存' : '已保存到本机'
    warning('')
  } catch (e) {
    if (attempt !== saveAttempt) return
    warning('保存失败，请导出副本。' + e.message)
  }
}
function update(next, result = solve(next), message = '', action = 'edit') {
  const switching = action === 'switch' || action === 'load'
  if (switching) {
    history.reset()
    start = 0
    zoom = 1
    dayPageOffset = 0
    expanded = false
    details = false
    clearFilters()
    $('stage').replaceChildren()
    if (action === 'switch') baseline = null
  } else if (action === 'edit') history.push(project)
  const changes = []
  if (project && valid() && result.days?.length && !switching) {
    for (const [label, a, b] of [
      ['理论工期', hours(scheduleResult.total), hours(result.total)],
      ['工作量', hours(scheduleResult.g.sum), hours(result.g.sum)],
      ['单人计划', scheduleResult.days.length + ' 天', result.days.length + ' 天'],
      ['完成日', scheduleResult.finish, result.finish],
    ])
      if (a !== b) changes.push(label + ' ' + a + ' → ' + b)
  }
  stop()
  if (!next.tasks.length || result.loop.length || switching) view = 'graph'
  project = next
  scheduleResult = result
  loopIds = new Set(scheduleResult.membership?.keys())
  if (!scheduleResult.loop.length) lastValid = project
  playbackStep = 0
  dayPageOffset = clampPage(dayPageOffset, scheduleResult.days?.length || 0, 30)
  persistProject(action !== 'load')
  notify([message, ...changes].filter(Boolean).join('　'))
  $('project').querySelector('b').textContent = project.projectName
  document.title = project.projectName + ' · TaskGraph'
  $('csv').disabled = !valid()
  $('details').disabled = !valid()
  if (!valid()) details = false
  $('meta').innerHTML =
    `${icon('cal')}${project.startDate} 至 ${project.deadline || '未设截止日'}<span></span>${icon('clock')}每天 ${hours(project.dailyMinutes)}<span></span>${project.tasks.length} 项任务`
  metrics()
  table()
  render()
}
function metrics() {
  const m = scheduleResult.margin
  const risk =
    m == null ? '未设截止日' : m < 0 ? '延期 ' + -m + ' 天' : m === 0 ? '当天截止' : '提前 ' + m + ' 天'
  const value = (n) => (n % 60 ? hours(n) : n / 60 + '<em>小时</em>')
  $('metrics').hidden = !project.tasks.length
  $('metrics').className = scheduleResult.loop.length ? 'alert' : ''
  $('metrics').innerHTML = scheduleResult.loop.length
    ? `<div><b>发现循环依赖</b><p>${chain(scheduleResult.loop)}</p>请移除一条循环中的前置关系。修正前不会覆盖已保存的计划。</div><button data-id="${scheduleResult.loop[0]}">编辑 ${scheduleResult.loop[0]}</button>`
    : [
        ['route', '理论最短工期', value(scheduleResult.total), '允许并行'],
        ['person', '单人总工时', value(scheduleResult.g.sum), '依次执行'],
        ['cal', '单人计划', scheduleResult.days.length + '<em>天</em>', '含周末'],
        [
          'flag',
          '预计完成',
          scheduleResult.finish || '—',
          `<mark class="${m == null ? 'neutral' : m < 0 ? 'late' : m === 0 ? 'due' : ''}">${risk}</mark>`,
        ],
      ]
        .map(
          ([i, title, n, h]) =>
            `<div><span class="symbol">${icon(i)}</span><div><small>${title}</small><div class="readout"><b>${n}</b><small>${h}</small></div></div></div>`,
        )
        .join('')
}
function render() {
  const demo = view === 'demo',
    stage = $('stage'),
    foot = $('foot'),
    large = project.tasks.length > 100
  document.querySelectorAll('[data-view]').forEach((b) => {
    b.setAttribute('aria-pressed', view === b.dataset.view)
    b.disabled = b.dataset.view !== 'graph' && !valid()
  })
  $('legend').innerHTML = !valid()
    ? ''
    : demo
      ? '<i class="done"></i>已出队<i class="ready"></i>就绪'
      : '<i></i>关键任务<i></i>普通任务'
  foot.hidden = !project.tasks.length
  if (!project.tasks.length) {
    stage.innerHTML = `<div class="empty">${icon('graph')}<h2>从第一项任务开始</h2><p>添加任务和前置关系后，这里会显示排程结果。</p><button id="first" class="blue">添加任务</button></div>`
    foot.replaceChildren()
    return
  }
  if (view === 'days') {
    stage.innerHTML = daily(scheduleResult, project, dayPageOffset)
    foot.textContent = '单人顺序　' + chain(scheduleResult.sequence)
    return
  }
  const focused =
    foot.contains(document.activeElement) || stage.contains(document.activeElement)
      ? document.activeElement.id
      : ''
  if (large) {
    stage.innerHTML = `<div class="large">超过 100 个任务，使用清单查看依赖关系。<a href="#list">查看清单</a></div>`
  } else {
    const { w, html } = diagram(
      scheduleResult,
      demo ? playbackStep : -1,
      demo ? degrees(scheduleResult, playbackStep) : null,
    )
    // 旧画布移出页面后滚动值归零，须在替换前读取。
    const { scrollLeft = 0, scrollTop = 0 } = stage.querySelector('.canvas') || {}
    const width = Math.max(Math.min(stage.clientWidth, w * 1.14), w * 0.9)
    stage.innerHTML = `<div class="canvas" tabindex="0" aria-label="任务图，可滚动查看"><div style="width:${width * zoom}px">${html}</div></div>
      <div class="tools"><button id="minus" aria-label="缩小" ${zoom <= 0.4 ? 'disabled' : ''}>${icon('minus')}</button>
      <span>${Math.round(zoom * 100)}%</span><button id="plus" aria-label="放大" ${zoom >= 2 ? 'disabled' : ''}>${icon('plus')}</button>
      <button id="fit" title="恢复默认缩放" aria-label="恢复默认缩放">${icon('fit')}</button></div>`
    stage.firstElementChild.scrollTo(scrollLeft, scrollTop)
  }
  if (demo) {
    const end = playbackStep === scheduleResult.order.length
    foot.innerHTML = `<div class="row"><b>Kahn 拓扑排序　${playbackStep} / ${scheduleResult.order.length}</b><span class="space"></span>
      <button id="reset">重置</button><button id="step" ${end ? 'disabled' : ''}>单步</button>
      <button id="play" class="blue">${playbackTimer ? '暂停' : end ? '重播' : playbackStep ? '继续' : '播放'}</button></div>
      <p>就绪队列　${chain(scheduleResult.order.slice(playbackStep, scheduleResult.ends[playbackStep])) || '空'}　　已出队　${chain(scheduleResult.order.slice(0, playbackStep)) || '无'}</p>`
    if (large) {
      const degree = degrees(scheduleResult, playbackStep)
      foot.innerHTML +=
        '<p>剩余入度　' +
        project.tasks.map((t) => t.id + ' (' + degree.get(t.id) + ')').join('、') +
        '</p>'
    }
  } else if (valid()) {
    foot.innerHTML = `<div class="row path">${icon('route')}<strong>关键路径</strong>
      <b>${(expanded || scheduleResult.path.length <= 12 ? scheduleResult.path : [...scheduleResult.path.slice(0, 5), null, ...scheduleResult.path.slice(-5)]).map((id) => (id === null ? '<button id="expand">… 展开</button>' : `<button data-id="${id}" title="${esc(scheduleResult.g.nodes.get(id).name)}">${id}</button>`)).join(icon('arrow'))}</b>
      <span class="space"></span><small>代表路径耗时　${hours(scheduleResult.total)}</small></div>`
  } else {
    foot.innerHTML = `<div class="row">${scheduleResult.groups.length} 组循环 · ${loopIds.size} 项循环 · ${scheduleResult.blocked.size} 项阻塞<button id="locate">在清单中定位</button></div>`
  }
  if (focused) $(focused)?.focus({ preventScroll: true })
}
function tick() {
  playbackStep++
  if (playbackStep >= scheduleResult.order.length) stop()
  render()
}
async function sample(k) {
  const res = await fetch('examples/' + k + '.json')
  if (!res.ok) throw Error('示例加载失败，请检查本地服务或导入项目文件。')
  return parse(await res.text())
}
async function replaceProject(next) {
  const result = solve(next)
  if (playbackTimer) {
    stop()
    render()
  }
  if (
    !project.tasks.length ||
    (await ask(
      '切换到“' + next.projectName + '”？',
      '当前工作区只保留一个已保存项目。需要保留当前内容时，请先取消并导出 JSON。',
      '切换项目',
    ))
  ) {
    update(normalize(next), result, '已切换项目', 'switch')
    location.hash = 'overview'
    window.scrollTo(0, 0)
  }
}
$('samples').innerHTML =
  '<button data-sample="new">＋ 新建空白项目</button>' +
  Object.entries(samples)
    .map(([k, v]) => `<button data-sample="${k}">${v}</button>`)
    .join('')
$('file').onchange = async (e) => {
  try {
    if (e.target.files[0]?.size > 64 * 1024 * 1024) throw Error('项目文件超过 64 MiB')
    if (e.target.files.length) await replaceProject(parse(await e.target.files[0].text()))
  } catch (err) {
    notify(err.message, true)
  } finally {
    e.target.value = ''
  }
}
document.onclick = async (e) => {
  const b = e.target.closest('button')
  toggleMenus(b?.id)
  if (!b || b.disabled) return
  const { id, view: tab, sample: k } = b.dataset
  if (!project) return
  if (id) return edit(id)
  if (tab && tab !== view) {
    stop()
    view = tab
    playbackStep = dayPageOffset = 0
    zoom = 1
    return render()
  }
  if (k) {
    try {
      await replaceProject(k === 'new' ? blank() : await sample(k))
    } catch (err) {
      notify(err.message, true)
    }
    return
  }
  switch (b.id) {
    case 'expand':
      expanded = true
      break
    case 'nextPage':
      start += Number($('size').value)
      return table()
    case 'backPage':
      start -= Number($('size').value)
      return table()
    case 'undo':
    case 'redo': {
      const previous = history.move(project, b.id === 'undo')
      if (previous) update(previous, solve(previous), b.textContent + '成功', 'history')
      return
    }
    case 'base':
      baseline = project
      persistProject()
      return notify('已记录基准方案，修改任务后点击对比方案')
    case 'compare': {
      const original = solve(baseline)
      const changes = [
        ['理论工期', hours(original.total), hours(scheduleResult.total)],
        ['工作量', hours(original.g.sum), hours(scheduleResult.g.sum)],
        ['每日容量', hours(baseline.dailyMinutes), hours(project.dailyMinutes)],
        ['计划天数', original.days.length, scheduleResult.days.length],
        ['完成日', original.finish, scheduleResult.finish],
        ['截止余量（天）', original.margin ?? '未设置', scheduleResult.margin ?? '未设置'],
        ['关键路径', chain(original.path), chain(scheduleResult.path)],
      ]
      const ids = new Set([...original.order, ...scheduleResult.order])
      for (const id of ids) {
        const a = original.times.get(id)?.slack,
          c = scheduleResult.times.get(id)?.slack
        if (a !== c)
          changes.push([id + ' 余量', a == null ? '新增' : hours(a), c == null ? '已删除' : hours(c)])
      }
      return ask(
        '基准方案 → 当前方案',
        changes.map(([label, a, c]) => label + '　' + a + ' → ' + c).join('\n'),
      )
    }
    case 'restore':
      return replaceProject(lastValid)
    case 'reload':
      if (await ask('重新加载？', '未导出的本页修改会丢失。', '重新加载')) location.reload()
      return
    case 'wipe':
      if (
        await ask('清除本机记录？', '移除已存计划、草稿和基准，当前页面保留，自动保存关闭。', '确认删除')
      ) {
        try {
          await storage.clear()
          auto = false
          warning('')
          history.reset()
          baseline = null
          lastValid = valid() ? project : null
          persistProject(false)
          notify('已清除本机项目记录')
        } catch {
          warning('清除失败，请检查存储权限或重新加载最新副本')
        }
      }
      return
    case 'auto':
      auto = !auto
      persistProject()
      return notify(auto ? '已开启自动保存' : '本页暂停保存，刷新前请导出副本')
    case 'dismiss':
      return notify('')
    case 'clear':
      clearFilters()
      return table()
    case 'locate':
      clearFilters()
      $('filter').value = 'loop'
      table()
      location.hash = 'list'
      return $('list').scrollIntoView()
    case 'help':
      stop()
      render()
      return ask(
        '使用帮助',
        '点击项目名称可新建项目或切换示例。当前项目保存在本机浏览器，切换前请导出 JSON。\n\n点击节点或任务行编辑前置任务。关键路径按并行工期计算，个人计划按每天可用分钟连续安排，含周末。\n\n时间参数以项目开始为零点。每日计划可导出为 CSV，算法演示可逐步查看拓扑排序。',
      )
    case 'open':
      return $('file').click()
    case 'copy':
    case 'json':
      return download('TaskGraph_' + stamp() + '.json', JSON.stringify(project, null, 2))
    case 'csv':
      return download('TaskGraph_' + stamp() + '.csv', csv(scheduleResult))
    case 'details':
      details = !details
      return table()
    case 'settings':
      return edit(null, true)
    case 'first':
    case 'add':
      return edit()
    case 'cancel':
    case 'close':
      return dialog.close()
    case 'next':
      dayPageOffset += 30
      break
    case 'prev':
      dayPageOffset -= 30
      break
    case 'plus':
      zoom = Math.min(2, zoom + 0.15)
      break
    case 'minus':
      zoom = Math.max(0.4, zoom - 0.15)
      break
    case 'fit':
      zoom = 1
      $('stage').querySelector('.canvas')?.scrollTo(0, 0)
      break
    case 'reset':
      stop()
      playbackStep = 0
      break
    case 'step':
      stop()
      return tick()
    case 'play':
      if (playbackTimer) stop()
      else {
        if (playbackStep === scheduleResult.order.length) playbackStep = 0
        playbackTimer = setInterval(tick, 950)
      }
      break
    default:
      return
  }
  render()
}
function toggleMenus(triggerId) {
  for (const id of ['project', 'export']) {
    const trigger = $(id),
      menu = $(trigger.getAttribute('aria-controls'))
    menu.hidden = triggerId !== id || !menu.hidden
    trigger.setAttribute('aria-expanded', !menu.hidden)
  }
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const trigger = document.querySelector('[aria-expanded="true"]')
    toggleMenus()
    trigger?.focus()
  }
})
const refresh = () => {
  start = 0
  table()
}
$('query').oninput = delaySearch(refresh)
$('filter').onchange = $('size').onchange = refresh
document.addEventListener('keydown', (e) => {
  if (
    (e.ctrlKey || e.metaKey) &&
    !document.querySelector('dialog[open]') &&
    !e.target.matches('input,textarea,select') &&
    ['z', 'y'].includes(e.key.toLowerCase())
  ) {
    e.preventDefault()
    $(e.key.toLowerCase() === 'z' && !e.shiftKey ? 'undo' : 'redo').click()
  }
})
function navigation() {
  const target = location.hash === '#list' ? '#list' : '#overview'
  for (const link of document.querySelectorAll('.navlink')) {
    if (link.hash === target) link.setAttribute('aria-current', 'location')
    else link.removeAttribute('aria-current')
  }
}
window.addEventListener('hashchange', navigation)
window.addEventListener('resize', () => {
  if (project && view !== 'days') render()
})
navigation()
const blank = () => ({
  schemaVersion: 1,
  projectName: '新项目',
  tasks: [],
  startDate: stamp()
    .slice(0, 8)
    .replace(/^(....)(..)(..)$/, '$1-$2-$3'),
  dailyMinutes: 120,
  deadline: null,
})
try {
  const measuring = location.search === '?benchmark' && window !== parent
  storage = workspace(measuring ? { getItem: () => null, setItem: () => {} } : localStorage)
  const stored = storage.load()
  auto = !measuring && !stored.disabled
  lastValid = stored.valid
  baseline = stored.baseline
  if (baseline && !solve(baseline).days?.length) baseline = null
  if (stored.valid) solve(stored.valid)
  const next = stored.draft || stored.valid || (await sample('course-project'))
  update(
    normalize(next),
    solve(next),
    stored.draft ? '已恢复未完成草稿' : '',
    stored.draft || stored.valid ? 'load' : 'switch',
  )
} catch (err) {
  auto = false
  baseline = null
  lastValid = null
  const fallback = await sample('course-project').catch(blank)
  update(fallback, solve(fallback), '', 'load')
  warning('无法恢复项目，已打开临时工作区。' + err.message)
}
if (location.hash === '#list') $('list').scrollIntoView()

// 实验仅在隔离的嵌入页面运行，沿用实际导入、清单、图形与编辑入口。
if (location.search === '?benchmark' && window !== parent) {
  window.measureProject = (text) => {
    const raw = parse(text)
    update(normalize(raw), solve(raw), '', 'switch')
  }
  window.measureSearch = refresh
}
