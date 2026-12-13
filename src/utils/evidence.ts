export const mean=(a:number[])=>a.reduce((s,v)=>s+v,0)/a.length
export function distance(a:number[],b:number[]){
  const x=mean(a), y=mean(b)
  let xx=0,yy=0,xy=0,tv=0
  for(let i=0;i<a.length;i++){
    const u=a[i]!-x,v=b[i]!-y
    xx+=u*u;yy+=v*v;xy+=u*v
    tv+=Math.abs(a[i]!/(x*a.length)-b[i]!/(y*b.length))
  }
  return {rho:xx*yy>0?Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))):0,tv:tv/2}
}
// Two-sided standard normal tail, Abramowitz and Stegun 26.2.17.
function tail(z:number){
  const x=Math.abs(z),t=1/(1+.2316419*x)
  return Math.min(1,2*Math.exp(-x*x/2)/Math.sqrt(2*Math.PI)*t*
    (.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429)))))
}
export function paired(diff:number[],critical=2.915){
  const n=diff.length
  const delta=n?mean(diff):0
  const se=n<2?0:Math.sqrt(diff.reduce((s,x)=>s+(x-delta)**2,0)/(n*(n-1)))
  const ready=n>=100&&se>1e-12
  const split=Math.ceil(n*2/3)
  const early=n?mean(diff.slice(0,split)):0,late=n>=3?mean(diff.slice(split)):0
  const recent=n>=50?mean(diff.slice(-25))-mean(diff.slice(-50,-25)):0
  return {n,delta,ready,early,late,recent,margin:critical*se,p:ready?tail(delta/se):1}
}
export function holm(p:number[]){
  const adjusted=p.slice()
  let prev=0
  p.map((v,i)=>({v,i})).sort((a,b)=>a.v-b.v).forEach(({v,i},j)=>{
    prev=Math.min(1,Math.max(prev,(p.length-j)*v))
    adjusted[i]=prev
  })
  return adjusted
}
