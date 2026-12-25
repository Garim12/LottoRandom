// Checks that the redesign kept earlier functions. Reports every failure instead of stopping at the first.
async page=>{
  if(!page.url().startsWith('http://127.0.0.1:4193/LottoRandom/'))throw Error('isolated preview only')
  page.setDefaultTimeout(2500)
  const failed=[],passed=[],errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const click=(name,exact=true)=>page.getByRole('button',{name,exact}).filter({visible:true}).first().click()
  const seen=name=>page.getByRole('button',{name}).filter({visible:true}).count()
  const body=()=>page.locator('body').innerText()
  const back=()=>page.evaluate(()=>window.dispatchEvent(new Event('lucky-back',{cancelable:true})))
  const slip='00000000-0000-4000-8000-000000000001'
  const buy=(id,date,round,code,more={})=>({id:'00000000-0000-4000-9000-00000000000'+id,date,round,game:code.length===12?'lotto':'pension',code,cost:1000,strategy:'random',...more})
  const start=async(purchases=[],more={})=>{
    await page.evaluate(([purchases,more])=>{
      localStorage.clear();sessionStorage.clear()
      localStorage.setItem('lotto-random:guide:v1','done')
      if(purchases.length)localStorage.setItem('lotto-random:purchases:v1',JSON.stringify({version:1,purchases}))
      for(const [k,v] of Object.entries(more))localStorage.setItem(k,JSON.stringify(v))
    },[purchases,more])
    await page.reload();await page.waitForTimeout(250)
    await page.evaluate(()=>{window.asked=[];window.answer=true;window.confirm=m=>{window.asked.push(m);return window.answer}})
  }
  const check=async(name,run)=>{
    try{const r=await run();if(r!==true)throw Error('got '+JSON.stringify(r));passed.push(name)}
    catch(e){failed.push(name+' · '+String(e.message).split('\n').slice(0,4).join(' ').replace(/\u001b\[\d+m/g,'').slice(0,260))}
  }
  await page.setViewportSize({width:390,height:844})

  await check('saved lists stay on home when this month is hidden',async()=>{
    await start([],{'lotto-random:home:v1':{order:['actions','draws','mine','week'],hidden:['mine','week']}})
    await page.evaluate(()=>{window.prompt=()=>'시험 목록'})
    await click('내 복권');await page.locator('summary').filter({hasText:'필터 더 보기'}).click()
    await click('홈에 목록 저장');await click('홈')
    return await seen('시험 목록')>0&&await seen('시험 목록 목록에서 빼기')>0
  })
  await check('the screen can be covered from every main screen',async()=>{
    await start()
    const missing=[]
    const look=async name=>{if(!await seen('화면 가리기'))missing.push(name)}
    await look('home');await click('번호');await look('numbers')
    await click('5게임 만들기');await look('result')
    await click('화면 가리기');await click('화면 다시 보기');await back()
    await click('내 복권');await look('book');await click('산 복권 등록하기');await look('register')
    await page.getByLabel(/^구매 번호/).fill('1 2 3 4 5 6')
    if(!missing.length){await click('화면 가리기');await click('화면 다시 보기')}
    if(await page.getByLabel(/^구매 번호/).inputValue()!=='1 2 3 4 5 6')missing.push('typed numbers')
    await click('전략');await look('strategy')
    return missing.length?missing:true
  })
  await check('each month keeps its own typed budget',async()=>{
    await start();await click('전체');await click(/^구매 달력과 예산/,false)
    await click('예산 설정');await page.getByLabel(/^월 예산/).fill('80000')
    await click('다음 달');await click('예산 설정');await click('취소');await click('이전 달')
    return await page.getByLabel(/^월 예산/).inputValue()==='80000'
  })
  await check('a typed budget survives going back',async()=>{
    await start()
    const open=async()=>{await click('전체');await click(/^구매 달력과 예산/,false)}
    await open();await click('예산 설정')
    await page.getByLabel(/^월 예산/).fill('80000');await back();await open()
    const kept=await page.getByLabel(/^월 예산/).inputValue()
    await click('예산 저장')
    return kept==='80000'&&(await body()).includes('80,000원 · 수정')||kept
  })
  // Built from the draws the app shows, so the checks still hold after new results are added.
  await start()
  const shown=await page.locator('section').filter({has:page.getByRole('heading',{name:'최근 당첨번호'})}).innerText()
  const [,round,balls]=shown.match(/로또 (\d+)회\s+\d+월 \d+일\s+((?:\d+\s+){6}\+\s+\d+)/)
  const drawn=balls.match(/\d+/g).map(Number),lotto=+round,pension=+shown.match(/연금복권 (\d+)회/)[1]
  const rest=Array.from({length:45},(_,i)=>i+1).filter(n=>!drawn.includes(n))
  const hit=n=>[...drawn.slice(0,n),...rest.slice(0,6-n)].sort((a,b)=>a-b).map(n=>String(n).padStart(2,'0')).join('')
  const bought=new Date(Date.UTC(2002,11,7)+((lotto-1)*7-5)*86400000).toISOString().slice(0,10)
  const today=new Date(Date.now()+32400000).toISOString().slice(0,10)
  const prior=[
    buy('a',bought,lotto,hit(3),{slip}),buy('b',bought,lotto,hit(0),{slip}),buy('c',bought,lotto,hit(4),{slip,claimed:true}),
    buy('d',today,pension+1,'1012345'),buy('e',today,lotto+1,'010203040506'),
  ]
  await check('the home card opens the product it counts',async()=>{
    await start(prior);await click('로또')
    const count=await page.getByRole('button',{name:/추첨을 기다려요/}).innerText()
    await page.getByRole('button',{name:/추첨을 기다려요/}).click();await page.waitForTimeout(300)
    const list=await page.locator('summary.list-row').allInnerTexts()
    return /1게임/.test(count)&&list.length===1&&list[0].includes('로또')||[count,list]
  })
  await check('the home card does not call all-time counts a month',async()=>{
    await start(prior)
    return await page.getByRole('heading',{name:/^\d+월 내 복권$/}).count()===0
  })
  const dates=()=>page.locator('.pair25 input[type=date]').evaluateAll(all=>all.map(i=>i.value))
  const records=()=>page.locator('summary').filter({hasText:'게임별 기록'}).click()
  const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('lotto-random:purchases:v1')).purchases)
  const asked=()=>page.evaluate(()=>window.asked.length)
  const answer=v=>page.evaluate(v=>{window.answer=v},v)
  const older=[...prior,buy('9',new Date(Date.now()-40*86400000).toISOString().slice(0,10),lotto-5,'020304050607')]
  await check('the spending row opens the same product, month and sum',async()=>{
    await start(older);await click('내 복권');await click('백업');await click('홈');await click('로또')
    const row=await page.getByRole('button',{name:/이번 달에 쓴 돈/}).innerText()
    await page.getByRole('button',{name:/이번 달에 쓴 돈/}).click();await page.waitForTimeout(300)
    const sum=row.match(/[\d,]+원/)[0],games=+row.match(/(\d+)게임/)[1],text=await body()
    const spent=text.match(/월 로또에 쓴 돈\s+([\d,]+원)/)?.[1]
    const listed=text.match(/\d+장, (\d+)게임/)?.[1]
    const [from,to]=await page.locator('.pair25 input[type=date]').evaluateAll(all=>all.map(i=>i.value))
    if(from!==today.slice(0,7)+'-01'||to.slice(0,7)!==today.slice(0,7)||new Date(Date.parse(to)+86400000).getUTCDate()!==1)return [from,to]
    if(spent!==sum||+listed!==games)return [row,spent,listed]
    await page.locator('summary').filter({hasText:'필터 적용 중'}).click();await click('필터 해제')
    const all=async()=>{const t=await body();return [t.match(/\d+장, \d+게임/)?.[0],t.match(/월에 쓴 돈\s+[\d,]+원/)?.[0]].join()}
    const released=await all();await click('백업');await click('용지');await page.waitForTimeout(200)
    return released.startsWith('4장, 6게임,')&&await all()===released||[released,await all()]
  })
  await check('a new ticket is listed even when the list was narrowed',async()=>{
    await start(older);await click('로또');await page.getByRole('button',{name:/이번 달에 쓴 돈/}).click()
    await page.getByRole('button',{name:'안 받은 당첨금',exact:true}).click()
    await click('산 복권 등록하기');await page.getByLabel(/^구매 번호/).fill('11 12 13 24 35 36');await click('저장하기');await page.waitForTimeout(300)
    return /5장, 7게임/.test(await body())||(await body()).match(/\d+장, \d+게임/)?.[0]
  })
  await check('the week report opens the tickets of that week',async()=>{
    const day=await page.evaluate(()=>new Date(Date.now()+32400000).toISOString().slice(0,10))
    await start([buy('7',day,pension+1,'1012345'),...older],{'lotto-random:home:v1':{order:['week','actions','draws','mine'],hidden:[]}})
    const week=(await page.locator('main .weekly').innerText()).match(/\d{4}\.\d\d\.\d\d/g).slice(0,2).map(d=>d.replaceAll('.','-'))
    await page.locator('main .weekly .cta24').first().click();await page.waitForTimeout(200)
    const range=await dates(),t=await body()
    return /[1-9]\d*장, [1-9]\d*게임/.test(t)&&range.join()===week.join()||[t.match(/\d+장, \d+게임/)?.[0],range,week]
  })
  await check('clearing the filters clears the state too',async()=>{
    await start(older);await click('로또');await page.getByRole('button',{name:/추첨을 기다려요/}).click()
    await page.locator('summary').filter({hasText:'필터 적용 중'}).click();await click('필터 해제')
    return /4장, 6게임/.test(await body())||(await body()).match(/\d+장, \d+게임/)?.[0]
  })
  const planned=buy('a',bought,lotto,hit(3),{slip,expected:10000,periods:2,schedule:[{day:today,amount:5000}]})
  await check('changing a number asks before clearing planned payments',async()=>{
    await start([planned]);await click('내 복권');await page.locator('summary').filter({hasText:'게임별 기록'}).click()
    await click('수정');await page.getByLabel(/^구매 번호/).fill('11 12 13 24 35 36')
    await page.evaluate(()=>{window.answer=false});await click('수정 저장');await page.waitForTimeout(200)
    const kept=await page.evaluate(()=>JSON.parse(localStorage.getItem('lotto-random:purchases:v1')).purchases[0])
    const asked=await page.evaluate(()=>window.asked.length)
    await page.evaluate(()=>{window.answer=true});await page.getByLabel(/^구매 번호/).fill(hit(3).match(/../g).join(' '))
    await page.getByLabel('한 장 금액(원)').fill('2000');await click('수정 저장');await page.waitForTimeout(200)
    const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('lotto-random:purchases:v1')).purchases[0])
    const quiet=await page.evaluate(()=>window.asked.length)
    return asked===1&&kept.expected===10000&&kept.schedule.length===1&&quiet===1&&after.cost===2000&&after.schedule.length===1||[asked,kept,quiet,after]
  })
  await check('changing a number asks before losing a typed payment',async()=>{
    await start([buy('a',bought,lotto,hit(3),{slip})]);await click('내 복권')
    await page.locator('main summary.list-row').first().click();await page.locator('summary').filter({hasText:/^입금 0원/}).click()
    await page.getByLabel('입금액',{exact:true}).fill('5000')
    const change=async code=>{await click('수정');await page.getByLabel(/^구매 번호/).fill(code.match(/../g).join(' '));await click('수정 저장');await page.waitForTimeout(200)}
    await records();await answer(false);await change('111213243536')
    const kept=(await stored())[0].code===hit(3)&&await asked()===1
    if(!kept)return [(await stored())[0].code,await asked()]
    await answer(true);await click('수정 저장');await page.waitForTimeout(200);const moved=(await stored())[0].code
    if(!await page.getByRole('button',{name:'수정',exact:true}).filter({visible:true}).count())await records()
    await change(hit(3))
    if(!await page.getByLabel('입금액',{exact:true}).count())return 'no payment field'
    return moved==='111213243536'&&await page.getByLabel('입금액',{exact:true}).inputValue()===''||[moved,await page.getByLabel('입금액',{exact:true}).inputValue()]
  })
  await check('deleting a planned payment asks first',async()=>{
    await start([planned]);await click('내 복권')
    await page.locator('main summary.list-row').first().click();await page.locator('summary').filter({hasText:/^입금 0원/}).click()
    await answer(false);await click('예정 삭제');await page.waitForTimeout(200)
    const kept=(await stored())[0].schedule.length,times=await asked()
    await answer(true);await click('예정 삭제');await page.waitForTimeout(200)
    return kept===1&&times===1&&(await stored())[0].schedule.length===0||[kept,times]
  })
  await check('switching the product asks before clearing typed numbers',async()=>{
    await start();await click('내 복권');await click('산 복권 등록하기');await page.getByLabel(/^구매 번호/).fill('1 2 3 4 5 6')
    await page.evaluate(()=>{window.answer=false});await page.getByLabel('복권 종류').selectOption('pension')
    const kept=[await page.getByLabel('복권 종류').inputValue(),await page.getByLabel(/^구매 번호/).inputValue()].join()
    await page.evaluate(()=>{window.answer=true});await page.getByLabel('복권 종류').selectOption('pension')
    const changed=[await page.getByLabel('복권 종류').inputValue(),await page.getByLabel(/^구매 번호/).inputValue()].join()
    return kept==='lotto,1 2 3 4 5 6'&&changed==='pension,'||[kept,changed]
  })
  await check('a batch edit does not carry over to other games',async()=>{
    await start(prior);await click('내 복권');await records()
    await page.getByLabel('이 기록 선택').first().check();await page.getByLabel('일괄 금액').fill('2200');await page.getByLabel('이 기록 선택').first().uncheck()
    await page.getByLabel('이 기록 선택').nth(1).check()
    const cost=await page.getByLabel('일괄 금액').inputValue()
    return cost===''||cost
  })
  await check('leaving asks before losing a batch edit',async()=>{
    await start(prior);await click('내 복권');await records()
    await page.getByLabel('이 기록 선택').first().check();await page.getByLabel('일괄 금액').fill('2200')
    await click('산 복권 등록하기');await back();await page.waitForTimeout(200)
    if(await asked())return 'asked for an untouched form'
    if(!await page.getByLabel('일괄 금액').isVisible())await records()
    const kept=await page.getByLabel('일괄 금액').inputValue()
    await answer(false);await click('홈');await page.waitForTimeout(200)
    return kept==='2200'&&await asked()===1&&await page.getByLabel('일괄 금액').inputValue()==='2200'||[kept,await asked()]
  })
  await check('a new ticket stays in view when the list already fits it',async()=>{
    const many=Array.from({length:10},(_,i)=>buy(i,today,lotto+1,'0102030405'+(10+i),{slip:slip.slice(0,-1)+i}))
    await start(many);await click('내 복권');await page.locator('summary').filter({hasText:'필터 더 보기'}).click()
    await page.locator('main label').filter({hasText:/^복권/}).locator('select').selectOption('pension')
    await click('산 복권 등록하기');await page.getByLabel('복권 종류').selectOption('pension')
    await page.getByLabel('구매일',{exact:true}).fill(new Date(Date.now()+32400000-86400000).toISOString().slice(0,10))
    await page.getByLabel(/^구매 번호/).fill('1조 012345');await click('저장하기');await page.waitForTimeout(300)
    const rows=await page.locator('main summary.list-row').allInnerTexts()
    return rows.some(t=>t.includes('연금'))||rows.length
  })
  await check('the report filter leaves a batch edit alone',async()=>{
    await start(prior);await click('내 복권');await page.locator('summary').filter({hasText:'게임별 기록'}).click()
    await page.getByLabel('이 기록 선택').first().check();await page.getByLabel('일괄 금액').fill('2200')
    await click('결산');await page.getByLabel('복권 필터').selectOption('lotto');await click('용지')
    await page.locator('summary').filter({hasText:'게임별 기록'}).click()
    return await page.getByLabel('일괄 금액').inputValue()==='2200'
  })
  await check('an unclaimed slip shows every game it marks as checked',async()=>{
    await start(prior);await click('내 복권');await click('안 받은 당첨금',false)
    await page.locator('summary.list-row').first().click()
    const lines=await page.locator('strong').filter({hasText:/^[A-E]줄/,visible:true}).count()
    await click('이 용지 확인 완료')
    const seen=await page.evaluate(()=>JSON.parse(localStorage.getItem('lotto-random:purchases:v1')).purchases.filter(p=>p.seen).length)
    return lines===3&&seen===3||[lines,seen]
  })
  await check('an empty filter still shows its total',async()=>{
    await start([buy('e',today,lotto+1,'010203040506')]);await click('내 복권');await click('안 받은 당첨금',false)
    const box=await page.getByRole('status').filter({hasText:'0장, 0게임'}).first().boundingBox()
    return !!box&&box.width>20
  })
  await check('changed form fields ask before leaving',async()=>{
    await start();await click('내 복권');await click('산 복권 등록하기');await back()
    const quiet=await page.evaluate(()=>window.asked.length)
    await click('산 복권 등록하기');await page.getByLabel('한 장 금액(원)').fill('2200')
    await page.evaluate(()=>{window.answer=false});await back()
    return quiet===0&&await page.evaluate(()=>window.asked.length)===1&&await page.getByLabel('한 장 금액(원)').inputValue()==='2200'
  })
  await check('search covers both products whatever the report filter is',async()=>{
    await start(prior);await click('내 복권');await click('결산');await page.getByLabel('복권 필터').selectOption('lotto')
    await click('구매 내역 검색');await page.waitForTimeout(200);await page.getByLabel('구매 내역 검색').last().fill('012345');await page.waitForTimeout(200)
    const text=await page.locator('details').filter({hasText:'게임별 기록'}).last().innerText()
    await page.locator('summary').filter({hasText:'같은 번호 구매 이력',visible:true}).click()
    await page.waitForTimeout(200)
    const same=(await body()).match(/같은 번호 구매 \d+장/)?.[0]
    return /검색 결과 1게임/.test(text)&&text.includes('연금')&&same==='같은 번호 구매 1장'||[same,text]
  })
  await check('loaded numbers do not keep the last overlap note',async()=>{
    await start();await click('번호');await page.getByLabel(/^공통 번호 줄이기/).check();await click('5게임 만들기')
    const before=(await body()).includes('최대 겹침');await back()
    await page.getByRole('button',{name:/저장한 번호 보기/}).click()
    await page.getByRole('dialog').getByRole('button',{name:'최근 만든 번호',exact:true}).click()
    await page.getByRole('dialog').getByRole('button',{name:'불러오기'}).first().click();await page.waitForTimeout(200)
    return before&&!(await body()).includes('최대 겹침')
  })
  await check('the unclaimed list names the unclaimed rank',async()=>{
    await start(prior);await click('내 복권');await click('안 받은 당첨금',false)
    const row=await page.locator('summary.list-row').first().innerText()
    return row.includes('5등 당첨')||row
  })
  await check('ticket totals are visible',async()=>{
    await start(prior);await click('내 복권')
    const box=await page.getByRole('status').filter({hasText:'장'}).first().boundingBox()
    return !!box&&box.width>20&&box.height>10
  })
  await check('home says when the draw data was collected',async()=>{
    await start()
    return /당첨번호는 로또 \d+월 \d+일 \d+:\d+, 연금복권 \d+월 \d+일 \d+:\d+에 가져왔어요/.test(await body())
  })
  await check('simple mode can show the week on home',async()=>{
    await start();await click('전체');await click(/^색과 사용 방식/,false);await click('간편 모드')
    await back();await click(/^홈 화면 편집/,false)
    await page.getByLabel('주간 결산과 한도',{exact:true}).check()
    await click('홈');await page.waitForTimeout(300)
    return (await body()).includes('주간 결산')
  })
  await check('the week switch in simple mode leaves the expert layout alone',async()=>{
    await start();await click('전체');await click(/^홈 화면 편집/,false);await click('기본 배치로 되돌리기')
    const {order}=await page.evaluate(()=>JSON.parse(localStorage.getItem('lotto-random:home:v1')))
    const mine={order:['draws',...order.filter(k=>k!=='draws')],hidden:order.filter(k=>k!=='week')}
    await start([],{'lotto-random:home:v1':mine})
    const mode=async name=>{await click('전체');await click(/^색과 사용 방식/,false);await click(name);await back()}
    const week=async on=>{await click('전체');await click(/^홈 화면 편집/,false);await page.getByLabel('주간 결산과 한도',{exact:true}).setChecked(on);await click('홈');await page.waitForTimeout(200);return (await body()).includes('주간 결산')}
    await mode('간편 모드');const off=await week(false)
    await mode('전문가 모드');await page.reload();await page.waitForTimeout(300)
    const cards=await page.locator('main section.card').count(),numbers=await seen('번호 만들기')
    await mode('간편 모드');const on=await week(true)
    const now=await page.evaluate(()=>JSON.parse(localStorage.getItem('lotto-random:home:v1')))
    return !off&&on&&cards===1&&numbers===1&&now.order.join()===mine.order.join()&&[...now.hidden].sort().join()===[...mine.hidden].sort().join()||[off,on,cards,numbers,now]
  })
  await check('redrawing part of a result asks first',async()=>{
    await start();await click('번호');await click('5게임 만들기')
    const games=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('lotto-random:v1')??'null')?.history?.length??document.querySelectorAll('#lotto-panel .lotto-ball').length)
    await page.evaluate(()=>{window.answer=false})
    const text=()=>page.locator('#lotto-panel').innerText()
    const before=await text(),count=await games()
    await click('게임 2 더 보기');await click('이 게임만 다시 만들기')
    const lotto=await page.evaluate(()=>window.asked.length),same=await text()===before&&await games()===count
    await back();await back();await click('번호');await page.getByRole('tab',{name:/연금/}).click()
    await click('1장');await click('1장 만들기');await click('조만 다시');await click('번호만 다시')
    const all=await page.evaluate(()=>window.asked.length)
    return lotto===1&&same&&all===3||[lotto,same,all]
  })
  await check('fixed and excluded numbers clear together',async()=>{
    await start();await click('번호')
    await click(/^꼭 넣을 번호/,false);await page.getByRole('button',{name:/^1번/}).filter({visible:true}).click();await back()
    await click(/^뺄 번호/,false);await page.getByRole('button',{name:/^2번/}).filter({visible:true}).click()
    await click('꼭 넣을 번호와 뺄 번호 모두 지우기');await back()
    const rows=await page.locator('#lotto-panel .list-row').filter({hasText:/^(꼭 넣을 번호|뺄 번호)/}).allInnerTexts()
    return rows.length===2&&rows.every(r=>r.includes('없음'))||rows
  })
  await check('expert mode keeps the shortcuts by purpose',async()=>{
    await start();await click('전체');await click(/^색과 사용 방식/,false);await click('전문가 모드');await click('번호')
    const row=async(panel,label)=>(await page.locator(panel+' .list-row').filter({hasText:label}).first().innerText()).replace(/\s+/g,' ')
    const out=[]
    await click(/^고르는 방식/,false);await click('지난 통계로 고르기');await back();out.push(await row('#lotto-panel',/^\s*전략/))
    await click(/^고르는 방식/,false);await click('여러 기준 섞기');await back();out.push(await row('#lotto-panel',/^\s*전략/))
    await click(/^고르는 방식/,false);await click('정한 번호 넣기')
    out.push(String(await page.getByRole('dialog',{name:'꼭 넣을 번호를 골라 주세요'}).count()));await back()
    out.push(await row('#lotto-panel','고르는 방식'))
    await page.getByRole('tab',{name:/연금/}).click()
    await click(/^고르는 방식/,false);await click('여러 기준 섞기');await back()
    await click(/^고르는 방식/,false);await click('모든 조 고르기')
    out.push(await row('#pension-panel','고르는 방식'),String(await seen('5장 세트 만들기')))
    await click(/^고르는 방식/,false);await click('끝자리 나누기');out.push(String(await seen('분산 5장 만들기')))
    return /빈도/.test(out[0])&&/커스텀/.test(out[1])&&out[2]==='1'&&/기본 무작위/.test(out[3])&&/기본 무작위/.test(out[4])&&out[5]==='1'&&out[6]==='1'||out
  })
  // Last: the fake clock stays installed for the rest of the session.
  await check('week and month labels follow midnight',async()=>{
    await page.clock.install({time:new Date('2027-01-03T23:58:00+09:00')})
    await start([buy('f','2026-12-31',1257,'010203040506')]);await click('내 복권')
    const before=await page.locator('h3').filter({hasText:/주$|월$/}).first().innerText()
    await page.clock.fastForward(180000);await page.waitForTimeout(200)
    const after=await page.locator('h3').filter({hasText:/주$|월$/}).first().innerText()
    for(let i=0;i<2;i++)await page.clock.fastForward(15*86400000)
    await page.waitForTimeout(200)
    const month=(await body()).includes('2월에 쓴 돈')
    return before==='이번 주'&&after==='지난주'&&month||[before,after,month]
  })
  await check('a form opened after midnight starts with today',async()=>{
    await click('산 복권 등록하기')
    const [value,now]=[await page.getByLabel('구매일',{exact:true}).inputValue(),await page.evaluate(()=>new Date(Date.now()+32400000).toISOString().slice(0,10))]
    return value===now||[value,now]
  })
  await check('the month list follows the month it was opened for',async()=>{
    const day=await page.evaluate(()=>new Date(Date.now()+32400000).toISOString().slice(0,10))
    await start([buy('f',day,1262,'010203040506'),buy('e',day,353,'1012345')]);await click('로또');await page.getByRole('button',{name:/이번 달에 쓴 돈/}).click();await page.waitForTimeout(200)
    const read=async()=>{const t=await body();return [t.match(/(\d+월) 로또에 쓴 돈\s+([\d,]+원)/)?.slice(1).join(),t.match(/\d+장, \d+게임/)?.[0],...await page.locator('.pair25 input[type=date]').evaluateAll(all=>all.map(i=>i.value))].join(' ')}
    const before=await read()
    for(let i=0;i<2;i++)await page.clock.fastForward(14*86400000)
    await page.waitForTimeout(200);const after=await read()
    return before==='2월,1,000원 1장, 1게임 2027-02-01 2027-02-28'&&after==='3월,0원 0장, 0게임 2027-03-01 2027-03-31'||[before,after]
  })
  for(const saved of [false,true])await check('a month '+(saved?'from a saved list':'typed by hand')+' keeps its dates',async()=>{
    const day=await page.evaluate(()=>new Date(Date.now()+32400000).toISOString().slice(0,10))
    const range=[day.slice(0,8)+'01',new Date(Date.UTC(+day.slice(0,4),+day.slice(5,7),0)).toISOString().slice(0,10)]
    await start([buy('f',day,1262,'010203040506')])
    await page.evaluate(()=>{window.prompt=()=>'시험 목록'})
    await click('내 복권');await page.locator('summary').filter({hasText:'필터 더 보기'}).click()
    await page.getByLabel('산 날 시작').fill(range[0]);await page.getByLabel('산 날 끝').fill(range[1])
    if(saved){await click('홈에 목록 저장');await click('홈');await click('시험 목록',false);await page.waitForTimeout(200)}
    const before=await dates()
    for(let i=0;i<3;i++)await page.clock.fastForward(11*86400000)
    await page.waitForTimeout(200);const after=await dates(),month=(await body()).match(/(\d+)월에 쓴 돈/)?.[1]
    return before.join()===range.join()&&after.join()===range.join()&&+month!==+day.slice(5,7)||[range,before,after,month]
  })
  if(errors.length)failed.push('page errors · '+errors.join(' / '))
  if(failed.length)throw Error(failed.length+' failed\n'+failed.join('\n')+'\npassed '+passed.length)
  return passed
}
