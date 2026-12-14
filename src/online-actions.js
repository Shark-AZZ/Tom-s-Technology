import {createGame} from '../shared/games/index.js';
import {idAt,locate} from '../shared/games/common.js';

export function prepareFormation(state,color){
 const game=createGame(state.gameOptions);Object.assign(game,{grid:structuredClone(state.view.grid),setupReady:{...state.view.setupReady},phase:'setup'});game.confirmSetup(color,true);
 return game.grid.flatMap((p,i)=>p?.color===color?[{to:idAt(game,i),type:p.type}]:[]);
}
export function projectSetup(s,color,input){
 const view=structuredClone(s.view);
 if(input.from){const a=locate(view,input.from),b=locate(view,input.to);[view.grid[a],view.grid[b]]=[view.grid[b],view.grid[a]];}
 else if(input.formation){for(const row of input.formation)view.grid[locate(view,row.to)]={color,type:row.type,revealed:true};}
 else{view.setupReady={...view.setupReady,[color]:true};if(view.setupReady.w&&view.setupReady.b)view.phase='play';}
 const views=s.views?.slice();if(views)views[s.history.length]=view;return {...s,view,views};
}
export function projectQuota(s,action,color,input){
 const hints=structuredClone(s.hints),target=input.target||color;
 if(action==='hint-request')hints[color].request={id:input.id,from:color};
 else if(action==='hint-grant'){hints[target].limit=input.count;hints[target].request=null;}
 else{if(action==='hint-reject'&&hints[target].request?.id===input.id)hints[target].rejected=(hints[target].rejected||0)+1;hints[target].request=null;}
 return {...s,hints};
}
