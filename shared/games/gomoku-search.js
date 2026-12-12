// Dedicated freestyle (five or more) search. No hidden information is inferred.
const N=15,SIZE=225,WIN=10000000,dirs=[[1,0],[0,1],[1,1],[1,-1]];
const inside=(x,y)=>x>=0&&x<N&&y>=0&&y<N;
const lines=Array.from({length:SIZE},(_,i)=>dirs.map(([dx,dy])=>Array.from({length:9},(_,k)=>{const x=i%N+(k-4)*dx,y=Math.floor(i/N)+(k-4)*dy;return inside(x,y)?y*N+x:-1;})));
const affected=lines.map((ls,i)=>[...new Set([i,...ls.flat().filter(i=>i>=0)])]);
const nearby=Array.from({length:SIZE},(_,i)=>{const out=[];for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++){const x=i%N+dx,y=Math.floor(i/N)+dy;if(inside(x,y))out.push(y*N+x);}return out;});
function winningPoints(line){const points=new Set();let five=false;for(let start=0;start<=4;start++){let stones=0,empty=-1,blocked=false;for(let k=start;k<start+5;k++){if(line[k]===2){blocked=true;break;}if(line[k]===1)stones++;else empty=k;}if(!blocked&&stones===5)five=true;if(!blocked&&stones===4)points.add(empty);}return {points,five};}
export function gomokuThreat(board,i,color){
 if(board[i])return {score:0,five:false,fours:0,threes:0};
 let five=false,threes=0,closed=0,twos=0;const fours=new Set();
 for(const indices of lines[i]){
  const line=indices.map((p,k)=>k===4?1:p<0||board[p]&&board[p]!==color?2:board[p]===color?1:0),w=winningPoints(line);five||=w.five;for(const p of w.points)fours.add(indices[p]);
  const extensions=new Set();for(let start=0;start<=4;start++){const slice=line.slice(start,start+5);if(slice.includes(2))continue;const count=slice.filter(v=>v===1).length;if(count===3){closed++;for(let k=start;k<start+5;k++)if(!line[k])extensions.add(k);}else if(count===2)twos++;}
  // A real open three must be able to create two distinct winning endpoints;
  // this also recognizes split threes and rejects wall-blocked fake threes.
  let open=false;for(const p of extensions){line[p]=1;if(winningPoints(line).points.size>=2)open=true;line[p]=0;if(open)break;}if(open)threes++;
 }
 const score=five?WIN:fours.size>=2?1000000:fours.size?90000+threes*10000:threes>=2?45000:threes?3500:closed?180+closed*12:twos*12;
 return {score,five,fours:fours.size,threes};
}
let seed=0x51f15e;function randomHash(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed>>>0;}
const hashes=Array.from({length:SIZE},()=>[0,randomHash(),randomHash()]),hashes2=Array.from({length:SIZE},()=>[0,randomHash(),randomHash()]);
export function searchGomoku(g,{budget=2300,depth=14,rng=Math.random,onProgress}={}){
 if(g.hidden)throw Error('暗子使用可见局面搜索');
 const board=Int8Array.from(g.grid,p=>p?.color==='w'?1:p?2:0),near=new Int16Array(SIZE),cache=[null,Array(SIZE),Array(SIZE)],deadline=Date.now()+Math.max(0,budget),timeout={},tt=new Map();
 let hash=0,hash2=0,nodes=0,reached=0,count=0;for(let i=0;i<SIZE;i++)if(board[i]){count++;hash^=hashes[i][board[i]];hash2^=hashes2[i][board[i]];for(const p of nearby[i])near[p]++;}
 const point=(i,c)=>cache[c][i]||(cache[c][i]=gomokuThreat(board,i,c));
 function put(i,c){board[i]=c;hash^=hashes[i][c];hash2^=hashes2[i][c];for(const p of nearby[i])near[p]++;for(const p of affected[i]){cache[1][p]=cache[2][p]=null;}}
 function take(i,c){board[i]=0;hash^=hashes[i][c];hash2^=hashes2[i][c];for(const p of nearby[i])near[p]--;for(const p of affected[i]){cache[1][p]=cache[2][p]=null;}}
 function choices(color){const enemy=3-color,list=[];for(let i=0;i<SIZE;i++)if(!board[i]&&(near[i]||!count&&i===112)){const own=point(i,color),op=point(i,enemy);list.push({i,own,op,order:Math.max(own.score,op.score*1.08)+own.score*.15-Math.abs(i%N-7)-Math.abs(Math.floor(i/N)-7)});}list.sort((a,b)=>b.order-a.order);return list;}
 function forcing(list){const wins=list.filter(m=>m.own.five);if(wins.length)return {moves:wins,win:true};const blocks=list.filter(m=>m.op.five);if(blocks.length)return {moves:blocks,loss:blocks.length>1};const forks=list.filter(m=>m.own.fours>=2);if(forks.length)return {moves:forks,fork:true};return {moves:list};}
 function search(n,alpha,beta,color,ply,q=0){
  if((++nodes&15)===0&&Date.now()>deadline)throw timeout;
  const key=(hash>>>0)+','+(hash2>>>0)+':'+color+':'+ply,entry=tt.get(key),original=alpha;
  const list=choices(color),f=forcing(list);if(!list.length)return 0;if(f.win)return WIN-ply;if(f.loss)return -WIN+ply+1;if(f.fork)return WIN-ply-2;
  if(n>0&&entry&&entry.depth>=n){if(entry.flag==='exact')return entry.score;if(entry.flag==='lower')alpha=Math.max(alpha,entry.score);else beta=Math.min(beta,entry.score);if(alpha>=beta)return entry.score;}
  const own=Math.max(...list.map(m=>m.own.score)),op=Math.max(...list.map(m=>m.op.score));let candidates=f.moves,stand=-Infinity;
  if(n<=0){if(q>=8)return own-op*1.08;if(candidates!==list){/* An immediate four must be answered even at the horizon. */}else{const danger=op>=45000;stand=danger?-Infinity:own-op*1.08;if(stand>=beta)return stand;alpha=Math.max(alpha,stand);candidates=list.filter(m=>m.own.fours>0||danger&&(m.op.fours>=2||m.op.threes>=2)).slice(0,8);if(!candidates.length)return own-op*1.08;}}
  else if(candidates===list)candidates=list.slice(0,ply<=1?16:10);
  if(entry?.move!=null)candidates.sort((a,b)=>(b.i===entry.move?1:0)-(a.i===entry.move?1:0));
  let value=stand,best=null,index=0;for(const m of candidates){put(m.i,color);let v;try{const reduced=n>=3&&index>=5&&!m.own.fours&&!m.op.fours&&!m.own.threes&&!m.op.threes;if(reduced){v=-search(n-2,-alpha-1,-alpha,3-color,ply+1,q);if(v>alpha)v=-search(n-1,-beta,-alpha,3-color,ply+1,q);}else v=-search(n>0?n-1:0,-beta,-alpha,3-color,ply+1,q+(n<=0?1:0));}finally{take(m.i,color);}index++;if(v>value){value=v;best=m.i;}alpha=Math.max(alpha,v);if(alpha>=beta)break;}
  if(n>0&&tt.size<80000)tt.set(key,{depth:n,score:value,move:best,flag:value<=original?'upper':value>=beta?'lower':'exact'});return value;
 }
 let roots=choices(g.side==='w'?1:2),color=g.side==='w'?1:2;if(!roots.length)throw Error('没有合法落点');
 const forced=forcing(roots);if(forced.win||forced.fork||forced.moves!==roots)roots=forced.moves;
 else{roots=roots.slice(0,20);if(count<8)for(let i=roots.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));if(Math.abs(roots[i].order-roots[j].order)<2)[roots[i],roots[j]]=[roots[j],roots[i]];}}
 let best=roots[0].i,score=0,ranked=[],stable=0;const started=Date.now();
 if(forced.win||forced.fork){score=WIN-(forced.win?1:3);ranked=roots.map(m=>({move:{kind:'place',to:String.fromCharCode(97+m.i%N)+(N-Math.floor(m.i/N))},score}));nodes=1;}
 else for(let n=1;n<=depth;n++){
  const attempt=[];let alpha=-Infinity,complete=true;roots.sort((a,b)=>(b.i===best?1:0)-(a.i===best?1:0));
  for(const m of roots){if(Date.now()>deadline){complete=false;break;}put(m.i,color);let v;try{v=-search(n-1,-Infinity,-alpha,3-color,1);}catch(e){if(e!==timeout)throw e;complete=false;break;}finally{take(m.i,color);}attempt.push({i:m.i,score:v});alpha=Math.max(alpha,v);}
  if(complete&&attempt.length){attempt.sort((a,b)=>b.score-a.score);stable=best===attempt[0].i&&Math.abs(score-attempt[0].score)<120?stable+1:0;best=attempt[0].i;score=attempt[0].score;reached=n;ranked=attempt.map(m=>({move:{kind:'place',to:String.fromCharCode(97+m.i%N)+(N-Math.floor(m.i/N))},score:m.score}));}
  if(complete&&onProgress){put(best,color);const reply=tt.get((hash>>>0)+','+(hash2>>>0)+':'+(3-color)+':1')?.move;take(best,color);const move={kind:'place',to:String.fromCharCode(97+best%N)+(N-Math.floor(best/N))};onProgress({depth:reached,move,pv:[move,...(reply!=null?[{kind:'place',to:String.fromCharCode(97+reply%N)+(N-Math.floor(reply/N))}]:[])]});}if(!complete||Math.abs(score)>WIN-1000)break;if(n>=6&&stable>=3&&Date.now()-started>budget*.6&&(ranked.length===1||ranked[0].score-ranked[1].score>3500))break;
 }
 return {move:{kind:'place',to:String.fromCharCode(97+best%N)+(N-Math.floor(best/N))},score,depth:reached,nodes,rootScores:ranked};
}
