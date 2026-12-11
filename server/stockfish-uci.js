import {Chess} from 'chess.js';
import {profileFor,builtinProfileFor,uciMove} from './ai-profiles.js';
import {enginePosition} from './engine-position.js';
export function analyzeUci(makeTransport,fen,level='normal',{signal,builtin=false,history,variety=false,time,onProgress}={}){
 const legal=new Set(new Chess(fen).moves({verbose:true}).map(uciMove));if(!legal.size)return Promise.reject(Error('当前没有合法走法'));
 return new Promise((resolve,reject)=>{
  let transport,done=false,searching=false;const iterations=new Map(),p=builtin?builtinProfileFor(level):profileFor(level),opening=level==='maximum'&&variety&&new Chess(fen).moveNumber()<=4,pvCount=Math.min(opening?3:p.pv,legal.size);
  const finish=(error,value)=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);transport?.close(error);error?reject(error):resolve(value);};
  const abort=()=>{const e=Error('已取消旧 AI 计算');e.name='AbortError';finish(e);};
  const timer=setTimeout(()=>finish(Error('棋力引擎加载或计算超时，请刷新重试')),Math.max(15000,p.time+12000));
  if(signal?.aborted){abort();return;}signal?.addEventListener('abort',abort,{once:true});
  const line=text=>{if(done)return;for(const raw of String(text).split(/\r?\n/)){const s=raw.trim();
   if(s==='uciok'){transport.send('setoption name Hash value '+(p.hash||16));transport.send('setoption name UCI_LimitStrength value false');transport.send('setoption name Skill Level value '+(p.skill??20));transport.send('setoption name MultiPV value '+pvCount);if(builtin&&level!=='maximum')transport.send('ucinewgame');transport.send('isready');}
   else if(s==='readyok'&&!searching){searching=true;transport.send(enginePosition(fen,history));transport.send(`go${p.depth?' depth '+p.depth:''} movetime ${Number.isFinite(time)?Math.max(100,Math.min(6000,Math.round(time))):p.time}`);}
   else if(s.startsWith('info ')){const pv=s.match(/\bpv\s+(.+)$/),score=s.match(/\bscore (cp|mate) (-?\d+)/),depth=s.match(/\bdepth (\d+)/),index=Number(s.match(/\bmultipv (\d+)/)?.[1]||1);if(pv&&score&&depth&&!/\b(?:lowerbound|upperbound)\b/.test(s)){const moves=pv[1].split(' ');if(legal.has(moves[0])){const n=Number(depth[1]);if(!iterations.has(n))iterations.set(n,new Map());const row={uci:moves[0],depth:n,[score[1]]:Number(score[2]),pv:moves.slice(0,8)};iterations.get(n).set(index,row);if(index===1)onProgress?.(row);}}}
   else if(s.startsWith('bestmove ')){const best=s.split(' ')[1];if(!legal.has(best)){finish(Error('引擎走法校验失败'));return;}const entries=[...iterations.entries()].sort((a,b)=>b[0]-a[0]);const completed=entries.find(([,rows])=>rows.size===pvCount)||entries[0];const values=completed?[...completed[1].values()]:[];if(!values.some(r=>r.uci===best))values.unshift({uci:best,cp:0,depth:0,pv:[best]});finish(null,{best,rows:values});}
  }};
  try{transport=makeTransport(line,error=>finish(error));transport.send('uci');}catch(error){finish(error);}
 });
}
