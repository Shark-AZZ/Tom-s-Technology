import {explainMove} from '../server/commentary.js';
import {analyzeUci} from '../server/stockfish-uci.js';
import {pickCandidate,moveFromUci,strongestLevel} from '../server/ai-profiles.js';
let active=null;
export function cancelBuiltinAi(){active?.abort();active=null;}
export async function analyzeBrowser(fen,level){
 cancelBuiltinAi();const controller=new AbortController();active=controller;
 try{return await analyzeUci((line,error)=>{
  const worker=new Worker(new URL('engine/stockfish-19-lite-single.js',document.baseURI));
  worker.onmessage=e=>line(e.data);worker.onerror=()=>error(Error('棋力引擎加载失败，请更新浏览器并刷新页面'));
  return {send:s=>worker.postMessage(s),close:()=>worker.terminate()};
 },fen,level,{signal:controller.signal});}finally{if(active===controller)active=null;}
}
export async function builtinMove(fen,level){const analysis=await analyzeBrowser(fen,level);const row=level===strongestLevel?analysis.rows.find(r=>r.uci===analysis.best):pickCandidate(analysis.rows,level),move=moveFromUci(level===strongestLevel?analysis.best:row.uci);return {move,source:'内置 Stockfish',commentary:explainMove(fen,move,row)};}
