import {searchPositionKeys} from './search-position-key.js';
import {sampleReplies,moveId} from './reply-choice.js';
import {adaptiveSearch} from './adaptive.js';
import {progressLines} from './progress.js';
import {maximumBudget} from './think-budget.js';
import {searchGo} from './go-search.js';
import {searchGomoku} from './gomoku-search.js';
import {createGame} from './index.js';
import {other,clone,locate} from './common.js';
import {pieceName} from './catalog.js';
import {inventory} from './army.js';
export const levels={easy:{label:'简单',ms:100,depth:1,beam:8,noise:450,bestChance:.10,qDepth:0},normal:{label:'正常',ms:240,depth:2,beam:10,noise:220,bestChance:.32,qDepth:0},hard:{label:'困难',ms:850,depth:5,beam:14,noise:0,qDepth:3},maximum:{label:'满级',ms:2300,depth:28,beam:24,noise:0,qDepth:8}};
export function pickGameCandidate(ranked,difficulty,rng=Math.random,override){
 const cfg=override||levels[difficulty]||levels.normal;
 if(!ranked.length)throw Error('没有候选走法');
 const best=ranked[0];
 if(difficulty==='maximum'||Math.abs(best.value)>9999000)return best;
 const pool=ranked.filter(row=>row.value>=best.value-(cfg.noise||0)&&row.value>-9999000);
 if(pool.length===1)return best;
 if(cfg.adaptive||cfg.recent?.length){
  const window=Math.max(1,cfg.noise*(difficulty==='easy'?.25:difficulty==='hard'?.7:.5));
  return sampleReplies(pool,{score:r=>r.value,id:r=>moveId(r.a),window,target:cfg.supportWin?cfg.target:undefined,recent:cfg.recent,rng});
 }
 if(cfg.supportWin){
  const gap=row=>Math.abs(row.value-(cfg.target??0)),near=Math.min(...pool.map(gap));
  const options=pool.filter(row=>gap(row)<=near+Math.min(8,cfg.noise*.05));
  return options[Math.floor(rng()*options.length)];
 }
 const tied=pool.filter(row=>Math.abs(row.value-best.value)<.001);
 if(tied.length>1)return tied[Math.min(tied.length-1,Math.floor(rng()*tied.length))];
 if(!cfg.noise||rng()<(cfg.bestChance??1))return best;
 return pool[1+Math.min(pool.length-2,Math.floor(rng()*(pool.length-1)))];
}
const bags={chess:{p:8,n:2,b:2,r:2,q:1,k:1},xiangqi:{p:5,n:2,b:2,a:2,r:2,c:2,k:1},army,jungle:{e:1,l:1,t:1,p:1,w:1,d:1,c:1,r:1}};function army(){return inventory;}
export function belief(view){const g=createGame({kind:view.kind,hidden:view.hidden,kids:view.kids,open:view.open});g.grid=clone(view.grid);if(view.go)g.go=clone(view.go);g.side=view.side;g.phase=view.phase;g.assigned=view.assigned;g.setupReady=view.setupReady;g.log=clone(view.history||[]);g.frames=[];g.quiet=0;const base=typeof bags[view.kind]==='function'?bags[view.kind]():bags[view.kind];if(base){const pools={w:{...base},b:{...base}};for(const p of g.grid)if(p&&p.type!=='?')pools[p.color][p.type]--;for(const m of view.history||[])if(m.captured&&m.capturedColor)pools[m.capturedColor][m.captured]--;for(const p of g.grid)if(p?.type==='?'){const choices=Object.entries(pools).flatMap(([color,counts])=>(p.color&&p.color!==color?[]:Object.entries(counts).flatMap(([type,n])=>Array.from({length:Math.max(0,n)},()=>({color,type})))));const pick=choices[Math.floor(Math.random()*choices.length)]||{color:p.color||'b',type:view.kind==='army'?'l':view.kind==='jungle'?'r':'p'};Object.assign(p,pick);pools[p.color][p.type]--;if(view.kind==='army'&&!view.hidden)p.revealed=true;}}return g;}
const win=10000000;
const boardKey=g=>searchPositionKeys(g).repetition;
function pastPositions(g){
 const seen=new Map(),add=f=>{const k=boardKey(f);seen.set(k,(seen.get(k)||0)+1);};
 if(g.frames?.length){g.frames.forEach(add);return seen;}
 if(g.hidden||g.kids||!['xiangqi','jungle'].includes(g.kind))return seen;
 const copy={side:g.side,grid:clone(g.grid),width:g.width,height:g.height};
 for(const m of [...g.log].reverse()){if(!m.from||!m.to||!m.piece)break;copy.grid[locate(copy,m.from)]={color:m.color,type:m.piece,revealed:true};copy.grid[locate(copy,m.to)]=m.captured?{color:m.capturedColor||other(m.color),type:m.captured,revealed:true}:null;copy.side=m.color;add(copy);}
 return seen;
}
function push(g,a){const frame={grid:g.grid.slice(),side:g.side,ep:g.ep,quiet:g.quiet,assigned:g.assigned,forcedResult:g.forcedResult};const m=g.engine.apply(g,a);g.side=other(m.assigned||g.side);g.log.push({});g.quiet=m.taken||m.clash||m.moving?.type==='p'||a.kind==='place'||a.kind==='flip'?0:g.quiet+1;return frame;}
function pop(g,f){g.log.pop();Object.assign(g,f);}
// A recapture is optional. Evaluate the material that can actually be won on a
// square, including exchanges, rather than assuming either side must capture.
function exchangeGain(g,square,depth=6){if(depth<=0)return 0;const before=material(g);let best=0;const captures=g.engine.actions(g).filter(a=>a.to===square&&a.kind!=='flip'&&g.grid[locate(g,a.to)]);for(const a of captures){const frame=push(g,a);let gain;try{gain=-material(g)-before-exchangeGain(g,square,depth-1);}finally{pop(g,frame);}best=Math.max(best,gain);}return best;}
function safeFallback(g,moves,deadline=Infinity){const before=material(g),ranked=[];for(const a of moves){if(ranked.length&&Date.now()>deadline)break;const frame=push(g,a);let score;try{score=-material(g)-before;const replies=g.engine.actions(g);if(!replies.length&&['xiangqi','army','jungle'].includes(g.kind))score=win;else{let danger=0;for(const to of new Set(replies.filter(m=>m.kind!=='flip'&&g.grid[locate(g,m.to)]).map(m=>m.to)))danger=Math.max(danger,exchangeGain(g,to,2));score-=danger;}}finally{pop(g,frame);}ranked.push({a,value:score});}ranked.sort((a,b)=>b.value-a.value);return ranked;}
function material(g){let total=0;for(let i=0;i<g.grid.length;i++){const p=g.grid[i];if(!p)continue;let value=g.engine.values[p.type]||0;const y=Math.floor(i/g.width),x=i%g.width,progress=p.color==='w'?g.height-1-y:y;value+=Math.min(x,g.width-1-x)*2+progress*(p.type==='p'?5:1);if(g.kind==='army'&&p.type==='e')value+=100;if(g.kind==='jungle'){const dx=Math.abs(x-3),dy=p.color==='w'?y:g.height-1-y;value+=(g.height-dy-dx)*4;}total+=(p.color===g.side?1:-1)*value;}return total;}
function ordered(g,preferred,beam){const moves=g.engine.actions(g).map(a=>{const p=g.grid[locate(g,a.from)],t=g.grid[locate(g,a.to)];return {...a,order:a.kind==='flip'?1:(t?(g.engine.values[t.type]||100)*10-(g.engine.values[p?.type]||0):0)};});moves.sort((a,b)=>(same(b,preferred)?1e9:b.order)-(same(a,preferred)?1e9:a.order));return moves;}
const same=(a,b)=>!!b&&a.from===b.from&&a.to===b.to&&a.promotion===b.promotion&&(a.kind||'move')===(b.kind||'move');
function priority(a,pv,killer,history){return same(a,pv)?1e9:a.order>0?1e6+a.order:same(a,killer)?500000:history.get((a.from||'')+a.to)||0;}
function activity(g){
 if(g.kids||g.kind==='gomoku')return 0;let score=0;
 for(let i=0;i<g.grid.length;i++){const p=g.grid[i];if(!p||p.revealed===false)continue;const x=i%g.width,y=Math.floor(i/g.width),forward=p.color==='w'?g.height-1-y:y,center=Math.min(x,g.width-1-x);let bonus=0;
  if(g.kind==='xiangqi'){
   if(p.type==='n')bonus=center*8+Math.min(forward,5)*4;
   if(['r','c'].includes(p.type)){for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])for(let nx=x+dx,ny=y+dy;nx>=0&&nx<g.width&&ny>=0&&ny<g.height;nx+=dx,ny+=dy){if(g.grid[ny*g.width+nx])break;bonus+=2;}}
   if(p.type==='k')bonus=-forward*8;if(p.type==='p'&&forward>=5)bonus=center*5+forward*3;
  }else if(g.kind==='jungle'){const distance=Math.abs(x-3)+(p.color==='w'?y:g.height-1-y);bonus=(g.height-distance)*10;}
  score+=(p.color===g.side?1:-1)*bonus;
 }return score;
}
function immediateGoal(g,a){
 if(a.promotion)return true;const to=locate(g,a.to);if(to<0)return false;const target=g.grid[to];
 if(target&&['k','f'].includes(target.type))return true;
 return !g.kids&&g.kind==='jungle'&&to%7===3&&Math.floor(to/7)===(g.side==='w'?0:8);
}
function criticalDestination(g,a,pieceCount,royals){
 if(pieceCount<=8||a.kind==='flip'||a.promotion)return true;
 const to=locate(g,a.to),from=locate(g,a.from);if(to<0)return true;
 const p=g.grid[from],x=to%g.width,y=Math.floor(to/g.width);
 if(p?.type==='p'&&(g.side==='w'?y<g.height/2:y>=g.height/2))return true;
 if(g.kind==='jungle'&&!g.kids&&Math.abs(x-3)+Math.abs(y-(g.side==='w'?0:8))<=3)return true;
 for(const i of royals)if(Math.max(Math.abs(x-i%g.width),Math.abs(y-Math.floor(i/g.width)))<=2)return true;
 return false;
}
function terminal(g,moves,ply){if(g.kids){const r=g.engine.result(g);if(r)return r.winner==null?0:r.winner===g.side?win-ply:-win+ply;}if(g.forcedResult)return g.forcedResult.winner===g.side?win-ply:-win+ply;if(g.kind==='gomoku'){const r=g.engine.result(g);if(r)return r.winner?(r.winner===g.side?win-ply:-win+ply):0;}if(g.kind==='jungle'&&!g.kids){for(const side of ['w','b']){const p=g.grid[(side==='w'?8:0)*7+3];if(p&&p.color!==side&&p.revealed)return p.color===g.side?win-ply:-win+ply;}}if(!moves.length)return ['xiangqi','army','jungle'].includes(g.kind)||g.isCheck()?-win+ply:0;if(g.quiet>=(g.kind==='chess'?150:200))return 0;return null;}
export function searchPosition(g,difficulty='maximum',{budget,depth,rng:optionsRng=Math.random,onProgress,adaptive,adaptiveTime=difficulty==='maximum'&&budget==null}={}){
 if(difficulty==='maximum')budget??=maximumBudget(g);
 const cfg={...(levels[difficulty]||levels.maximum),...(difficulty!=='maximum'&&adaptive?adaptiveSearch(adaptive.strength,difficulty):{})};
 if(adaptive){cfg.adaptive=true;cfg.recent=adaptive.recent;}
 if(adaptive&&(difficulty==='hard'||difficulty==='normal'&&adaptive.strength>.72)){
  if(adaptive.style?.attack>.65)cfg.qDepth++;
  if(adaptive.style?.defense>.65)cfg.beam+=2;
 }
 if(g.kind==='go')return searchGo(g,difficulty,{budget:budget??(difficulty==='maximum'?undefined:cfg.ms),depth,onProgress,adaptive,rng:optionsRng});
 if(g.kind==='gomoku'){
  const maximum=difficulty==='maximum',skill=adaptive?.strength??.25;
  // Dark stones only contribute once the mover can see them. Future lines are
  // conditional on the public position; the real game still resolves collisions.
  const visible=g.hidden?{side:g.side,grid:g.grid.map(p=>p&&(p.color===g.side||p.revealed)?p:null)}:g;
  const result=searchGomoku(visible,{budget:budget??cfg.ms,depth:depth??(maximum?18:cfg.depth),rng:optionsRng,onProgress,adaptiveTime,...(maximum?{guard:true,beam:26,proofDepth:32,qDepth:10}:{}),...(!maximum?{beam:difficulty==='easy'?16:difficulty==='normal'?14:18,qDepth:cfg.qDepth,proofDepth:difficulty==='hard'?(skill>.65?12:6):difficulty==='normal'&&skill>.8?3:0,exactRoots:true,guard:true,style:adaptive?.style,openingTier:difficulty}:{})});
  if(maximum)return result;
  const rows=result.rootScores.map(r=>({a:r.move,value:r.score,blockBias:r.blockBias??0,presses:r.presses,connection:r.connection})).sort((a,b)=>b.value-a.value),tolerance=difficulty==='easy'?4400-skill*1100:difficulty==='normal'?2200-skill*1350:(360-180*skill);
  let chosen=rows[0]||{a:result.move,value:undefined};
  if(rows.length>1&&!result.proven&&!result.mandatory&&Math.abs(chosen.value)<9999000){
   const safe=rows.filter(row=>row.value>=rows[0].value-tolerance&&row.value>-9999000).slice(0,difficulty==='easy'?16:difficulty==='normal'?12:9);
   const style=adaptive?.style;
   const pressure=(style?.attack??.5)-(style?.defense??.5);
   // Ordinary development is easier to answer than repeated forcing attacks.
   // This only weights continuations that survived the immediate danger checks.
   const attackWeight=difficulty==='easy'?.025:difficulty==='normal'?.15+.5*skill:.7+.3*skill;
   const target=difficulty==='easy'?0:difficulty==='normal'&&chosen.value>0?chosen.value*(.45+.55*skill):undefined;
   chosen=sampleReplies(safe,{score:r=>r.value,id:r=>moveId(r.a),window:tolerance,preference:row=>Math.exp(1.5*pressure*row.blockBias)*(row.presses?attackWeight:1)*(row.connection||1),recent:adaptive?.recent,target,rng:optionsRng});
  }
  return {...result,move:chosen.a,reference:rows[0]?.value,selectedScore:chosen.value};
 }
 const started=Date.now(),limit=budget??cfg.ms,timeout={},tt=new Map();let deadline=started+limit*(difficulty==='easy'?.75:1);
 let nodes=0,reached=0,stable=0;const strong=difficulty==='maximum',past=strong?pastPositions(g):new Map(),path=new Map(),killers=[],quietHistory=new Map();
 const staticEval=()=>material(g)+activity(g)*(strong?1:difficulty==='easy'?.15:difficulty==='normal'?.5:1),first=ordered(g,null,cfg.beam);
 if(!strong||g.log.length<8)for(let i=first.length-1;i>0;i--){const j=Math.floor(optionsRng()*(i+1));[first[i],first[j]]=[first[j],first[i]];}
 if(!first.length)throw Error('没有合法走法');
 if(strong&&first.length===1){const only=first[0],frame=push(g,only);let score;try{const end=terminal(g,g.engine.actions(g),1);score=end==null?-staticEval():-end;}finally{pop(g,frame);}const {order,...move}=only;onProgress?.({depth:1,move,pv:[move]});return {move,score,reference:score,selectedScore:score,depth:1,nodes:1,rootScores:[{move,score}],forced:true};}
 let ranked=strong&&g.kind!=='gomoku'?safeFallback(g,first,Date.now()+Math.max(40,Math.min(140,limit*.08))):[],best=ranked[0]?.a||first[0],bestScore=ranked[0]?.value??-Infinity;
 function negamax(n,alpha,beta,ply,extension=0,checkExtensions=0){
  if((++nodes&31)===0&&Date.now()>deadline)throw timeout;
  const keys=searchPositionKeys(g),repetition=strong?keys.repetition:null,visits=strong?(path.get(repetition)||0):0;
  if(strong&&ply>1&&(past.get(repetition)||0)+visits>=2)return 0;
  if(strong)path.set(repetition,visits+1);
  try{
   const key=keys.search,entry=tt.get(key),original=alpha;
   const checked=g.isCheck();if(strong&&checked&&n===1&&checkExtensions<2){n++;checkExtensions++;}
   const moves=ordered(g,entry?.move,cfg.beam);if(strong)moves.sort((a,b)=>priority(b,entry?.move,killers[ply],quietHistory)-priority(a,entry?.move,killers[ply],quietHistory));
   const end=terminal(g,moves,ply);if(end!==null)return end;
   if(n>0&&entry&&entry.depth>=n&&Math.abs(entry.score)<win-1000){if(entry.flag==='exact')return entry.score;if(entry.flag==='lower')alpha=Math.max(alpha,entry.score);else beta=Math.min(beta,entry.score);if(alpha>=beta)return entry.score;}
   let candidates=moves,stand=-Infinity;
   if(n<=0){if(extension>=cfg.qDepth+(strong&&checked?2:0))return staticEval();if(!checked){stand=staticEval();if(stand>=beta)return stand;alpha=Math.max(alpha,stand);candidates=moves.filter(a=>a.kind!=='flip'&&(g.grid[locate(g,a.to)]||strong&&immediateGoal(g,a)));if(!candidates.length)return stand;}n=0;}
   let value=stand,move=null,index=0;const pieceCount=strong?g.grid.filter(Boolean).length:0,royals=strong?g.grid.flatMap((p,i)=>p&&['k','f'].includes(p.type)?[i]:[]):[];
   for(const a of candidates){
    const quiet=!checked&&!g.grid[locate(g,a.to)]&&a.kind!=='flip'&&a.kind!=='place',critical=strong&&criticalDestination(g,a,pieceCount,royals),frame=push(g,a);let v;
    try{
     if(strong&&move!==null&&n>0){
      const reduce=quiet&&!critical&&n>=3&&index>=5&&!g.isCheck()?1:0;
      v=-negamax(n-1-reduce,-alpha-1,-alpha,ply+1,extension,checkExtensions);
      if(reduce&&v>alpha)v=-negamax(n-1,-alpha-1,-alpha,ply+1,extension,checkExtensions);
      if(v>alpha&&v<beta)v=-negamax(n-1,-beta,-alpha,ply+1,extension,checkExtensions);
     }else v=-negamax(n>0?n-1:0,-beta,-alpha,ply+1,extension+(n===0?1:0),checkExtensions);
    }finally{pop(g,frame);}
    index++;if(v>value){value=v;move=a;}alpha=Math.max(alpha,v);
    if(alpha>=beta){if(strong&&quiet&&!critical){killers[ply]=a;const k=(a.from||'')+a.to;quietHistory.set(k,Math.min(10000,(quietHistory.get(k)||0)+n*n));}break;}
   }
   if(n>0&&tt.size<50000)tt.set(key,{depth:n,score:value,move,flag:value<=original?'upper':value>=beta?'lower':'exact'});
   return value;
  }finally{if(strong){if(visits)path.set(repetition,visits);else path.delete(repetition);}}
 }
 for(let n=1;n<=(depth??cfg.depth);n++){
  const attempt=[];let alpha=-Infinity,complete=true;
  const roots=reached?ordered(g,best,cfg.beam):first;
  for(const a of roots){
   if(Date.now()>deadline){complete=false;break;}
   const frame=push(g,a);let value;
   try{value=-negamax(n-1,-Infinity,difficulty!=='maximum'?Infinity:-alpha,1);}catch(e){if(e!==timeout)throw e;complete=false;break;}finally{pop(g,frame);}
   attempt.push({a,value});alpha=Math.max(alpha,value);
  }
  if(!complete&&!reached&&attempt.length&&!strong){
   ranked=attempt.sort((a,b)=>b.value-a.value);best=ranked[0].a;bestScore=ranked[0].value;
  }
  if(complete&&attempt.length){
   attempt.sort((a,b)=>b.value-a.value);stable=same(best,attempt[0].a)&&Math.abs(bestScore-attempt[0].value)<40?stable+1:0;
   ranked=attempt;best=attempt[0].a;bestScore=attempt[0].value;reached=n;
  }
  if(complete&&onProgress){
   const pv=[best],frames=[];try{for(let i=0;i<Math.min(reached,8);i++){const a=pv.at(-1);frames.push(push(g,a));const key=searchPositionKeys(g).search,reply=tt.get(key)?.move;if(!reply||!g.engine.actions(g).some(m=>same(m,reply)))break;pv.push(reply);}}finally{for(const f of frames.reverse())pop(g,f);}
   onProgress({depth:reached,move:best,pv});
  }
  if(adaptiveTime&&complete&&n>=2&&(stable<3||bestScore<-100)&&Date.now()-started>limit*.5)deadline=Math.min(started+limit*3,Math.max(deadline,Date.now()+limit*.65));if(!complete||bestScore>win-1000)break;
  if(strong&&bestScore>=0&&n>=5&&stable>=3&&!g.isCheck()&&Date.now()-started>=limit*.55&&(ranked.length===1||ranked[0].value-ranked[1].value>100))break;
 }
 if((difficulty==='easy'||difficulty==='normal'&&reached<2)&&ranked.length){const safety=safeFallback(g,ranked.slice(0,10).map(r=>r.a),started+limit),safe=safety.filter(r=>r.value>=-40);if(safe.length)ranked=ranked.filter(r=>safe.some(s=>same(s.a,r.a)));}
 if(difficulty!=='maximum'&&ranked.length)best=pickGameCandidate(ranked,difficulty,optionsRng,cfg).a;
 const {order,...move}=best;
 return {move,score:bestScore,reference:ranked[0]?.value,selectedScore:ranked.find(r=>same(r.a,best))?.value,depth:reached,nodes,rootScores:ranked.map(r=>({move:r.a,score:r.value}))};
}
export async function analyzeGame(view,difficulty='maximum',options={}){if(difficulty==='maximum')options={adaptiveTime:options.budget==null,budget:maximumBudget(view),...options};let latestProgress;const forward=options.onProgress;options={...options,onProgress:update=>{latestProgress=update;forward?.(update);}};const g=belief(view);if(g.phase==='setup')throw Error('请先完成布阵');const unknown=view.grid.filter(p=>p?.type==='?').length,hasSecret=unknown>0,sampleCount=difficulty==='easy'?1:difficulty==='normal'?2:difficulty==='hard'?3:unknown<=4?2:unknown<=12?3:4;let result=searchPosition(g,difficulty,{...options,...(hasSecret&&difficulty!=='easy'?{budget:Math.floor((options.budget??(difficulty!=='maximum'&&options.adaptive?adaptiveSearch(options.adaptive.strength,difficulty).ms:levels[difficulty]?.ms??levels.maximum.ms))/sampleCount)}:{})});if(hasSecret&&difficulty!=='easy'){const samples=[result];for(let i=1;i<sampleCount;i++)samples.push(searchPosition(belief(view),difficulty,{...options,budget:Math.floor((options.budget??(difficulty!=='maximum'&&options.adaptive?adaptiveSearch(options.adaptive.strength,difficulty).ms:levels[difficulty]?.ms??levels.maximum.ms))/sampleCount)}));const aggregate=new Map();for(const sample of samples)for(const row of sample.rootScores){const key=JSON.stringify([row.move.from,row.move.to,row.move.kind,row.move.promotion]),r=aggregate.get(key)||{move:row.move,total:0,count:0,squares:0};r.total+=row.score;r.squares+=row.score*row.score;r.count++;aggregate.set(key,r);}const covered=Math.max(0,...[...aggregate.values()].map(r=>r.count)),robust=r=>r.total/r.count-.25*Math.sqrt(Math.max(0,r.squares/r.count-(r.total/r.count)**2));const ranked=[...aggregate.values()].filter(r=>r.count===covered).sort((a,b)=>robust(b)-robust(a));if(ranked.length){
 const best=ranked[0],window=difficulty==='hard'?22:85;
 const chosen=difficulty==='maximum'||Math.abs(robust(best))>9999000?best:sampleReplies(ranked.slice(0,6),{score:robust,id:r=>moveId(r.move),window,recent:options.adaptive?.recent,rng:options.rng});
 result={...result,move:chosen.move,score:robust(chosen),reference:robust(best),selectedScore:robust(chosen)};
 }result.nodes=samples.reduce((n,r)=>n+r.nodes,0);}const p=view.grid[locate(g,result.move.from)],name=result.move.kind==='pass'?'停一手':result.move.kind==='flip'?'翻开棋子':result.move.kind==='place'?'棋子':pieceName(view.kind,p?.type,view.side),route=result.move.kind==='pass'?'双方停一手后数子':result.move.from?result.move.from+' → '+result.move.to:result.move.to;const reason=g.kind==='go'?'检查气与断点，兼顾提子、连接和围空。':result.move.kind==='flip'?'获取可见信息，避免无依据进攻。':g.kind==='gomoku'?'兼顾连线进攻与阻挡对方威胁。':'检查对方反击，争取子力与位置优势。';return {...result,text:`建议 ${name}（${route}）。${reason}`,commentary:[`我方：${hasSecret?'根据可见棋子评估风险':'兼顾进攻与反击安全'}。`,`对方意图：${g.isCheck()?'必须先解将':'可能争夺要点或反吃'}。`,`本步：${name}（${route}），${reason}`],...(latestProgress&&same(latestProgress.move,result.move)?{commentary:progressLines(view,latestProgress)}:{}),source:'内置 AI',uncertain:hasSecret||view.kind==='gomoku'&&view.hidden};}
