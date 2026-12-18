export function parse(text){
  try{return JSON.parse(text.replace(/^\uFEFF/,''))}
  catch{throw Error('JSON 格式错误，请检查引号和逗号')}
}
export function csv(result){
  const quote=value=>'"'+String(value).replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"'
  const rows=[['日期','编号','名称','当日开始偏移（分钟）','耗时（分钟）']]
  for(const d of result.days) for(const s of d.slots) rows.push([d.date,s.id,result.g.nodes.get(s.id).name,s.start,s.minutes])
  return '\uFEFF'+rows.map(row=>row.map(quote).join(',')).join('\r\n')
}
export function download(file,content){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([content],{type:'application/octet-stream'}))
  a.download=file
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
