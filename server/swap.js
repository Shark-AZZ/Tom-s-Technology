export function defaultPlayerSides(room){room.players.forEach((p,i)=>{p.color=i===0?'w':'b';});}
export function swapPlayers(room,now=Date.now()){
 const restarting=room.chess.history().length>0;room.players.forEach(p=>{p.color=p.color==='w'?'b':'w';p.rematch=false;});
 room.chess.reset();room.clock=null;room.hints=null;room.hintReceipts=[];room.result=null;room.endedAt=null;room.pkReveal=false;room.createdAt=Math.max(now,(room.createdAt||0)+1);room.pending=null;
 return restarting;
}
