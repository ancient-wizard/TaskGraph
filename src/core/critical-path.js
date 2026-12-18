export function forward(g,order){
  let total=0
  const times=new Map()
  for(const u of order){
    const task=g.nodes.get(u)
    let es=0,level=0
    for(const v of task.dependencies){
      es=Math.max(es,times.get(v).ef)
      level=Math.max(level,times.get(v).level+1)
    }
    const ef=es+task.durationMinutes
    times.set(u,{es,ef,level})
    total=Math.max(total,ef)
  }
  return {times,total}
}
export function backward(g,order,{times,total}){
  const path=[], edges=new Set()
  // 不连通分量共用一个虚拟终点。只有时间紧接的零余量边才关键。
  for(let i=order.length-1;i>=0;i--){
    const u=order[i], t=times.get(u)
    t.lf=total
    for(const v of g.out.get(u)) t.lf=Math.min(t.lf,times.get(v).ls)
    t.ls=t.lf-g.nodes.get(u).durationMinutes
    t.slack=t.ls-t.es
    t.tail=total-t.ls
    if(!t.slack) for(const v of g.out.get(u)){
      const next=times.get(v)
      if(!next.slack&&next.es===t.ef) edges.add(u+'>'+v)
    }
  }
  let u=order.find(id=>!times.get(id).slack&&!times.get(id).es)
  while(u){
    path.push(u)
    u=g.out.get(u).find(v=>edges.has(u+'>'+v))
  }
  return {times,total,path,edges}
}
