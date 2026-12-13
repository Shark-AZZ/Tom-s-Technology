import {sampleReplies} from '../shared/games/reply-choice.js';
export const profiles={
 easy:{label:'简单',style:'轻松陪练',depth:2,time:100,pv:8,loss:400,bestChance:.12},
 normal:{label:'正常',style:'初级棋友',depth:5,time:240,pv:6,loss:150,bestChance:.45},
 hard:{label:'困难',style:'战术进攻',depth:22,time:1050,pv:4,loss:30,bestChance:1},
 maximum:{label:'满级',style:'快速深算',depth:null,time:2400,pv:1,hash:64,loss:0,bestChance:1}
};
export const strongestLevel='maximum';
export function profileFor(level){return profiles[level]||profiles.normal;}
// Built-in opponents use real engine strength limits. Analysis and external AI
// references retain the unrestricted profiles above.
export const builtinProfiles={
 easy:{...profiles.easy,depth:1,time:100,pv:8,skill:0,loss:650,bestChance:.08},
 normal:{...profiles.normal,depth:3,time:220,pv:6,skill:2,loss:280,bestChance:.28},
 hard:{...profiles.hard,depth:12,time:850,pv:1,skill:10},
 maximum:{...profiles.maximum,skill:20}
};
export function builtinProfileFor(level,adaptive){
 const p=builtinProfiles[level]||builtinProfiles.normal;if(level==='maximum'||!adaptive)return p;
 const s=Math.max(0,Math.min(.95,Number(adaptive.strength)||0));
 if(level==='easy')return {...p,depth:1+Math.round(s*2),time:100+Math.round(s*140),loss:Math.round(60-s*20),bestChance:.08+s*.28,supportWin:true,target:0};
 if(level==='hard')return {...p,depth:5+Math.round(s*9),time:400+Math.round(s*650),skill:4+Math.round(s*10),pv:4,loss:Math.round(90*(1-s)),bestChance:.6+s*.4};
 return {...p,depth:2+Math.round(s*7),skill:1+Math.round(s*13),time:180+Math.round(s*420),loss:Math.round(380-s*300),bestChance:.16+s*.65};
}
export function builtinCandidate(analysis,level,{adaptive,rng=Math.random}={}){
 if(!['easy','normal'].includes(level)&&!(level==='hard'&&adaptive))return analysis.best;
 const p=builtinProfileFor(level,adaptive),ranked=[...analysis.rows].filter(r=>Number.isFinite(r.cp)||r.mate!=null).sort((a,b)=>valueOf(b)-valueOf(a));
 if(!ranked.length)return analysis.best;
 const pool=ranked.filter(r=>valueOf(r)>=valueOf(ranked[0])-p.loss);
 if(ranked[0].mate>0)return ranked[0].uci;
 if(pool.length<2)return adaptive?ranked[0].uci:analysis.best;
 if(adaptive?.recent?.length)return sampleReplies(pool,{score:valueOf,id:r=>r.uci,window:Math.min(p.loss,level==='hard'?18:35),target:p.supportWin?p.target:undefined,recent:adaptive.recent,rng}).uci;
 if(p.supportWin&&ranked[0].mate==null){
  const gap=row=>Math.abs(valueOf(row)-p.target),nearest=Math.min(...pool.map(gap));
  const safe=pool.filter(row=>gap(row)<=nearest+6);
  return safe[Math.floor(rng()*safe.length)].uci;
 }
 if(rng()<p.bestChance){
  const equivalent=adaptive?pool.filter(row=>valueOf(row)>=valueOf(pool[0])-5):[pool[0]];
  return equivalent[Math.floor(rng()*equivalent.length)].uci;
 }
 return pool[1+Math.min(pool.length-2,Math.floor(rng()*(pool.length-1)))].uci;
}
export function uciMove(move){return move.from+move.to+(move.promotion||'');}
export function moveFromUci(uci){return {from:uci.slice(0,2),to:uci.slice(2,4),...(uci[4]?{promotion:uci[4]}:{})};}
export function valueOf(row){return row.mate!=null?(row.mate>0?100000-Math.abs(row.mate): -100000+Math.abs(row.mate)):row.cp;}
export function candidatePool(rows,level){
 const p=profileFor(level),sorted=[...rows].sort((a,b)=>valueOf(b)-valueOf(a));if(!sorted.length)return [];
 // Hard must preserve a forced win and prefer the shortest known mate.
 if((level==='hard'||level===strongestLevel)&&sorted[0].mate>0)return sorted.filter(r=>r.mate===sorted[0].mate);
 return sorted.filter(r=>valueOf(r)>=valueOf(sorted[0])-p.loss);
}
export function pickCandidate(rows,level,rng=Math.random){
 const pool=candidatePool(rows,level),p=profileFor(level);if(!pool.length)throw Error('引擎没有返回候选走法');
 if(level==='hard'||level===strongestLevel||pool.length===1||rng()<p.bestChance)return pool[0];
 const alternatives=pool.slice(1);return alternatives[Math.floor(rng()*alternatives.length)];
}
