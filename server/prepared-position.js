// Clients explicitly opt in to caching the hidden arrangement after preparation.
export function preparedPosition(room,member){
 const game=room.chess;if(!room.started||!member?.cacheHidden||!game.raw||!(game.hidden||game.kind==='army'))return null;
 const position=game.raw();position.grid=position.grid.map(p=>{if(!p)return null;const {id,...piece}=p;return piece;});
 return {epoch:room.createdAt,position};
}
