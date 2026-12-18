import {solve} from './core/scheduler.js'
import {parse,csv,download} from './io/data.js'
import {diagram,daily,hours,esc,icon} from './ui/draw.js'

const $=id=>document.getElementById(id), dialog=document.querySelector('dialog')
const key='taskgraph-v1', samples={'course-project':'课程大作业','multiple-critical-paths':'双关键路径','parallel-tasks':'并行准备','deadline-risk':'临近截止','cycle':'循环依赖'}
let p,r,view='graph',step=0,timer,zoom=1,offset=0,details=false
const stop=()=>{clearInterval(timer);timer=null}
const notify=text=>{$('notice').hidden=!text;$('notice').textContent=text}
const valid=()=>p.tasks.length&&!r.loop.length
document.querySelectorAll('i[data-i]').forEach(i=>i.outerHTML=icon(i.dataset.i))
function update(next,replace=false,persist=true){
  const result=solve(next)
  const compare=!replace&&p&&valid()&&result.days?.length
  if(replace&&p&&!confirm('替换当前项目？需要保留时请先取消并导出 JSON。')) return
  const message=compare?`本次调整　理论工期 ${hours(r.total)} → ${hours(result.total)}　单人计划 ${r.days.length} → ${result.days.length} 天　工作量 ${hours(r.g.sum)} → ${hours(result.g.sum)}`:''
  stop()
  if(replace||result.loop.length) view='graph'
  p=next;r=result;step=offset=0;zoom=1
  notify(message)
  try{
    // 含环草稿可当场修正，刷新时仍取上次有效项目。
    if(!persist) $('saved').textContent='示例未保存'
    else if(r.loop.length) $('saved').textContent='含环草稿未保存'
    else{localStorage.setItem(key,JSON.stringify(p));$('saved').textContent='已保存到本机'}
  }catch{$('saved').textContent='存储不可用，请导出'}
  $('project').querySelector('b').textContent=p.projectName
  $('csv').disabled=!valid()
  $('count').textContent=p.tasks.length
  const margin=r.margin
  const risk=margin==null?'未设截止日':margin<0?'延期 '+(-margin)+' 天':margin===0?'当天截止':'提前 '+margin+' 天'
  const value=m=>m%60?hours(m):m/60+'<em>小时</em>'
  $('metrics').innerHTML=valid()?[
    ['clock','理论最短工期',value(r.total),'允许并行'],
    ['person','单人总工时',value(r.g.sum),'依次执行'],
    ['cal','单人计划',r.days.length+'<em>天</em>','每天 '+hours(p.dailyMinutes)],
    ['flag','预计完成',r.finish,`<mark class="${margin<0?'late':''}">${risk}</mark>`]
  ].map(([i,title,n,h])=>`<div><label>${icon(i)}${title}</label><section><b>${n}</b><small>${h}</small></section></div>`).join(''):
  r.loop.length?'循环依赖　'+r.loop.join(' → ')+'　请编辑前置任务后重新排程。':'还没有任务，点击「添加任务」开始排程。'
  table();render()
}
function table(){
  $('tasks').innerHTML=`<thead><tr><th>任务名称</th><th>预计耗时</th><th>前置任务</th>${details?'<th>最早开始</th><th>最早结束</th><th>最迟开始</th><th>最迟结束</th>':''}<th>时间余量</th><th>类型</th><th>操作</th></tr></thead><tbody>`+
  p.tasks.map(t=>{
    const x=r.times?.get(t.id), hot=x?.slack===0
    return `<tr><td><button data-id="${t.id}"><b class="${hot?'hot':''}">${t.id}</b>${esc(t.name)}</button></td><td>${hours(t.durationMinutes)}</td><td>${t.dependencies.join('、')||'—'}</td>${details?['es','ef','ls','lf'].map(k=>'<td>'+(x?hours(x[k]):'—')+'</td>').join(''):''}<td>${x?hours(x.slack):'—'}</td><td>${x?hot?'<strong>关键任务</strong>':'普通任务':'待修正'}</td><td><button data-id="${t.id}" aria-label="编辑 ${t.id}">${icon('edit')}</button></td></tr>`
  }).join('')+'</tbody>'
}
function render(){
  document.querySelectorAll('[data-view]').forEach(b=>{
    b.classList.toggle('active',view===b.dataset.view)
    b.disabled=b.dataset.view!=='graph'&&!valid()
  })
  const demo=view==='demo',stage=$('stage'),foot=$('foot')
  $('legend').innerHTML=!valid()?'':demo?'蓝色已出队　绿色就绪':'<i></i>关键任务 <i></i>普通任务'
  if(view==='days'){
    stage.innerHTML=daily(r,p,offset)
    foot.textContent='单人顺序　'+r.sequence.join(' → ')
    return
  }
  if(!p.tasks.length){stage.innerHTML='';foot.textContent='可通过标题菜单加载示例';return}
  const large=p.tasks.length>100
  if(large) stage.innerHTML='<p>超过 100 个任务，已切换到清单模式。</p>'
  else{
    const {w,html}=diagram(r,demo?step:-1)
    const x=stage.firstElementChild?.scrollLeft||0,y=stage.firstElementChild?.scrollTop||0
    stage.innerHTML=`<div class="canvas"><div style="width:${Math.max(Math.min(stage.clientWidth,w*1.14),w*.9)*zoom}px">${html}</div></div><div class="tools">${['minus','plus','fit'].map((k,i)=>`<button id="${k}" aria-label="${['缩小','放大','复位'][i]}">${icon(k)}</button>`).join('')}</div>`
    stage.firstElementChild.scrollTo(x,y)
  }
  if(demo){
    const end=step===r.order.length
    foot.innerHTML=`<section><b>Kahn 拓扑排序　${step} / ${r.order.length}</b><span class="space"></span><button id="reset">重置</button><button id="step" ${end?'disabled':''}>单步</button><button id="play" class="blue">${timer?'暂停':end?'重播':step?'继续':'播放'}</button></section>
    <p>就绪队列　${r.order.slice(step,r.ends[step]).join(' → ')||'空'}　　已出队　${r.order.slice(0,step).join(' → ')||'无'}</p>`
    if(large){
      const done=new Set(r.order.slice(0,step))
      foot.innerHTML+='<p>剩余入度　'+p.tasks.map(t=>t.id+' ('+t.dependencies.filter(v=>!done.has(v)).length+')').join('、')+'</p>'
    }
  }else foot.innerHTML=valid()?`<section><strong>关键路径</strong><b>${r.path.join('　→　')}</b><span class="space"></span><small>一条代表路径 · ${hours(r.total)}</small></section>`:'红色标出循环任务，点击节点修改'
}
function edit(id,settings=false){
  stop();render()
  const old=r.g.nodes.get(id)
  let n=0,code
  do{code=n<26?String.fromCharCode(65+n):'T'+n;n++}while(r.g.nodes.has(code))
  const field=(name,label,val,type='text',options='required')=>`<label>${label}<input name="${name}" type="${type}" value="${esc(val)}" ${options}></label>`
  $('caption').textContent=settings?'排程设置':old?'编辑任务 '+id:'添加任务'
  $('error').textContent=''
  $('remove').hidden=!old
  $('fields').innerHTML=settings?
    field('name','项目名称',p.projectName)+field('start','开始日期',p.startDate,'date')+field('end','截止日期（选填）',p.deadline||'','date','')+field('daily','每天可用分钟数（含周末）',p.dailyMinutes,'number','required min="1" max="1440"'):
    field('name','任务名称',old?.name||'')+field('minutes','预计耗时（分钟）',old?.durationMinutes??60,'number','required min="1"')+
    '<label>前置任务（可多选）</label><div class="deps">'+(p.tasks.filter(t=>t.id!==id).map(t=>`<label><input type="checkbox" name="deps" value="${t.id}" ${old?.dependencies.includes(t.id)?'checked':''}>${t.id}　${esc(t.name)}</label>`).join('')||'暂无其他任务')+'</div>'
  function save(next){
    try{update(next);dialog.close()}catch(e){$('error').textContent=e.message}
  }
  $('remove').onclick=()=>{
    const refs=r.g.out.get(id)
    if(refs.length&&!confirm('同时解除 '+refs.join('、')+' 对本任务的依赖？')) return
    save({...p,tasks:p.tasks.filter(t=>t.id!==id).map(t=>({...t,dependencies:t.dependencies.filter(v=>v!==id)}))})
  }
  $('form').onsubmit=e=>{
    e.preventDefault()
    const f=new FormData(e.target),name=f.get('name').trim()
    if(settings) return save({...p,projectName:name,startDate:f.get('start'),deadline:f.get('end')||null,dailyMinutes:Number(f.get('daily'))})
    const task={id:id||code,name,durationMinutes:Number(f.get('minutes')),dependencies:f.getAll('deps')}
    save({...p,tasks:old?p.tasks.map(t=>t.id===id?task:t):[...p.tasks,task]})
  }
  dialog.showModal()
}
function tick(){step++;if(step>=r.order.length) stop();render()}
const sample=async k=>parse(await (await fetch('examples/'+k+'.json')).text())
$('samples').innerHTML='<button data-sample="new">＋ 新建空白项目</button>'+Object.entries(samples).map(([k,v])=>`<button data-sample="${k}">${v}</button>`).join('')
$('file').onchange=async e=>{
  try{if(e.target.files.length) update(parse(await e.target.files[0].text()),true)}
  catch(err){notify(err.message)}
  finally{e.target.value=''}
}
const stamp=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,19).replace(/[-:]/g,'').replace('T','_')
document.onclick=async e=>{
  const b=e.target.closest('button')
  for(const [trigger,menu] of [['project','samples'],['export','exports']]) $(menu).hidden=b?.id!==trigger||!$(menu).hidden
  if(!b||b.disabled) return
  const {id,view:tab,sample:k}=b.dataset
  if(id) return edit(id)
  if(tab){stop();view=tab;step=0;return render()}
  if(k){
    try{update(k==='new'?{...p,projectName:'新项目',tasks:[],startDate:stamp().slice(0,8).replace(/^(....)(..)(..)$/,'$1-$2-$3'),deadline:null}:await sample(k),true)}
    catch(err){notify(err.message)}
    return
  }
  switch(b.id){
    case 'open':return $('file').click()
    case 'json':return download('TaskGraph_'+stamp()+'.json',JSON.stringify(p,null,2))
    case 'csv':return download('TaskGraph_'+stamp()+'.csv',csv(r))
    case 'details':details=!details;return table()
    case 'settings':return edit(null,true)
    case 'add':return edit()
    case 'cancel':case 'close':return dialog.close()
    case 'next':offset+=30;break
    case 'prev':offset-=30;break
    case 'plus':zoom=Math.min(2,zoom+.15);break
    case 'minus':zoom=Math.max(.4,zoom-.15);break
    case 'fit':zoom=1;break
    case 'reset':stop();step=0;break
    case 'step':stop();return tick()
    case 'play':
      if(timer) stop()
      else{if(step===r.order.length) step=0;timer=setInterval(tick,950)}
      break
    default:return
  }
  render()
}
window.addEventListener('resize',()=>{if(p) render()})
try{
  const stored=localStorage.getItem(key)
  update(stored?parse(stored):await sample('course-project'))
}catch(err){
  update(await sample('course-project'),false,false)
  notify('未能恢复上次项目，已载入示例。'+err.message)
}
