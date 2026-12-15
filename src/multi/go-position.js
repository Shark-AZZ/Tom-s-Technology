import {neighbors,trial,score,positionKey} from '../../shared/games/go.js';
import {idAt} from '../../shared/games/common.js';
const cache=new Map();
function distance(view,side){const result=new Uint16Array(view.grid.length);result.fill(65535);const queue=[];for(let i=0;i<view.grid.length;i++)if(view.grid[i]?.color===side){result[i]=0;queue.push(i);}for(let head=0;head<queue.length;head++){const i=queue[head];for(const n of neighbors(view,i))if(!view.grid[n]&&result[n]>result[i]+1){result[n]=result[i]+1;queue.push(n);}}return result;}
// Live figures are an estimate, not a dead-group adjudication. Only nearby,
// clearly favoured empty points contribute, so the first stone cannot claim
// the whole empty board as the final area-counting function would.
export function goPositionInfo(view){
 if(view.kind!=='go')return null;
 const key=JSON.stringify([view.side,view.go,positionKey(view)]);if(cache.has(key))return cache.get(key);
 const counts={w:0,b:0},territory={w:0,b:0},blocked=new Set();for(let i=0;i<view.grid.length;i++){const p=view.grid[i];if(p)counts[p.color]++;else if(!trial(view,i))blocked.add(idAt(view,i));}
 const final=(view.go?.passes||0)>=2,komi=view.go?.komi??7.5;
 if(!final){const black=distance(view,'w'),white=distance(view,'b');for(let i=0;i<view.grid.length;i++)if(!view.grid[i]){if(black[i]<=3&&white[i]>=black[i]+2)territory.w++;else if(white[i]<=3&&black[i]>=white[i]+2)territory.b++;}}
 const points=final?score(view):{w:counts.w+territory.w,b:counts.b+territory.b+komi};
 const info={blocked,points,stones:counts,territory,captures:{w:view.go?.captures?.w||0,b:view.go?.captures?.b||0},komi,final};if(cache.size>=6)cache.delete(cache.keys().next().value);cache.set(key,info);return info;
}
export function goScoreLabel(info,side){return `${info.final?'数':'估'} ${info.points[side]} · 提${info.captures[side]}`;}
