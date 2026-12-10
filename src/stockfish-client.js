import {explainMove} from '../server/commentary.js';
import {analyzeUci} from '../server/stockfish-uci.js';
import {pickCandidate,moveFromUci,strongestLevel} from '../server/ai-profiles.js';
import {createWarmEngine} from './warm-engine.js';
let active=null;
const engines=new Map();
export function cancelBuiltinAi(){active?.abort();active=null;}
export async function analyzeBrowser(fen,level){
 cancelBuiltinAi();const controller=new AbortController();active=controller;
 try{const key=level===strongestLevel?'maximum':'regular';if(!engines.has(key))engines.set(key,createWarmEngine((line,error)=>{
  const worker=new Worker(new URL('engine/stockfish-19-lite-single.js',document.baseURI));
  worker.onmessage=e=>line(e.data);worker.onerror=()=>error(Error('棋力引擎加载失败，请更新浏览器并刷新页面'));
  return {send:s=>worker.postMessage(s),close:()=>worker.terminate()};
 }));return await analyzeUci(engines.get(key),fen,level,{signal:controller.signal});}finally{if(active===controller)active=null;}
}
export async function builtinMove(fen,level){const analysis=await analyzeBrowser(fen,level);const row=level===strongestLevel?analysis.rows.find(r=>r.uci===analysis.best):pickCandidate(analysis.rows,level),move=moveFromUci(level===strongestLevel?analysis.best:row.uci);return {move,source:'内置 Stockfish',commentary:explainMove(fen,move,row)};}
