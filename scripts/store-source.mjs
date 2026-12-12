import { parse } from 'csv-parse/sync'

async function get(url, options) {
  const res = await fetch(url,{...options,signal:AbortSignal.timeout(15000)})
  if (!res.ok) throw Error('판매점 자료 HTTP '+res.status)
  return res
}

export async function officialStores() {
  const portal = 'https://www.data.go.kr'
  const page = await (await get(portal+'/data/15086355/fileData.do')).text()
  const date = page.match(/복권판매점 목록_(\d{4})(\d{2})(\d{2})/)?.slice(1).join('-')
  const id = page.match(/fn_fileDataDown\('15086355',\s*'(uddi:[a-f0-9-]+)'/)?.[1]
  if (!id || !date) throw Error('공공데이터 판매점 자료를 확인할 수 없습니다.')
  const body = new URLSearchParams({publicDataDetailPk:id,publicDataPk:'15086355',atchFileId:'',fileDetailSn:'1',publicDataTyCode:'PR0051'})
  const file = await (await get(portal+'/tcs/dss/selectFileDataDownload.do',{method:'POST',body})).json()
  if (!file.status || !/^FILE_\d+$/.test(file.atchFileId) || !/^\d+$/.test(file.fileDetailSn)) throw Error('판매점 파일 식별 실패')
  const params = new URLSearchParams({atchFileId:file.atchFileId,fileDetailSn:file.fileDetailSn})
  const bytes = await (await get(portal+'/cmm/cmm/fileDownload.do?'+params)).arrayBuffer()
  let csv
  try { csv=new TextDecoder('utf-8',{fatal:true}).decode(bytes) }
  catch { csv=new TextDecoder('euc-kr',{fatal:true}).decode(bytes) }
  const sales=parse(csv,{columns:true,skip_empty_lines:true,bom:true})
  if (!sales.every(s=>['1','2'].includes(s.판매점종류))) throw Error('판매점 종류 확인 필요')
  const [winners,others] = await Promise.all(['data','all'].map(async kind=>
    (await get('https://www.lottodraw.kr/store-map-'+kind+'.json')).json()))
  return {date,sales,winners,others}
}
