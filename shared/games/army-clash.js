// A clash event is a temporary disclosure, separate from persistent board views.
export function armyClash(game,action,{enabled=false,now=Date.now(),id=''}={}){
 if(!enabled||game.kind!=='army'||game.hidden||game.open||game.kids||!action.from)return null;
 const from=game.grid[game.width*(game.height-Number(action.from.slice(1)))+action.from.charCodeAt(0)-97],to=game.grid[game.width*(game.height-Number(action.to.slice(1)))+action.to.charCodeAt(0)-97];
 if(!from||!to||from.color===to.color)return null;
 return {id,from:action.from,to:action.to,expiresAt:now+2000,pieces:[{color:from.color,type:from.type},{color:to.color,type:to.type}]};
}
