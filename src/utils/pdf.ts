import type {monthlyReport} from './report'

// One A4 page with embedded JPEG. Track byte offsets, not JS string indices.
export function pagePdf(jpeg:Uint8Array<ArrayBuffer>,width:number,height:number){
  const parts:BlobPart[]=[]
  const offsets:number[]=[]
  let position=0
  function add(s:string){
    const bytes=new TextEncoder().encode(s)
    parts.push(bytes)
    position+=bytes.length
  }
  function object(body:string){
    offsets.push(position)
    add(offsets.length+' 0 obj\n'+body)
  }
  add('%PDF-1.4\n')
  object('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
  object('<< /Type /Pages /Count 1 /Kids [3 0 R] >>\nendobj\n')
  object('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im 4 0 R >> >> /Contents 5 0 R >>\nendobj\n')
  object('<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n')
  parts.push(jpeg)
  position+=jpeg.length
  add('\nendstream\nendobj\n')
  const draw='q 595 0 0 842 0 0 cm /Im Do Q\n'
  object('<< /Length '+draw.length+' >>\nstream\n'+draw+'endstream\nendobj\n')
  const start=position
  add('xref\n0 6\n0000000000 65535 f \n')
  offsets.forEach(n=>add(String(n).padStart(10,'0')+' 00000 n \n'))
  add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n')
  return new Blob(parts,{type:'application/pdf'})
}

export function summaryPdf(period:string,r:ReturnType<typeof monthlyReport>){
  const canvas=document.createElement('canvas')
  canvas.width=1190;canvas.height=1684
  const ctx=canvas.getContext('2d')!
  const money=(v:number)=>v.toLocaleString('ko-KR')+'원'
  ctx.fillStyle='white';ctx.fillRect(0,0,1190,1684)
  ctx.fillStyle='#102844';ctx.fillRect(0,0,1190,286)
  function line(value:string,y:number,size=32,color='#102844'){
    ctx.font='bold '+size+'px sans-serif'
    ctx.fillStyle=color
    ctx.fillText(value,84,y,1020)
  }
  line('행운번호     /     구매일 기준',110,34,'#9edde0')
  line(period+'   '+(period.length===4?'연간':'월간')+' 리포트',215,68,'white')
  line('구매 '+r.count+'장     ·     당첨 '+r.wins+'장     ·     대기 '+r.pending+'장',390)
  line('구매액   '+money(r.cost)+'     /     당첨금   '+money(r.prize),470)
  line((r.pending||r.unknown?'잠정 ':'')+'순손익    '+money(r.net),575,56,'#08786e')
  if(r.change!==null)line('직전 기간 대비 구매액    '+(r.change>0?'+':'')+money(r.change),650)
  r.games.forEach((g,i)=>line((g.game==='lotto'?'로또':'연금복권')+'   '+g.count+'장     구매 '+money(g.cost)+'     당첨 '+g.wins+'장  '+money(g.prize),780+70*i))
  line('등수별 당첨',980,40,'#08786e')
  line(r.ranks.slice(0,4).map(t=>(t.rank===8?'보너스':t.rank+'등')+'  '+t.count+'장').join('     ')||'당첨 기록 없음',1060)
  line(r.ranks.slice(4).map(t=>(t.rank===8?'보너스':t.rank+'등')+'  '+t.count+'장').join('     '),1140)
  line('당첨금은 세전이며 연금은 전체 지급액으로 계산합니다.',1420,28)
  line('대기 '+r.pending+'장과 금액 미확인 '+r.unknown+'장은 지출만 반영했습니다.',1480,28)
  line('동행복권 공식 결과와 복권 원본을 확인하세요.',1560,28)
  const raw=canvas.toDataURL('image/jpeg',.94)
  if(!raw.startsWith('data:image/jpeg;'))throw Error()
  return pagePdf(Uint8Array.from(atob(raw.split(',')[1]!),c=>c.charCodeAt(0)),canvas.width,canvas.height)
}
