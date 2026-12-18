import {cycle} from './cycle-detection.js'
export function sort(g){
  const deg=new Map(g.degree), order=[], ready=[]
  for(const [id,d] of deg) if(!d) ready.push(id)
  // 头指针替代反复移除队首。记录每步队尾下标即可还原播放队列。
  const ends=[ready.length]
  for(let i=0;i<ready.length;i++){
    const u=ready[i]
    order.push(u)
    for(const v of g.out.get(u)){
      deg.set(v,deg.get(v)-1)
      if(!deg.get(v)) ready.push(v)
    }
    ends.push(ready.length)
  }
  return {order,ends,loop:order.length===deg.size?[]:cycle(g)}
}
