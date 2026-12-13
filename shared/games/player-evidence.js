import {gomokuThreat} from './gomoku-search.js';
import {locate} from './common.js';
const clamp=n=>Math.max(0,Math.min(1,n));
export function playerEvidence(view,action,move={}){
 if(view.hidden||view.grid.some(p=>p?.type==='?'))return {};
 if(view.kind==='gomoku'){
  const board=Int8Array.from(view.grid,p=>p?.color==='w'?1:p?2:0),color=view.side==='w'?1:2,to=locate(view,action.to);if(to<0||board[to])return {};
  let best=0,danger=false;const own=gomokuThreat(board,to,color),enemy=gomokuThreat(board,to,3-color);
  for(let i=0;i<225;i++)if(!board[i]){const a=gomokuThreat(board,i,color),b=gomokuThreat(board,i,3-color);best=Math.max(best,Math.max(a.score,b.score*1.08)+a.score*.15);danger||=b.five;}
  if(own.five)return {purpose:1,technique:true};if(danger)return {purpose:enemy.five ? .95 : 0,technique:enemy.five};
  const score=Math.max(own.score,enemy.score*1.08)+own.score*.15;
  return {purpose:clamp(.25+.55*score/Math.max(1,best)),attack:own.score/(own.score+enemy.score+1),defense:enemy.score/(own.score+enemy.score+1),technique:own.fours>=2||own.threes>=2||enemy.fours>=2};
 }
 if(move.promotion||/[+#]/.test(move.san||''))return {purpose:.9,technique:true};
 if(move.captured)return {attack:1};if(view.check)return {purpose:.7,defense:1};return {};
}
