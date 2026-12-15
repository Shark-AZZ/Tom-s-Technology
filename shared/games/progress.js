import {pieceName} from './catalog.js';
import {locate} from './common.js';
import {gomokuThreat} from './gomoku-search.js';
function plan(view,grid,a,side){
 if(!a)return '继续检查反击';
 if(view.kind==='gomoku'&&!view.hidden){const board=Int8Array.from(grid,p=>p?.color==='w'?1:p?2:0),i=locate(view,a.to),own=gomokuThreat(board,i,side==='w'?1:2),enemy=gomokuThreat(board,i,side==='w'?2:1);
  if(own.five)return '直接连成五子';if(enemy.five)return '封住对手直接成五点';if(own.fours>=2)return '制造双成五威胁';if(enemy.fours>=2)return '阻止对手制造双威胁';if(own.fours)return '冲四迫使对手防守';if(enemy.threes)return '压制对手活三与后续冲四';if(own.threes)return '建立活三，准备连续进攻';return '争取连线空间并保留后续应手';}
 if(view.kind==='go')return a.kind==='pass'?'局面已定，停一手等待数子':'检查棋块气数，连接薄弱处并围空';
 if(a.kind==='flip')return '获取可见信息后再判断风险';if(grid[locate(view,a.to)])return '比较吃子收益与对方反击';return '改善位置并检查对方反击';
}
export function progressLines(view,update){
 const pv=update.pv||[update.move].filter(Boolean),grid=view.grid.slice(),name=(a,side)=>{if(!a)return '仍在检查反击';if(a.kind==='pass')return '停一手';const p=grid[locate(view,a.from)],label=a.kind==='pass'?'停一手':a.kind==='place'?'棋子':a.kind==='flip'?'翻开棋子':pieceName(view.kind,p?.type,side);return label+'（'+(a.from?a.from+' → ':'')+a.to+'）';};
 const first=name(pv[0],view.side),ownPlan=plan(view,grid,pv[0],view.side);if(pv[0]?.from){grid[locate(view,pv[0].to)]=grid[locate(view,pv[0].from)];grid[locate(view,pv[0].from)]=null;}else if(pv[0]?.kind==='place')grid[locate(view,pv[0].to)]={color:view.side,type:'s'};
 const opponent=view.side==='w'?'b':'w';return ['我方：'+ownPlan+' · '+(update.depth||1)+' 层','对方可能：'+name(pv[1],opponent)+(pv[1]?'，'+plan(view,grid,pv[1],opponent):''),'候选：'+first];
}
