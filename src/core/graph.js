export function day(date){
  if(typeof date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(date)) throw Error('请填写完整日期')
  const time=Date.parse(date+'T00:00:00Z')
  if(!Number.isFinite(time)||new Date(time).toISOString().slice(0,10)!==date) throw Error('日期不存在')
  return time/86400000
}
export const iso=n=>new Date(n*86400000).toISOString().slice(0,10)
const named=x=>typeof x==='string' && x.trim() && x.length<=80
export function graph(p){
  if(p?.schemaVersion!==1||!named(p.projectName)||!Array.isArray(p.tasks)) throw Error('请使用版本 1 的 TaskGraph 项目，项目名称限 1–80 字')
  if(p.tasks.length>2000) throw Error('最多支持 2000 个任务')
  const start=day(p.startDate)
  if(p.deadline!=null&&day(p.deadline)<start) throw Error('截止日期不能早于开始日期')
  if(!Number.isInteger(p.dailyMinutes)||p.dailyMinutes<1||p.dailyMinutes>1440) throw Error('每天可用时间须为 1–1440 整数分钟')
  const nodes=new Map(), out=new Map(), degree=new Map()
  let sum=0
  for(const t of p.tasks){
    if(typeof t?.id!=='string'||! /^[A-Za-z0-9_-]{1,24}$/.test(t.id)||nodes.has(t.id)) throw Error('编号必须唯一，限 1–24 位字母、数字、下划线或短横线')
    if(!named(t.name)) throw Error('任务名称限 1–80 字，不能为空')
    if(!Number.isSafeInteger(t.durationMinutes)||t.durationMinutes<1) throw Error('耗时须为正整数分钟')
    const deps=t.dependencies
    if(!Array.isArray(deps)||new Set(deps).size!==deps.length) throw Error(t.id+' 的前置任务列表缺失或重复')
    nodes.set(t.id,t)
    out.set(t.id,[])
    degree.set(t.id,deps.length)
    sum+=t.durationMinutes
  }
  const count=Math.ceil(sum/p.dailyMinutes)
  if(count>50000||start+count-1>day('9999-12-31')) throw Error('计划过长，请压缩到 50000 天以内且不超过 9999 年')
  for(const t of p.tasks) for(const id of t.dependencies){
    if(!nodes.has(id)) throw Error(t.id+' 引用了不存在的任务')
    out.get(id).push(t.id)
  }
  return {nodes,out,degree,start,sum}
}
