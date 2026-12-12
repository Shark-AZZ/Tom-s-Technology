import {apply as armyApply} from '../../shared/games/army.js';
import {apply as kidsApply} from '../../shared/games/kids.js';
import {locate} from '../../shared/games/common.js';
export function armyCaptureTone(view,from,to){
 if(view.kind!=='army')return '';
 const attacker=view.grid[locate(view,from)],defender=view.grid[locate(view,to)];
 if(!attacker||!defender||attacker.color===defender.color||attacker.type==='?'||defender.type==='?')return '';
 const position={...view,grid:view.grid.slice()},result=(view.kids?kidsApply:armyApply)(position,{from,to});
 return result.attackerLost?(result.defenderLost?'trade':'loss'):'win';
}
