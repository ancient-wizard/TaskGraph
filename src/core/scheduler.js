import {graph,iso,day} from './graph.js'
import {sort} from './topological-sort.js'
import {forward,backward} from './critical-path.js'
import {Heap} from './priority-queue.js'

export function schedule(g,p,times){
  const heap=new Heap((a,b)=>{
    const x=times.get(a),y=times.get(b)
    return (x.slack-y.slack||y.tail-x.tail||(a<b?-1:1))<0
  })
  const deg=new Map(g.degree), sequence=[], days=[]
  for(const [id,d] of deg) if(!d) heap.push(id)
  let cursor=0
  while(heap.data.length){
    const id=heap.pop()
    sequence.push(id)
    // 按累计工作分钟切片，日期按 UTC 日序号递增，避免夏令时偏移。
    let left=g.nodes.get(id).durationMinutes
    while(left){
      const index=Math.floor(cursor/p.dailyMinutes), start=cursor%p.dailyMinutes
      const minutes=Math.min(left,p.dailyMinutes-start)
      if(!start) days.push({date:iso(g.start+index),slots:[]})
      days[index].slots.push({id,start,minutes})
      cursor+=minutes
      left-=minutes
    }
    for(const v of g.out.get(id)){
      deg.set(v,deg.get(v)-1)
      if(!deg.get(v)) heap.push(v)
    }
  }
  const finish=days.at(-1)?.date
  const margin=finish&&p.deadline?day(p.deadline)-day(finish):null
  return {sequence,days,finish,margin,operations:heap.operations}
}
export function solve(p){
  const g=graph(p), top=sort(g)
  if(top.loop.length) return {g,...top}
  const cpm=backward(g,top.order,forward(g,top.order))
  return {g,...top,...cpm,...schedule(g,p,cpm.times)}
}
