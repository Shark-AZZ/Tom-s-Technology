import {Chess} from 'chess.js';
import {profileFor,candidatePool,uciMove} from './ai-profiles.js';
const values={p:100,n:320,b:330,r:500,q:900,k:0};
function score(c,color){let s=0;for(const row of c.board())for(const p of row)if(p)s+=(p.color===color?1:-1)*values[p.type];if(c.isCheckmate())s+=c.turn()===color?-100000:100000;return s;}
export const difficulties={easy:'简单',normal:'正常',hard:'困难'};
export function basicAi(fen,difficulty='normal'){
 const c=new Chess(fen),color=c.turn(),level=difficulties[difficulty]?difficulty:'normal',depth=level==='hard'?3:level==='easy'?1:2,deadline=Date.now()+(level==='hard'?350:160);
 const moves=c.moves({verbose:true}).sort(()=>Math.random()-.5);if(!moves.length)throw Error('当前没有合法走法');
 let ranked=[];const timeout={};
 function search(n,alpha,beta){if(Date.now()>deadline)throw timeout;const legal=c.moves({verbose:true});if(!legal.length)return c.isCheck()?(c.turn()===color?-100000-n*100:100000+n*100):0;if(n===0)return score(c,color);const max=c.turn()===color;let best=max?-Infinity:Infinity;legal.sort((a,b)=>(values[b.captured]||0)-(values[a.captured]||0));for(const m of legal){c.move(m);let v;try{v=search(n-1,alpha,beta);}finally{c.undo();}best=max?Math.max(best,v):Math.min(best,v);if(max)alpha=Math.max(alpha,best);else beta=Math.min(beta,best);if(beta<=alpha)break;}return best;}
 for(let iteration=1;iteration<=depth;iteration++){const attempt=[];let complete=true;for(const m of moves){c.move(m);let value;try{value=search(iteration-1,-Infinity,Infinity);}catch(e){if(e!==timeout)throw e;complete=false;break;}finally{c.undo();}value+=['d4','e4','d5','e5'].includes(m.to)?8:0;attempt.push({m,value});}if(complete||!ranked.length)ranked=attempt;if(!complete)break;}
 ranked.sort((a,b)=>b.value-a.value);const tolerance=level==='easy'?220:level==='normal'?70:0,candidates=ranked.filter(r=>r.value>=ranked[0].value-tolerance).slice(0,level==='easy'?8:level==='normal'?3:4),best=candidates.length?candidates[Math.floor(Math.random()*candidates.length)].m:moves[0];
 return {from:best.from,to:best.to,...(best.promotion?{promotion:best.promotion}:{})};
}
export async function chooseAi(fen,settings,forceApi=false){
 const c=new Chess(fen),legal=c.moves({verbose:true});if(!legal.length)throw Error('当前没有合法走法');
 if((!settings.enabled||!settings.apiKey)&&!forceApi)return {move:basicAi(fen,settings.difficulty),source:'本地 AI'};
 if(!settings.apiKey)throw Error('请先填写 API Key；不填写时使用基础 AI');
 if(!settings.model)throw Error('尚未配置模型名称');const endpoint=settings.baseUrl.endsWith('/chat/completions')?settings.baseUrl:settings.baseUrl.replace(/\/$/,'')+'/chat/completions';
 const difficulty=difficulties[settings.difficulty]?settings.difficulty:'normal',profile=profileFor(difficulty);
 const instruction={easy:'You are a relaxed practice partner. Prefer understandable plans and varied development. Do not hunt deep tactical combinations. Select among the supplied candidates with some benign inaccuracies.',normal:'Play like a human club beginner. Develop minor pieces, castle, contest the center and recognize direct threats. Prefer clear plans to computer-only complications. Occasional small inaccuracies are appropriate.',hard:'Play your strongest chess. Check forcing moves in order: checks, captures, threats; calculate the opponent best defense. Preserve forced mates, avoid tactical losses, convert material and use king activity in endings. Engine evaluations and principal variations are supplied; choose only among the safe candidates.'}[difficulty];
 const analysis=settings.analyze?await settings.analyze(fen,difficulty,{signal:settings.signal}):null,pool=analysis?candidatePool(analysis.rows,difficulty):null;
 const allowed=pool?.length?pool.map(r=>r.uci):legal.map(uciMove),position={fen,difficulty,style:profile.style,legalMoves:allowed,...(analysis?{candidates:pool.map(r=>({move:r.uci,centipawns:r.cp,mateIn:r.mate,depth:r.depth,continuation:r.pv})),evaluationPerspective:'side to move; higher is better'}:{})};
 const response=await fetch(endpoint,{method:'POST',signal:settings.signal?AbortSignal.any([settings.signal,AbortSignal.timeout(18000)]):AbortSignal.timeout(18000),headers:{'Content-Type':'application/json',...(settings.apiKey?{Authorization:'Bearer '+settings.apiKey}:{})},body:JSON.stringify({model:settings.model,messages:[{role:'system',content:instruction+' You play standard chess. Never invent a move. Reply only with JSON {"move":"e2e4"}.'},{role:'user',content:JSON.stringify(position)}],temperature:difficulty==='hard'?.1:difficulty==='normal'?.65:.95,max_tokens:160,...(new URL(endpoint).hostname.endsWith('volces.com')?{thinking:{type:'disabled'}}:{})})});
 if(!response.ok)throw Error('AI 接口返回 HTTP '+response.status);const data=await response.json();const text=String(data.choices?.[0]?.message?.content||'');let uci;try{uci=JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g,'')).move;}catch{uci=text.match(/\b[a-h][1-8][a-h][1-8][qrbn]?\b/)?.[0];}
 let move=legal.find(m=>uciMove(m)===uci);if(!move)throw Error('AI 返回了不合法的走法，可重试或改用本地 AI');const corrected=!allowed.includes(uci);if(corrected)move=legal.find(m=>uciMove(m)===allowed[0]);return {move:{from:move.from,to:move.to,...(move.promotion?{promotion:move.promotion}:{})},source:'API AI · '+settings.model+(corrected?'（引擎校正）':''),corrected};
}
