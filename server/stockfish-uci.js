import {Chess} from 'chess.js';
import {profileFor,builtinProfileFor,uciMove} from './ai-profiles.js';
import {enginePosition} from './engine-position.js';
export function analyzeUci(makeTransport,fen,level='normal',{signal,builtin=false,history,variety=false,time,onProgress,adaptive,now=Date.now}={}){
 if(signal?.aborted)return Promise.reject(Object.assign(Error('已取消旧 AI 计算'),{name:'AbortError'}));
 const legal=new Set(new Chess(fen).moves({verbose:true}).map(uciMove));if(!legal.size)return Promise.reject(Error('当前没有合法走法'));if(level==='maximum'&&legal.size===1){const best=[...legal][0],row={uci:best,cp:0,depth:0,pv:[best]};onProgress?.(row);return Promise.resolve({best,rows:[row],forced:true});}
 return new Promise((resolve,reject)=>{
  let transport,done=false,searching=false,searchAt=0,lastRow=null,stable=0,stopping=false,stopTimer;const iterations=new Map(),p=builtin?builtinProfileFor(level,adaptive):profileFor(level),opening=level==='maximum'&&variety&&new Chess(fen).moveNumber()<=2,pvCount=Math.min(opening?2:p.pv,legal.size),limit=Number.isFinite(time)?Math.max(100,Math.min(12000,Math.round(time))):p.time;
  const finish=(error,value)=>{if(done)return;done=true;clearTimeout(timer);clearTimeout(stopTimer);signal?.removeEventListener('abort',abort);transport?.close(error);error?reject(error):resolve(value);};
  const abort=()=>{const e=Error('已取消旧 AI 计算');e.name='AbortError';finish(e);};
  const timer=setTimeout(()=>finish(Error('棋力引擎加载或计算超时，请刷新重试')),Math.max(15000,level==='maximum'?limit*3+12000:p.time+12000));
  function stopWhenSettled(){if(done||stopping)return;const elapsed=now()-searchAt;if(elapsed<limit*3&&(!lastRow||stable<3||(lastRow.cp??0)<-80)){stopTimer=setTimeout(stopWhenSettled,Math.max(100,limit*.4));return;}stopping=true;transport.send('stop');}
  if(signal?.aborted){abort();return;}signal?.addEventListener('abort',abort,{once:true});
  const line=text=>{if(done)return;for(const raw of String(text).split(/\r?\n/)){const s=raw.trim();
   if(s==='uciok'){transport.send('setoption name Hash value '+(p.hash||16));transport.send('setoption name UCI_LimitStrength value false');transport.send('setoption name Skill Level value '+(p.skill??20));transport.send('setoption name MultiPV value '+pvCount);if(builtin&&level!=='maximum')transport.send('ucinewgame');transport.send('isready');}
   else if(s==='readyok'&&!searching){searching=true;searchAt=now();transport.send(enginePosition(fen,history));if(level==='maximum'){transport.send('go infinite');if(!done)stopTimer=setTimeout(stopWhenSettled,limit);}else transport.send(`go${p.depth?' depth '+p.depth:''} movetime ${limit}`);}
   else if(s.startsWith('info ')){const pv=s.match(/\bpv\s+(.+)$/),score=s.match(/\bscore (cp|mate) (-?\d+)/),depth=s.match(/\bdepth (\d+)/),index=Number(s.match(/\bmultipv (\d+)/)?.[1]||1);if(pv&&score&&depth&&!/\b(?:lowerbound|upperbound)\b/.test(s)){const moves=pv[1].split(' ');if(legal.has(moves[0])){const n=Number(depth[1]);if(!iterations.has(n)){iterations.set(n,new Map());for(const d of iterations.keys())if(d<n-4)iterations.delete(d);}const row={uci:moves[0],depth:n,[score[1]]:Number(score[2]),pv:moves.slice(0,8)};iterations.get(n).set(index,row);if(index===1){onProgress?.(row);if(level==='maximum'&&n>(lastRow?.depth||0)){stable=lastRow&&row.pv.slice(0,3).join(' ')===lastRow.pv.slice(0,3).join(' ')&&Math.abs((row.cp||0)-(lastRow.cp||0))<20?stable+1:0;lastRow=row;const elapsed=now()-searchAt;if(!stopping&&(row.mate>0&&n>=8||legal.size===1&&n>=12&&elapsed>=150||n>=22&&stable>=5&&(row.cp||0)>60&&elapsed>=Math.max(500,limit*.6))){stopping=true;transport.send('stop');}}}}}}
   else if(s.startsWith('bestmove ')){const best=s.split(' ')[1];if(!legal.has(best)){finish(Error('引擎走法校验失败'));return;}const entries=[...iterations.entries()].sort((a,b)=>b[0]-a[0]);const completed=entries.find(([,rows])=>rows.size===pvCount)||entries[0];const values=completed?[...completed[1].values()]:[];if(!values.some(r=>r.uci===best))values.unshift({uci:best,cp:0,depth:0,pv:[best]});finish(null,{best,rows:values});}
  }};
  try{transport=makeTransport(line,error=>finish(error));transport.send('uci');}catch(error){finish(error);}
 });
}
