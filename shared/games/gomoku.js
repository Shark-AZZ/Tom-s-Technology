import {at,inside,index,locate,idAt,directions,piece,victory} from './common.js';
export function setup(g){g.grid=Array(225).fill(null);}
export function actions(g){const out=[];for(let i=0;i<225;i++){const p=g.grid[i];if(!p||g.hidden&&p.color!==g.side&&!p.revealed)out.push({kind:'place',to:idAt(g,i)});}return out;}
export function apply(g,a){const to=locate(g,a.to),existing=g.grid[to];if(existing){g.grid[to]={...existing,revealed:true};return {revealed:existing,collision:true};}const p=piece(g.side,'s',{revealed:!g.hidden});g.grid[to]=p;if(g.hidden){const x=to%15,y=Math.floor(to/15);for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){const n=at(g,x+dx,y+dy);if(n&&n.color!==g.side)g.grid[index(g,x+dx,y+dy)]={...n,revealed:true};}}return {moving:p,to};}
export function result(g){for(let i=0;i<225;i++){const p=g.grid[i];if(!p)continue;const x=i%15,y=Math.floor(i/15);for(const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]){let n=1;for(let step=1;step<5;step++)if(at(g,x+dx*step,y+dy*step)?.color===p.color)n++;else break;if(n>=5)return victory(p.color,'五子连珠');}}if(g.grid.every(Boolean))return victory(null,'棋盘已满');return null;}
export const values={s:1};
