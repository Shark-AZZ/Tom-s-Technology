import { Chess } from 'chess.js';
export function outcome(chess) {
  if(chess.outcome)return chess.outcome();
  if(chess.isCheckmate()) return {text:`${chess.turn()==='w'?'黑':'白'}方获胜 · 将死`,winner:chess.turn()==='w'?'b':'w'};
  if(chess.isStalemate()) return {text:'和棋 · 无子可动',winner:null};
  if(chess.isInsufficientMaterial()) return {text:'和棋 · 子力不足',winner:null};
  if(Number(chess.fen().split(' ')[4])>=150) return {text:'和棋 · 七十五回合规则',winner:null};
  // Reconstruct all positions: repetition ignores move counters and uses legal en passant state.
  const replay=new Chess(), counts=new Map();
  const key=c=>c.fen().split(' ').slice(0,4).join(' ');
  counts.set(key(replay),1);
  for(const m of chess.history({verbose:true})) {replay.move({from:m.from,to:m.to,promotion:m.promotion}); const k=key(replay);counts.set(k,(counts.get(k)||0)+1);}
  if((counts.get(key(chess))||0)>=5) return {text:'和棋 · 五次重复局面',winner:null};
  return null;
}
export function claimable(chess){return chess.isThreefoldRepetition() || (!chess.outcome&&Number(chess.fen().split(' ')[4])>=100);}
export function undoCount(chess,color){const h=chess.history({verbose:true}); let i=h.length-1;while(i>=0&&h[i].color!==color)i--;return i<0?0:h.length-i;}
