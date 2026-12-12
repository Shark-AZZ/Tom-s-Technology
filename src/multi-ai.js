import {progressLines} from '../shared/games/progress.js';
import {maximumBudget} from '../shared/games/think-budget.js';
import {externalGameAi} from '../shared/games/api.js';
import {builtinMove,analyzeBrowser,cancelBuiltinAi} from './stockfish-client.js';
import {explainHint,explainMove} from '../server/commentary.js';
import {moveFromUci} from '../server/ai-profiles.js';
import {chooseAi} from '../server/ai-engine.js';
let worker=null,generation=0,rejectPending;
export function cancelMultiAi(){generation++;worker?.terminate();worker=null;rejectPending?.(new DOMException('已取消','AbortError'));rejectPending=null;cancelBuiltinAi();}
export async function multiAnalyze(view,fen,level='maximum',config={},signal){const token=generation;let baseline;
 if(view.kind==='chess'&&!view.hidden){if(config.apiKey){let active=true;const reference=analyzeBrowser(fen,level,{builtin:!!config.adaptive,adaptive:config.adaptive,time:level==='maximum'?maximumBudget(view):undefined,history:view.history,onProgress:row=>{if(active&&token===generation)config.onProgress?.({lines:explainMove(fen,moveFromUci(row.uci),row).map((s,i)=>i===0?s+'（引擎参考）':s),depth:row.depth});}});reference.catch(()=>{});try{return await chooseAi(fen,{...config,enabled:true,difficulty:level,commentary:true,battle:!!config.battle,analyze:()=>reference,signal});}finally{active=false;if(token===generation)cancelBuiltinAi();}}const result=await builtinMove(fen,level,{history:view.history,adaptive:config.adaptive,variety:!!config.difficulty,time:level==='maximum'?maximumBudget(view):undefined,onProgress:row=>config.onProgress?.({lines:explainMove(fen,moveFromUci(row.uci),row),depth:row.depth})});baseline={...result,text:explainHint(fen,{best:result.move.from+result.move.to+(result.move.promotion||''),rows:[]}),commentary:result.commentary||explainMove(fen,result.move)};}
 else baseline=await new Promise((resolve,reject)=>{worker?.terminate();worker=new Worker(new URL('./multi-worker.js',import.meta.url),{type:'module'});rejectPending=reject;worker.onmessage=({data})=>{if(data.progress){if(token===generation)config.onProgress?.({lines:progressLines(view,data.progress),depth:data.progress.depth});return;}worker.terminate();worker=null;rejectPending=null;data.ok?resolve(data):reject(Error(data.message));};worker.onerror=e=>{worker?.terminate();worker=null;rejectPending=null;reject(Error(e.message));};worker.postMessage({view,level,adaptive:config.adaptive});});
 if(token!==generation)throw new DOMException('已取消','AbortError');if(!config.apiKey)return baseline;
 const external=await externalGameAi(view,{...config,difficulty:level},baseline.move,signal);return {...baseline,...external,selectedScore:baseline.rootScores?.find(r=>r.move.from===external.move.from&&r.move.to===external.move.to)?.score??null,commentary:external.commentary||baseline.commentary};
}
