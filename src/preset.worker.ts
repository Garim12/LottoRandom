import {replay,type Request} from './utils/replay'
self.onmessage=(e:MessageEvent<Request>)=>{
  try{
    const result=replay(e.data,n=>self.postMessage({progress:n}))
    self.postMessage({result})
  }catch(error){self.postMessage({error:(error as Error).message})}
}
