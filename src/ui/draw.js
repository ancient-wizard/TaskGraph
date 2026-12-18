const paths={
up:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',down:'M12 3v13m-5-5 5 5 5-5M4 14v6h16v-6',
chev:'M6 9l6 6 6-6',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
tune:'M3 7h5m4 0h9M3 17h10m4 0h4M8 5v4h4V5zM13 15v4h4v-4z',
graph:'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4m-6 4v-4h12v4',
bars:'M3 3v18h18M7 6h8M10 11h10M7 16h6',play:'M6 4v16l14-8z',
clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2q0-5 8-5t8 5v2',
cal:'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M8 15h2m4 0h2',
flag:'M5 22V3m0 1q4-3 8 0t7 0v10q-3 3-7 0t-8 0',
edit:'M14 6l4 4M4 20l5-1L21 7l-4-4L5 15z',
fit:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
check:'M4 12l5 5L20 6'
}
export const icon=k=>`<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[k]}"/></svg>`
export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const hours=m=>m%60?(m>=60?Math.floor(m/60)+'小时':'')+m%60+'分':m/60+' 小时'
const cut=(s,n)=>esc([...s].length>n?[...s].slice(0,n).join('')+'…':s)

// 分层布局，跨层边绕到画布顶端。
export function diagram(r,step){
  const loop=r.loop.length, positions=new Map(), layers=[]
  const done=new Set(r.order.slice(0,step)), ready=r.order.slice(step,r.ends[step])
  for(const id of loop?r.g.nodes.keys():r.order){
    const level=loop?layers.length:r.times.get(id).level
    ;(layers[level]??=[]).push(id)
  }
  const h=Math.max(294,Math.max(...layers.map(l=>l.length))*110+68)
  const w=layers.length*219-63+82
  layers.forEach((l,i)=>l.forEach((u,j)=>positions.set(u,[41+i*219,h/2+(j-(l.length-1)/2)*110])))
  const colors=['#8796b2','#e45830','#295ee8','#c02548']
  let links='',cards=''
  for(const [u,[x,y]] of positions){
    const t=r.g.nodes.get(u), critical=!loop&&!r.times.get(u).slack
    for(const v of r.g.out.get(u)){
      const [a,b]=positions.get(v)
      const index=loop?(r.loop[r.loop.indexOf(u)+1]===v&&r.loop.includes(u)?3:0):step>=0?(done.has(u)?2:0):r.edges.has(u+'>'+v)?1:0
      const d=a-x===219?`M${x+156} ${y} C${x+190} ${y} ${a-34} ${b} ${a-4} ${b}`:
      `M${x+78} ${y-37} V18 H${a+64} V${b-41}`
      links+=`<path d="${d}" stroke="${colors[index]}" stroke-width="2" fill="none" marker-end="url(#m${index})"/>`
    }
    const style=loop?(r.loop.includes(u)?'bad':''):step>=0?(done.has(u)?'done':ready.includes(u)?'ready':''):critical?'hot':''
    const label=step>=0?'入度 '+t.dependencies.filter(v=>!done.has(v)).length:hours(t.durationMinutes)
    cards+=`<foreignObject x="${x}" y="${y-37}" width="156" height="74"><button xmlns="http://www.w3.org/1999/xhtml" class="node ${style}" data-id="${u}" title="${esc(u+' '+t.name)}"><b>${cut(u,2)}</b><span>${cut(t.name,7)}</span><small>${icon('clock')}${label}</small></button></foreignObject>`
  }
  return {w,h,html:`<svg role="group" aria-label="任务依赖图" viewBox="0 0 ${w} ${h}"><defs>${colors.map((c,i)=>`<marker id="m${i}" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto"><path fill="${c}" d="M0 0L6 3L0 6Z"/></marker>`).join('')}</defs>${links+cards}</svg>`}
}
export function daily(r,p,offset){
  return `<div class="days"><section><b>每日可用 ${hours(p.dailyMinutes)}</b><span class="space"></span>第 ${offset+1}–${Math.min(offset+30,r.days.length)} 天 / 共 ${r.days.length} 天</section>`+
  r.days.slice(offset,offset+30).map(d=>`<div class="day"><b>${d.date}</b><div><div class="track">${d.slots.map(s=>`<div style="width:${s.minutes*100/p.dailyMinutes}%" class="${r.times.get(s.id).slack?'':'orange'}">${s.id}</div>`).join('')}</div><div class="parts">${d.slots.map(s=>`<button data-id="${s.id}">${s.id} ${esc(r.g.nodes.get(s.id).name)} · ${hours(s.minutes)}</button>`).join('')}</div></div></div>`).join('')+
  (r.days.length>30?`<section><button id="prev" ${!offset?'disabled':''}>前 30 天</button><button id="next" ${offset+30>=r.days.length?'disabled':''}>后 30 天</button></section>`:'')+'</div>'
}
