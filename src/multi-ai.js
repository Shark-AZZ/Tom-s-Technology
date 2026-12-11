import {externalGameAi} from '../shared/games/api.js';
import {builtinMove,analyzeBrowser,cancelBuiltinAi} from './stockfish-client.js';
import {explainHint,explainMove} from '../server/commentary.js';
import {moveFromUci} from '../server/ai-profiles.js';
import {chooseAi} from '../server/ai-engine.js';
let worker=null,generation=0,rejectPending;
export function cancelMultiAi(){generation++;worker?.terminate();worker=null;rejectPending?.(new DOMException('已取消','AbortError'));rejectPending=null;cancelBuiltinAi();}
export async function multiAnalyze(view,fen,level='maximum',config={},signal){const token=generation;let baseline;
 if(view.kind==='chess'&&!view.hidden){if(config.apiKey)return chooseAi(fen,{...config,enabled:true,difficulty:level,commentary:true,battle:!!config.battle,analyze:analyzeBrowser,signal});const result=await builtinMove(fen,level,{history:view.history,variety:!!config.difficulty});baseline={...result,text:explainHint(fen,{best:result.move.from+result.move.to+(result.move.promotion||''),rows:[]}),commentary:result.commentary||explainMove(fen,result.move)};}
 else baseline=await new Promise((resolve,reject)=>{worker?.terminate();worker=new Worker(new URL('./multi-worker.js',import.meta.url),{type:'module'});rejectPending=reject;worker.onmessage=({data})=>{worker.terminate();worker=null;rejectPending=null;data.ok?resolve(data):reject(Error(data.message));};worker.onerror=e=>{worker?.terminate();worker=null;rejectPending=null;reject(Error(e.message));};worker.postMessage({view,level});});
 if(token!==generation)throw new DOMException('已取消','AbortError');if(!config.apiKey)return baseline;
 const external=await externalGameAi(view,{...config,difficulty:level},baseline.move,signal);return {...baseline,...external,commentary:external.commentary||baseline.commentary};
}
