import {pagePdf} from './pdf'
import type {Summary} from './diagnosis'

export async function sheet(rows:Summary[],label:string,pension:boolean){
  const {default:write}=await import('write-excel-file/universal-single-thread')
  const headers=['전략',pension?'평균 연속 끝자리':'평균 일치','가상 당첨 장수','평가 장수','당첨률(%)','무작위 대비','보정 하한','보정 상한','Holm p','진단','평균 서로 다른 수','편향(%)','평가 범위',
    ...Array.from({length:pension?8:5},(_,i)=>i===7?'보너스':i+1+'등'),...(pension?['조 일치율(%)','자리 일치','끝 1+','끝 2+','끝 3+','끝 4+','끝 5+','끝 6+']:[])]
  return write([{sheet:'전략 진단',stickyRowsCount:1,columns:headers.map((_,i)=>({width:i===0?24:i===12?52:18})),
    data:[headers.map(value=>({value,bold:true,color:'#FFFFFF',backgroundColor:'#134E4A'})),
      ...rows.map(r=>[r.name,r.mean,r.wins,r.size,100*r.rate,r.delta,r.ready?r.delta-r.margin:null,
        r.ready?r.delta+r.margin:null,r.ready?r.adjusted:null,r.status,r.coverage,100*r.bias,label,
        ...r.ranks.slice(1,pension?9:6),...(pension?[r.groups*100,r.positions,...r.ends]:[])])]}]).toBlob()
}
export function evaluationPdf(rows:Summary[],label:string,pension:boolean){
  const canvas=document.createElement('canvas')
  canvas.width=1190;canvas.height=1684
  const c=canvas.getContext('2d')!
  const rect=(y:number,h:number,color:string)=>{c.fillStyle=color;c.fillRect(0,y,1190,h)}
  function line(v:string,x:number,y:number,max:number,size=25,color='#173934'){
    c.font='bold '+size+'px sans-serif';c.fillStyle=color;c.fillText(v,x,y,max)
  }
  rect(0,1684,'white');rect(0,230,'#103c38')
  line('행운번호     /     전략 평가',64,85,1060,44,'white')
  line(label,64,163,1060,32,'#adf9d9')
  const cols=[58,348,499,660,828,979,1150]
  function row(a:string[],y:number){a.forEach((v,j)=>line(v,cols[j]!,y,cols[j+1]!-cols[j]!-15))}
  row(['전략',pension?'끝자리':'일치','차이','당첨 장수','당첨률','진단'],300)
  rows.forEach((r,i)=>{
    const y=330+72*i
    if(i%2===0)rect(y,72,'#edf6f3')
    row([r.name,r.mean.toFixed(3),r.delta.toFixed(3),String(r.wins),(r.rate*100).toFixed(2)+'%',r.status],y+46)
  })
  line('전략당 '+rows[0]!.size.toLocaleString()+'장 · 차이는 같은 회차의 무작위 대비 한 장 평균입니다.',58,1480,1080)
  line(pension?'끝자리는 오른쪽부터 연속 일치한 길이이며, 보너스는 당첨 장수에 포함합니다.':'일치 개수는 보너스 번호를 제외한 본 번호 기준입니다.',58,1540,1080)
  line('시험 번호 성적입니다. 미래 당첨 가능성을 나타내지 않습니다.',58,1600,1080)
  const image=canvas.toDataURL('image/jpeg',.94)
  if(!image.startsWith('data:image/jpeg;base64,/9j/'))throw Error('JPEG 변환 실패')
  return pagePdf(Uint8Array.from(atob(image.split(',')[1]!),c=>c.charCodeAt(0)),1190,1684)
}
