import {createGame} from './index.js';
import {setFormation,randomSetup} from './army.js';
import {idAt,other} from './common.js';
import {searchPosition} from './search.js';

export function searchArmyFormation(side,{used=[],maxMs=13500,onProgress=()=>{}}={}){
 if(!['w','b'].includes(side))throw Error('布阵方无效');
 const started=Date.now(),deadline=started+maxMs,ledger=new Set(used);
 const owner=createGame({kind:'army',used:ledger});
 const candidates=[];
 for(let n=0;n<8;n++){
  if(n&&Date.now()>=started+maxMs*.2)break;
  randomSetup(owner,side,{used:ledger,strategic:true,deadline:started+maxMs*.2});
  candidates.push(owner.grid.flatMap((p,i)=>p?.color===side?[{to:idAt(owner,i),type:p.type}]:[]));
  onProgress({completed:0,total:24,etaMs:Math.max(0,deadline-Date.now()),formation:candidates[0]});
 }
 const samples=Array.from({length:3},()=>createGame({kind:'army'}));
 const scores=candidates.map(()=>[]),total=candidates.length*samples.length;
 let best=candidates[0],bestScore=-Infinity,completed=0,nodes=0;
 // Common sampled enemy armies make comparisons fair without inspecting the real opponent.
 for(const enemy of samples)for(let i=0;i<candidates.length;i++){
  const remaining=deadline-Date.now();if(remaining<50)return {formation:best,nodes,completed,source:'内置 AI · 满级'};
  const position=createGame({kind:'army'});
  position.grid=enemy.grid.map(p=>p?.color===other(side)?p:null);
  // setFormation expects all 25 own deployment stations to exist.
  for(let j=0;j<owner.grid.length;j++)if(owner.grid[j]?.color===side)position.grid[j]=owner.grid[j];
  setFormation(position,side,candidates[i]);
  position.confirmSetup('w');position.confirmSetup('b');
  const budget=Math.max(30,Math.min(400,Math.floor(remaining/(total-completed))));
  const result=searchPosition(position,'maximum',{budget,adaptiveTime:false});
  nodes+=result.nodes||0;completed++;
  scores[i].push((side==='w'?1:-1)*(Number.isFinite(result.reference)?result.reference:result.score));
  // Compare equally sampled candidates and penalize inconsistent responses.
  const covered=Math.max(...scores.map(s=>s.length));
  const ranked=scores.flatMap((s,j)=>s.length===covered?[{j,value:s.reduce((a,b)=>a+b,0)/s.length-.3*(Math.max(...s)-Math.min(...s))}]:[]).sort((a,b)=>b.value-a.value);
  best=candidates[ranked[0].j];bestScore=ranked[0].value;
  const etaMs=Math.min(Math.max(0,deadline-Date.now()),Math.max(0,(Date.now()-started)/completed*(total-completed)));
  onProgress({completed,total,etaMs,formation:best,nodes,score:bestScore});
 }
 return {formation:best,nodes,completed,score:bestScore,source:'内置 AI · 满级'};
}
