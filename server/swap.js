export function swapPlayers(room,now=Date.now()){
 const restarting=room.chess.history().length>0;room.players.forEach(p=>{p.color=p.color==='w'?'b':'w';p.rematch=false;});
 room.chess.reset();room.clock=null;room.hints=null;room.hintReceipts=[];room.result=null;room.endedAt=null;if(restarting)room.createdAt=now;room.pending=null;
 return restarting;
}
