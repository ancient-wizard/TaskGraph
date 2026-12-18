export class Heap{
  data=[]
  operations=0
  constructor(before){this.before=before}
  push(x){
    this.operations++
    let i=this.data.length
    while(i){
      const p=(i-1)>>1
      if(!this.before(x,this.data[p])) break
      this.data[i]=this.data[p]
      i=p
    }
    this.data[i]=x
  }
  pop(){
    const a=this.data
    if(!a.length) return
    this.operations++
    const top=a[0],last=a.pop()
    if(a.length){
      let i=0
      while(2*i+1<a.length){
        let k=2*i+1
        if(k+1<a.length&&this.before(a[k+1],a[k])) k++
        if(!this.before(a[k],last)) break
        a[i]=a[k]
        i=k
      }
      a[i]=last
    }
    return top
  }
}
