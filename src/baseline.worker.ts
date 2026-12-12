import {repeated} from './utils/trial'
self.onmessage=({data})=>self.postMessage(repeated(data.game,data.rounds,data.seed))
