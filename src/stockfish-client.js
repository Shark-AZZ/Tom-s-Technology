import {explainMove} from '../server/commentary.js';
import {analyzeUci} from '../server/stockfish-uci.js';
import {moveFromUci,strongestLevel,builtinCandidate} from '../server/ai-profiles.js';
import {createWarmEngine} from './warm-engine.js';
import {maximumOpening} from '../server/engine-position.js';
let active=null;
const engines=new Map();
export function cancelBuiltinAi(){active?.abort();active=null;}
export async function analyzeBrowser(fen,level,options={}){
 cancelBuiltinAi();const controller=new AbortController();active=controller;
 try{const key=level===strongestLevel?'maximum':'regular';if(!engines.has(key))engines.set(key,createWarmEngine((line,error)=>{
  const worker=new Worker(new URL('engine/stockfish-19-lite-single.js',document.baseURI));
  worker.onmessage=e=>line(e.data);worker.onerror=()=>error(Error('棋力引擎加载失败，请更新浏览器并刷新页面'));
  return {send:s=>worker.postMessage(s),close:()=>worker.terminate()};
 }));return await analyzeUci(engines.get(key),fen,level,{...options,signal:controller.signal});}finally{if(active===controller)active=null;}
}
export async function builtinMove(fen,level,options={}){const analysis=await analyzeBrowser(fen,level,{...options,builtin:true});const chosen=level==='maximum'&&options.variety?maximumOpening(analysis):builtinCandidate(analysis,level,options);const row=analysis.rows.find(r=>r.uci===chosen),move=moveFromUci(chosen);return {move,reference:Math.max(...analysis.rows.filter(r=>Number.isFinite(r.cp)).map(r=>r.cp)),selectedScore:row?.cp,source:'内置 Stockfish',commentary:explainMove(fen,move,row)};}
