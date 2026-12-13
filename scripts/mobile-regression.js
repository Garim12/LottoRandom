async page=>{
if(!page.url().startsWith('http://127.0.0.1:4193/LottoRandom/'))throw Error('isolated preview only')
const button=name=>page.getByRole('button',{name,exact:true}).first(),click=name=>button(name).click({timeout:3000}),text=()=>page.locator('body').innerText()
await page.setViewportSize({width:320,height:760})
await page.evaluate(()=>{localStorage.clear();localStorage.setItem('lotto-random:guide:v1','done')})
await page.reload()
const errors=[],out=[]
page.on('pageerror',e=>errors.push(e.message))
await click('번호 생성')
await click('번호 생성하기')
await click('게임 1 저장')
await page.getByRole('tab',{name:'로또'}).focus()
await page.keyboard.press('ArrowRight')
out.push(await page.evaluate(()=>document.activeElement.innerText))
await page.keyboard.press('ArrowLeft')
out.push(await button('게임 1 저장').isVisible())
await click('저장한 번호 보기')
await page.getByRole('dialog').getByRole('checkbox').first().check()
await click('보호')
out.push((await text()).includes('보호 중'))
await click('변경 취소')
await click('목록 닫기')
await click('전략')
for(const g of ['로또','연금']){
 await page.getByRole('tab',{name:g}).click()
 for(const n of ['요약','순위','실전','상세']){
  await click(n);await page.waitForTimeout(240)
  out.push([g,n,await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight])])
 }
}
await click('설정')
await page.waitForTimeout(250)
out.push((await text()).includes('시스템 관리 센터'))
if(out[0]!=='연금복권 720+'||!out[1]||!out[2]||!out.at(-1)||errors.length||out.slice(3,-1).some(row=>row[2][0]>320))throw Error(JSON.stringify({out,errors}))
out.push(await (async()=>{
await page.evaluate(async()=>{
 const s=await (await fetch('results-v1.json')).json()
 const d=s.lotto.draws.at(-1)
 const purchases=[0,1].map(i=>({id:crypto.randomUUID(),slip:'a'.repeat(32),date:d.date,game:'lotto',round:d.round,code:d.numbers.map(n=>String(n).padStart(2,'0')).join(''),strategy:'manual',cost:1000}))
 localStorage.setItem('lotto-random:purchases:v1',JSON.stringify({version:1,purchases}))
})
await page.reload()
await click('내 복권')
const sums=page.locator('summary').filter({hasText:/입금 0원/})
await sums.nth(0).click()
await sums.nth(1).click()
const fields=page.getByLabel('입금액',{exact:true})
await fields.nth(0).fill('12345')
if(await fields.nth(1).inputValue()!=='')throw Error('입금액 공유')
await fields.nth(1).fill('987')
await page.getByRole('button',{name:'입금 추가',exact:true}).nth(0).click()
const after = await page.evaluate(()=>JSON.parse(localStorage.getItem('lotto-random:purchases:v1')).purchases.map(t=>[t.payments?.[0]?.amount??0,!!t.claimed]))
if(after[0][0]!==12345||after[1][0]!==0||await fields.nth(1).inputValue()!=='987')throw Error('다른 줄 변경')
return after
})())
return out
}
