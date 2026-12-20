export const draftKey='lotto-random:sealed-drafts26'
export function cleanDraft(){
  const raw=localStorage.getItem(draftKey)
  if(!raw)return
  const expires=JSON.parse(raw).expires
  if(!Number.isSafeInteger(expires))throw Error('보관본 만료 정보 손상')
  if(expires<=Date.now())localStorage.removeItem(draftKey)
}
