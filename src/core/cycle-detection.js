// 栈内的灰色节点对应当前 DFS 路径，回边两端界定一个真环。
export function cycle({nodes,out}){
  const seen=new Set(), stack=[], active=new Map()
  function visit(u){
    if(active.has(u)) return [...stack.slice(active.get(u)),u]
    if(seen.has(u)) return
    seen.add(u)
    active.set(u,stack.length)
    stack.push(u)
    for(const v of out.get(u)){
      const hit=visit(v)
      if(hit) return hit
    }
    active.delete(u)
    stack.pop()
  }
  for(const u of nodes.keys()){
    const hit=visit(u)
    if(hit) return hit
  }
  return []
}
