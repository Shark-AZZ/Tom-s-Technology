export const TURN_LIMIT_MS=5*60*1000;
export function timeoutResult(side,elapsed){return elapsed>=TURN_LIMIT_MS?{winner:side==='w'?'b':'w',loser:side,reason:'超时（5分钟未落子）'}:null;}
// The deadline belongs to this turn and survives reconnects and server restarts.
// Requests do not reset it; completing a move or starting a new game does.
export function expireRoomTurn(room,now=Date.now()){
 if(room.result)return false;
 if(!room.started||room.chess.phase==='setup'){room.turnLimit=null;return false;}
 const side=room.chess.turn(),key=[room.createdAt,room.chess.history().length,side].join(':');
 if(room.turnLimit?.key!==key)room.turnLimit={key,expiresAt:now+TURN_LIMIT_MS};
 const result=timeoutResult(side,TURN_LIMIT_MS+now-room.turnLimit.expiresAt);if(!result)return false;
 room.result=result;room.pending=null;room.endedAt=room.turnLimit.expiresAt;return true;
}
