let writing=false
export function exportNative(json:string):Promise<boolean>{
  const bridge=(window as Window&{Lucky?:{exportJson(data:string):void}}).Lucky
  if(!bridge||writing||location.hostname!=='appassets.androidplatform.net')return Promise.resolve(false)
  writing=true
  return new Promise(resolve=>{
    function done(e:Event){
      writing=false
      window.removeEventListener('lucky-export',done)
      resolve((e as CustomEvent).detail===true)
    }
    window.addEventListener('lucky-export',done)
    try{bridge!.exportJson(json)}catch{done(new Event('error'))}
  })
}
