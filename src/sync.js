import {Chess} from 'chess.js';
// The predicted board is separate from the last authoritative server snapshot.
export function predictMove(state,move) {
 const chess=new Chess(state.fen),m=chess.move(move);
 return {...state,fen:chess.fen(),turn:chess.turn(),check:chess.isCheck(),history:[...state.history,m],optimistic:true};
}
export function matchesPrediction(state,prediction) {
 const m=state.history[prediction.index];return !!m&&m.from===prediction.move.from&&m.to===prediction.move.to&&(m.promotion||'')===(prediction.move.promotion||'');
}
