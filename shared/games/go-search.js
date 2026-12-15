import {neighbors,group,trial,score} from './go.js';
import {idAt,other} from './common.js';

function eyes(g,i,side){const ns=neighbors(g,i);if(!ns.every(n=>g.grid[n]?.color===side))return false;const x=i%g.width,y=Math.floor(i/g.width);let bad=0;for(const dx of [-1,1])for(const dy of [-1,1]){const a=x+dx,b=y+dy;if(a>=0&&b>=0&&a<g.width&&b<g.height&&g.grid[b*g.width+a]?.color!==side)bad++;}return bad<=(ns.length===4?1:0);}
function evaluate(g,side){if(g.go.passes>=2){const s=score(g);return (s[side]-s[other(side)])*200;}
 let total=side==='b'?7.5:-7.5;const visited=new Set();for(let i=0;i<g.grid.length;i++){const p=g.grid[i];if(!p||visited.has(i))continue;const a=group(g,i);for(const j of a.stones)visited.add(j);const count=a.stones.size,l=a.liberties.size;let value=count*10+Math.min(l,8)*1.5;if(l===1)value-=count*19+15;else if(l===2)value-=count*3;total+=(p.color===side?1:-1)*value;}
 return total;
}
function candidateMoves(g,limit){const rows=[],stones=g.grid.reduce((n,p)=>n+!!p,0),side=g.side;for(let i=0;i<g.grid.length;i++){if(g.grid[i])continue;const x=i%g.width,y=Math.floor(i/g.width),edge=Math.min(x,y,g.width-1-x,g.height-1-y),near=neighbors(g,i),own=near.filter(n=>g.grid[n]?.color===side).length,enemy=near.filter(n=>g.grid[n]?.color===other(side)).length;
  if(stones===0&&!(edge===3&&(x===3||x===g.width-4)&&(y===3||y===g.height-4)))continue;
  if(!own&&!enemy&&edge<2&&stones<g.grid.length*.25)continue;
  if(eyes(g,i,side))continue;const t=trial(g,i);if(!t)continue;
  const child={...g,grid:t.grid,side:other(side),go:{...g.go,passes:0,seen:[...g.go.seen,t.key]}};let value=evaluate(child,side)-evaluate(g,side)+t.removed.length*14;
  if(t.own.liberties.size===1)value-=t.own.stones.size*24;
  // Prefer efficient connected shapes, corner enclosure and saving strings
  // under threat. Avoid filling a safe eye just to extend the move count.
  value+=own===1?4:own===2?2:own>=3?-8:0;value+=enemy*1.2;value+=edge===2?2:edge===3?3:0;
  if(!own&&!enemy){let nearest=99;for(let j=0;j<g.grid.length;j++)if(g.grid[j])nearest=Math.min(nearest,Math.abs(x-j%g.width)+Math.abs(y-Math.floor(j/g.width)));value+=nearest>=3&&nearest<=6?5:-2;}
  rows.push({a:{kind:'place',to:idAt(g,i)},child,value});
 }
 rows.sort((a,b)=>b.value-a.value);const pass={a:{kind:'pass',to:'pass'},child:{...g,side:other(side),go:{...g.go,passes:g.go.passes+1}},value:rows.length?-1000:0};return [...rows.slice(0,limit),pass];}
export function searchGo(g,difficulty='maximum',options={}){const maximum=difficulty==='maximum',skill=options.adaptive?.strength??.3,stoneCount=g.grid.filter(Boolean).length,budget=options.budget??(maximum?(stoneCount<6?260:stoneCount<60?1300:2200):difficulty==='hard'?650:difficulty==='normal'?260:100),deadline=Date.now()+Math.max(20,budget),beam=maximum?12:difficulty==='hard'?9:difficulty==='normal'?6:4;let nodes=0,depthDone=1;
 const roots=candidateMoves(g,maximum?20:12);if(!roots.length)throw Error('没有可行走法');let bestRows=roots.map(r=>({move:r.a,score:r.value,pv:[r.a]}));
 const evaluateNode=(node,depth,alpha,beta)=>{if(Date.now()>deadline)throw Error('timeout');nodes++;if(!depth||node.go.passes>=2)return {value:evaluate(node,node.side),pv:[]};let best=-Infinity,pv=[];for(const r of candidateMoves(node,beam)){const child=evaluateNode(r.child,depth-1,-beta,-alpha),value=-child.value;if(value>best){best=value;pv=[r.a,...child.pv];}alpha=Math.max(alpha,value);if(alpha>=beta)break;}return {value:best,pv};};
 const depthLimit=maximum?6:difficulty==='hard'?3:difficulty==='normal'&&skill>.5?2:1;
 for(let depth=2;depth<=depthLimit;depth++){try{const rows=[];for(const root of roots){const v=evaluateNode(root.child,depth-1,-Infinity,Infinity);rows.push({move:root.a,score:-v.value+root.value*.06,pv:[root.a,...v.pv]});}rows.sort((a,b)=>b.score-a.score);bestRows=rows;depthDone=depth;options.onProgress?.({move:rows[0].move,depth,nodes,pv:rows[0].pv,score:rows[0].score});}catch(error){if(error.message!=='timeout')throw error;break;}}
 bestRows.sort((a,b)=>b.score-a.score);const tolerance=maximum?0:difficulty==='hard'?2+(1-skill)*3:difficulty==='normal'?5+(1-skill)*6:12;const pool=bestRows.filter(r=>r.move.kind!=='pass'&&r.score>=bestRows[0].score-tolerance),rng=options.rng||Math.random,chosen=maximum||!pool.length?bestRows[0]:pool[Math.min(pool.length-1,Math.floor(rng()*pool.length))];
 // Never pass while a useful legal placement exists merely because depth
 // evaluation has a different scale from the opening ordering heuristic.
 const pick=chosen.move.kind==='pass'&&roots.length>1?bestRows.find(r=>r.move.kind==='place')||chosen:chosen;
 return {move:pick.move,score:pick.score,selectedScore:pick.score,rootScores:bestRows,nodes,depth:depthDone,pv:pick.pv};}
