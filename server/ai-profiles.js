export const profiles={
 easy:{label:'简单',style:'轻松陪练',depth:2,time:100,pv:8,loss:400,bestChance:.12},
 normal:{label:'正常',style:'初级棋友',depth:5,time:240,pv:6,loss:150,bestChance:.45},
 hard:{label:'困难',style:'战术进攻',depth:22,time:1050,pv:4,loss:30,bestChance:1},
 maximum:{label:'满级',style:'全力深算',depth:null,time:6000,pv:1,hash:64,loss:0,bestChance:1}
};
export const strongestLevel='maximum';
export function profileFor(level){return profiles[level]||profiles.normal;}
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
