import {createGame} from '../shared/games/index.js';
import {other} from '../shared/games/common.js';
export function preparedMove(state,action,color){
 const cached=state.prepared,position=cached?.position;
 if(!position||cached.epoch!==state.createdAt||position.kind!==state.gameOptions.kind||!!position.hidden!==!!state.gameOptions.hidden||!!position.kids!==!!state.gameOptions.kids||position.log.length!==state.history.length||position.side!==color)return null;
 const game=createGame(state.gameOptions,{current:position,initial:position,frames:[]}),played=game.move(action);
 const viewer=played.assigned&&played.assigned!==color?other(color):color,result=game.outcome();
 return {view:game.view(viewer,undefined,{reveal:!!result}),result,position:game.raw(),played,viewer};
}
