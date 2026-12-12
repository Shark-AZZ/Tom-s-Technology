import {analyzeGame} from '../shared/games/search.js';
self.onmessage=async({data})=>{try{self.postMessage({id:data.id,ok:true,...await analyzeGame(data.view,data.level,{adaptive:data.adaptive,onProgress:update=>self.postMessage({id:data.id,progress:update})})});}catch(e){self.postMessage({id:data.id,ok:false,message:e.message});}};
