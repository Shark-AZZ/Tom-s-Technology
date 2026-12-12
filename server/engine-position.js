import {Chess} from 'chess.js';
import {uciMove} from './ai-profiles.js';
export function enginePosition(fen,history){
 if(Array.isArray(history)&&history.length&&history.length<=2000){try{const c=new Chess(),moves=[];for(const m of history){const move=c.move(m);moves.push(uciMove(move));}if(c.fen()===fen)return 'position startpos moves '+moves.join(' ');}catch{}}
 return 'position fen '+fen;
}
export function maximumOpening(analysis,rng=Math.random){
 const best=analysis.rows.find(r=>r.uci===analysis.best);if(!best||best.mate!=null||best.depth<8||!Number.isFinite(best.cp))return analysis.best;
 const pool=analysis.rows.filter(r=>r.depth===best.depth&&r.mate==null&&r.cp>=best.cp-8);return pool.length?pool[Math.min(pool.length-1,Math.floor(rng()*pool.length))].uci:analysis.best;
}
