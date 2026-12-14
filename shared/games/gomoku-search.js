// Dedicated freestyle (five or more) search. No hidden information is inferred.
const N=15,SIZE=225,WIN=10000000,dirs=[[1,0],[0,1],[1,1],[1,-1]];
const inside=(x,y)=>x>=0&&x<N&&y>=0&&y<N;
const lines=Array.from({length:SIZE},(_,i)=>dirs.map(([dx,dy])=>Array.from({length:9},(_,k)=>{const x=i%N+(k-4)*dx,y=Math.floor(i/N)+(k-4)*dy;return inside(x,y)?y*N+x:-1;})));
const affected=lines.map((ls,i)=>[...new Set([i,...ls.flat().filter(i=>i>=0)])]);
const nearby=Array.from({length:SIZE},(_,i)=>{const out=[];for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++){const x=i%N+dx,y=Math.floor(i/N)+dy;if(inside(x,y))out.push(y*N+x);}return out;});
// Every centered nine-cell pattern has only 3^8 arrangements. A compact
// lookup avoids allocating arrays and Sets at every node of the search.
const powers=Array.from({length:8},(_,i)=>3**i),patternCache=new Map();
function pattern(key){
 let cached=patternCache.get(key);if(cached)return cached;
 const line=Array(9);line[4]=1;let value=key,k=0;
 for(let i=0;i<9;i++)if(i!==4){line[i]=Math.floor(value/powers[k])%3;k++;}
 function wins(){let mask=0,five=false;for(let start=0;start<=4;start++){let stones=0,blank=-1,blocked=false;for(let j=start;j<start+5;j++){if(line[j]===2){blocked=true;break;}if(line[j]===1)stones++;else blank=j;}if(!blocked){if(stones===5)five=true;else if(stones===4)mask|=1<<blank;}}return {mask,five};}
 const w=wins();let closed=0,twos=0,extensions=0,open=false;
 for(let start=0;start<=4;start++){let stones=0,blocked=false;for(let j=start;j<start+5;j++){if(line[j]===2){blocked=true;break;}if(line[j]===1)stones++;}if(blocked)continue;if(stones===3){closed++;for(let j=start;j<start+5;j++)if(line[j]===0)extensions|=1<<j;}else if(stones===2)twos++;}
 for(let i=0;i<9&&!open;i++)if(extensions&(1<<i)){line[i]=1;const mask=wins().mask;open=!!(mask&&(mask&(mask-1)));line[i]=0;}
 cached={five:w.five,mask:w.mask,open,closed,twos};patternCache.set(key,cached);return cached;
}
export function gomokuThreat(board,i,color){
 if(board[i])return {score:0,five:false,fours:0,threes:0};
 let five=false,threes=0,closed=0,twos=0,fours=0;
 for(const indices of lines[i]){let key=0,k=0;for(let j=0;j<9;j++)if(j!==4){const p=indices[j],v=p<0?2:!board[p]?0:board[p]===color?1:2;key+=v*powers[k++];}const row=pattern(key);five||=row.five;threes+=row.open?1:0;closed+=row.closed;twos+=row.twos;let mask=row.mask;while(mask){fours++;mask&=mask-1;}}
 const score=five?WIN:fours>=2?1000000:fours?90000+threes*10000:threes>=2?45000:threes?3500:closed?180+closed*12:twos*12;
 return {score,five,fours,threes};
}
const windows=[],cellWindows=Array.from({length:SIZE},()=>[]),windowWeights=[0,2,40,900,50000,WIN];
for(let y=0;y<N;y++)for(let x=0;x<N;x++)for(const [dx,dy] of dirs)if(inside(x+dx*4,y+dy*4)){const cells=Array.from({length:5},(_,k)=>(y+dy*k)*N+x+dx*k),id=windows.length;windows.push(cells);for(const i of cells)cellWindows[i].push(id);}
let seed=0x51f15e;function randomHash(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed>>>0;}
const hashes=Array.from({length:SIZE},()=>[0,randomHash(),randomHash()]),hashes2=Array.from({length:SIZE},()=>[0,randomHash(),randomHash()]);
export function searchGomoku(g,{budget=2300,depth=14,rng=Math.random,onProgress,beam=22,qDepth=8,proofDepth=24,exactRoots=false,guard=false,adaptiveTime=false,style,openingTier}={}){
 if(g.hidden)throw Error('暗子使用可见局面搜索');
 const board=Int8Array.from(g.grid,p=>p?.color==='w'?1:p?2:0),near=new Int16Array(SIZE),cache=[null,Array(SIZE),Array(SIZE)],timeout={},tt=new Map();let deadline=Date.now()+Math.max(0,budget);
 const counts=[null,new Int8Array(windows.length),new Int8Array(windows.length)];let boardScore=0;const windowScore=id=>counts[1][id]&&counts[2][id]?0:counts[1][id]?windowWeights[counts[1][id]]:-windowWeights[counts[2][id]];
 let hash=0,hash2=0,nodes=0,reached=0,count=0;for(let i=0;i<SIZE;i++)if(board[i]){count++;hash^=hashes[i][board[i]];hash2^=hashes2[i][board[i]];for(const p of nearby[i])near[p]++;}
 for(let id=0;id<windows.length;id++){for(const i of windows[id])if(board[i])counts[board[i]][id]++;boardScore+=windowScore(id);}
 const point=(i,c)=>cache[c][i]||(cache[c][i]=gomokuThreat(board,i,c));
 function put(i,c){for(const id of cellWindows[i]){boardScore-=windowScore(id);counts[c][id]++;boardScore+=windowScore(id);}board[i]=c;hash^=hashes[i][c];hash2^=hashes2[i][c];for(const p of nearby[i])near[p]++;for(const p of affected[i]){cache[1][p]=cache[2][p]=null;}}
 function take(i,c){for(const id of cellWindows[i]){boardScore-=windowScore(id);counts[c][id]--;boardScore+=windowScore(id);}board[i]=0;hash^=hashes[i][c];hash2^=hashes2[i][c];for(const p of nearby[i])near[p]--;for(const p of affected[i]){cache[1][p]=cache[2][p]=null;}}
 function choices(color,all=false){const enemy=3-color,list=[];for(let i=0;i<SIZE;i++)if(!board[i]&&(all||near[i]||!count&&i===112)){const own=point(i,color),op=point(i,enemy);list.push({i,own,op,order:Math.max(own.score,op.score*1.08)+own.score*.15-Math.abs(i%N-7)-Math.abs(Math.floor(i/N)-7)});}list.sort((a,b)=>b.order-a.order);return list;}
 function forcing(list){const wins=list.filter(m=>m.own.five);if(wins.length)return {moves:wins,win:true};const blocks=list.filter(m=>m.op.five);if(blocks.length)return {moves:blocks,loss:blocks.length>1};const forks=list.filter(m=>m.own.fours>=2);if(forks.length)return {moves:forks,fork:true};return {moves:list};}
 function search(n,alpha,beta,color,ply,q=0){
  if((++nodes&15)===0&&Date.now()>deadline)throw timeout;
  const key=(hash>>>0)+','+(hash2>>>0)+':'+color,entry=tt.get(key),original=alpha;
  const list=choices(color),f=forcing(list);if(!list.length)return 0;if(f.win)return WIN-ply;if(f.loss)return -WIN+ply+1;if(f.fork)return WIN-ply-2;
  if(n>0&&entry&&entry.depth>=n){const cached=entry.score>WIN-1000?entry.score-ply:entry.score<-WIN+1000?entry.score+ply:entry.score;if(entry.flag==='exact')return cached;if(entry.flag==='lower')alpha=Math.max(alpha,cached);else beta=Math.min(beta,cached);if(alpha>=beta)return cached;}
  const own=Math.max(...list.map(m=>m.own.score)),op=Math.max(...list.map(m=>m.op.score)),evaluation=Math.max(-WIN/4,Math.min(WIN/4,boardScore*(color===1?1:-1)+Math.min(10000,own)*.08-Math.min(10000,op)*.06));let candidates=f.moves,stand=-Infinity;
  if(n<=0){if(q>=qDepth)return evaluation;if(candidates!==list){/* An immediate four must be answered even at the horizon. */}else{stand=evaluation;if(stand>=beta)return stand;alpha=Math.max(alpha,stand);candidates=list.filter(m=>m.own.fours>0).slice(0,8);if(!candidates.length)return stand;}}
  else if(candidates===list){const width=Math.min(beam,ply<=1?18:12);candidates=list.filter((m,i)=>i<width||m.own.fours||m.op.fours||m.op.threes>=2);}
  if(entry?.move!=null)candidates.sort((a,b)=>(b.i===entry.move?1:0)-(a.i===entry.move?1:0));
  let value=stand,best=null,index=0;for(const m of candidates){put(m.i,color);let v;try{const reduced=n>=3&&index>=5&&!m.own.fours&&!m.op.fours&&!m.own.threes&&!m.op.threes;if(reduced){v=-search(n-2,-alpha-1,-alpha,3-color,ply+1,q);if(v>alpha)v=-search(n-1,-beta,-alpha,3-color,ply+1,q);}else v=-search(n>0?n-1:0,-beta,-alpha,3-color,ply+1,q+(n<=0?1:0));}finally{take(m.i,color);}index++;if(v>value){value=v;best=m.i;}alpha=Math.max(alpha,v);if(alpha>=beta)break;}
  if(n>0&&tt.size<80000)tt.set(key,{depth:n,score:value>WIN-1000?value+ply:value<-WIN+1000?value-ply:value,move:best,flag:value<=original?'upper':value>=beta?'lower':'exact'});return value;
 }
 // A win is proved only along actual forcing fours: the defender's
 // immediate winning replies and every required block are checked explicitly.
 const started=Date.now();let proofDeadline=Math.min(deadline,started+Math.min(750,budget*.27));const proofCache=new Map();let proofNodes=0;
 function forcingWin(attacker,left,threes=false){
  if(Date.now()>proofDeadline)throw timeout;proofNodes++;if(left<=0)return null;
  const key=(hash>>>0)+','+(hash2>>>0)+':'+attacker+':'+left+':'+threes;if(proofCache.has(key))return proofCache.get(key);
  const list=choices(attacker),forced=forcing(list);if(forced.win)return [forced.moves[0].i];if(forced.loss)return null;
  const attacks=(forced.moves!==list?forced.moves:list).filter(m=>m.own.fours>0||threes&&m.own.threes>0);
  for(const m of attacks){put(m.i,attacker);let line=null;
   try{const replies=choices(3-attacker);if(replies.some(r=>r.own.five))continue;const blocks=replies.filter(r=>r.op.five);
    if(blocks.length>=2)line=[m.i,blocks[0].i,blocks[1].i];
    else if(blocks.length===1){const block=blocks[0].i;put(block,3-attacker);try{const rest=forcingWin(attacker,left-2,threes);if(rest)line=[m.i,block,...rest];}finally{take(block,3-attacker);}}
    else if(threes&&left>2){let all=true,worst=[];for(const defense of choices(3-attacker,true)){put(defense.i,3-attacker);let rest;try{rest=forcingWin(attacker,left-2,true);}finally{take(defense.i,3-attacker);}if(!rest){all=false;break;}if(rest.length>worst.length)worst=[defense.i,...rest];}if(all&&worst.length)line=[m.i,...worst];}
   }finally{take(m.i,attacker);}if(line){proofCache.set(key,line);return line;}
  }
  proofCache.set(key,null);return null;
 }
 const color=g.side==='w'?1:2,toMove=i=>({kind:'place',to:String.fromCharCode(97+i%N)+(N-Math.floor(i/N))});
 const initialChoices=choices(color),initialForced=forcing(initialChoices);
 if(count===0&&openingTier){
  // In freestyle the central nine intersections all leave ample room to build in four directions.
  const rootScores=[112,97,111,113,127,96,98,126,128].map((i,j)=>({move:toMove(i),score:j===0?30:j<5?12:0}));
  const move=rootScores[0].move;onProgress?.({depth:1,move,pv:[move]});
  return {move,score:30,depth:1,nodes:1,rootScores};
 }
 if(count===0){
  const move=toMove(112);onProgress?.({depth:1,move,pv:[move]});
  return {move,score:0,depth:1,nodes:1,rootScores:[{move,score:0}]};
 }
 // With a single center stone all rotations and reflections of a reply have identical value.
 const centerReply=count===1&&!!board[112];
 function orbit(i){
  const x=i%N-7,y=Math.floor(i/N)-7;
  return [...new Set([[x,y],[x,-y],[-x,y],[-x,-y],[y,x],[y,-x],[-y,x],[-y,-x]].map(([a,b])=>(b+7)*N+a+7))];
 }
 if(!initialForced.win&&!initialForced.fork&&initialForced.moves!==initialChoices&&initialForced.moves.length===1){const move=toMove(initialForced.moves[0].i);onProgress?.({depth:1,move,pv:[move]});return {move,score:0,depth:1,nodes:1,rootScores:[{move,score:0}],mandatory:true,proven:false};}
 let proof=null,enemyProof=null;
 if(count>=4&&budget>20&&proofDepth>0)try{proof=forcingWin(color,proofDepth);if(!proof)proof=forcingWin(color,Math.min(11,proofDepth),true);if(!proof)enemyProof=forcingWin(3-color,Math.min(11,proofDepth),true);}catch(e){if(e!==timeout)throw e;}
 if(proof){const move=toMove(proof[0]),score=WIN-proof.length,pv=proof.map(toMove);onProgress?.({depth:proof.length,move,pv,proven:true});return {move,score,depth:proof.length,nodes:nodes+proofNodes,rootScores:[{move,score}],proven:true};}
 let roots=initialChoices;if(!roots.length)throw Error('没有合法落点');
 const forced=forcing(roots);if(forced.win||forced.fork||forced.moves!==roots)roots=forced.moves;
 else{
  if(style){
   const caution=Math.max(-1,Math.min(1,(style.attack??.5)-(style.defense??.5)));
   for(const m of roots)m.order+=caution*(m.op.score-m.own.score)*.18;
   roots.sort((a,b)=>b.order-a.order);
  }
  if(centerReply){const seen=new Set();roots=roots.filter(m=>{const key=Math.min(...orbit(m.i));if(seen.has(key))return false;seen.add(key);return true;});}
  roots=roots.filter((m,i)=>i<beam||enemyProof?.includes(m.i));if(count<8)for(let i=roots.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));if(Math.abs(roots[i].order-roots[j].order)<2)[roots[i],roots[j]]=[roots[j],roots[i]];}}
 // Verify candidate safety against a real continuous-threat reply before
 // trusting a horizon score. Timeouts never count as a refutation.
 const losing=new Set(),defenseDeadline=Math.min(deadline,started+Math.min(1400,budget*.4));
 if(count>=4&&budget>200&&proofDepth>0&&!forced.win&&!forced.fork)for(const m of roots){if(Date.now()>=defenseDeadline)break;proofDeadline=Math.min(defenseDeadline,Date.now()+Math.max(12,Math.min(65,budget*.025)));put(m.i,color);try{if(forcingWin(3-color,Math.min(11,proofDepth),true))losing.add(m.i);}catch(e){if(e!==timeout)throw e;}finally{take(m.i,color);}}
 if(losing.size&&losing.size<roots.length)roots=roots.filter(m=>!losing.has(m.i));
 if(guard&&!forced.win&&!forced.fork){const safe=[];for(const m of roots){put(m.i,color);try{if(!choices(3-color).some(r=>r.own.five||r.own.fours>=2))safe.push(m);}finally{take(m.i,color);}}if(safe.length)roots=safe;}
 let best=roots[0].i,score=0,ranked=[],stable=0;
 if(forced.win||forced.fork){score=WIN-(forced.win?1:3);ranked=roots.map(m=>({move:{kind:'place',to:String.fromCharCode(97+m.i%N)+(N-Math.floor(m.i/N))},score}));nodes=1;}
 else for(let n=1;n<=depth;n++){
  const attempt=[];let alpha=-Infinity,complete=true;roots.sort((a,b)=>(b.i===best?1:0)-(a.i===best?1:0));
  for(const m of roots){if(Date.now()>deadline){complete=false;break;}put(m.i,color);let v;try{v=-search(n-1,-Infinity,exactRoots?Infinity:-alpha,3-color,1);}catch(e){if(e!==timeout)throw e;complete=false;break;}finally{take(m.i,color);}attempt.push({i:m.i,score:v});alpha=Math.max(alpha,v);}
  if(complete&&attempt.length){attempt.sort((a,b)=>b.score-a.score);stable=best===attempt[0].i&&Math.abs(score-attempt[0].score)<120?stable+1:0;best=attempt[0].i;score=attempt[0].score;reached=n;ranked=attempt.map(m=>({move:{kind:'place',to:String.fromCharCode(97+m.i%N)+(N-Math.floor(m.i/N))},score:m.score}));}
  if(complete&&onProgress){put(best,color);const reply=tt.get((hash>>>0)+','+(hash2>>>0)+':'+(3-color))?.move;take(best,color);const move={kind:'place',to:String.fromCharCode(97+best%N)+(N-Math.floor(best/N))};onProgress({depth:reached,move,pv:[move,...(reply!=null?[{kind:'place',to:String.fromCharCode(97+reply%N)+(N-Math.floor(reply/N))}]:[])]});}if(adaptiveTime&&count>=4&&complete&&n>=2&&(stable<3||score<-3500)&&Date.now()-started>budget*.5)deadline=Math.min(started+budget*3,Math.max(deadline,Date.now()+budget*.65));if(!complete)break;if(n>=6&&stable>=3&&Date.now()-started>budget*.6&&(ranked.length===1||ranked[0].score-ranked[1].score>3500))break;
 }
 if(centerReply){
  if(!ranked.length)ranked=[{move:toMove(best),score}];
  const expand=row=>{const i=(N-Number(row.move.to.slice(1)))*N+row.move.to.charCodeAt(0)-97;return orbit(i).map(j=>({move:toMove(j),score:row.score}));};
  ranked=ranked.flatMap(expand);
  const equivalent=orbit(best);best=equivalent[Math.floor(rng()*equivalent.length)];
 }
 if(openingTier){
  for(const row of ranked){
   const i=(N-Number(row.move.to.slice(1)))*N+row.move.to.charCodeAt(0)-97;
   const own=point(i,color),attack=own.score,block=point(i,3-color).score;
   row.presses=!!(own.fours||own.threes);
   const neighbors=nearby[i].filter(j=>board[j]===color),adjacent=neighbors.filter(j=>Math.max(Math.abs(j%N-i%N),Math.abs(Math.floor(j/N)-Math.floor(i/N)))===1).length;
   row.connection=openingTier==='easy'?1+Math.min(3,adjacent)*2+Math.min(4,neighbors.length)*.3:1;
   row.blockBias=(block-attack)/(24+block+attack);
  }
 }
 return {move:{kind:'place',to:String.fromCharCode(97+best%N)+(N-Math.floor(best/N))},score,depth:reached,nodes:nodes+proofNodes,rootScores:ranked,proven:!!(forced.win||forced.fork)};
}
