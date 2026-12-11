import {at,inside,index,locate,idAt,effective,royal,other,directions,action,piece,movePiece,victory} from './common.js';
import {freshShuffle} from './random.js';
const palace=(side,x,y)=>x>=3&&x<=5&&(side==='w'?y>=7&&y<=9:y>=0&&y<=2);
export function setup(g,{used}={}){
 g.grid=Array(90).fill(null);const back=['r','n','b','a','k','a','b','n','r'];
 for(const side of ['w','b']){const y=side==='w'?9:0;back.forEach((type,x)=>g.grid[index(g,x,y)]=piece(side,type));for(const x of [1,7])g.grid[index(g,x,side==='w'?7:2)]=piece(side,'c');for(const x of [0,2,4,6,8])g.grid[index(g,x,side==='w'?6:3)]=piece(side,'p');
  if(g.hidden){const positions=g.grid.flatMap((p,i)=>p?.color===side&&p.type!=='k'?[i]:[]),bag=freshShuffle(positions.map(i=>g.grid[i]),{used,key:items=>side+':xq:'+items.map(p=>p.type).join('')});positions.forEach((i,j)=>g.grid[i]={...bag[j],cover:g.grid[i].type,revealed:false});}
 }
}
function add(g,result,from,x,y){if(!inside(g,x,y))return;const target=at(g,x,y);if(!target||target.color!==g.grid[from].color)result.push(action(idAt(g,from),idAt(g,index(g,x,y))));}
function pseudo(g,from){
 const p=g.grid[from],type=effective(p),x=from%9,y=Math.floor(from/9),moves=[];if(!p)return moves;
 if(type==='r'||type==='c'){for(const [dx,dy] of directions){let screened=false;for(let a=x+dx,b=y+dy;inside(g,a,b);a+=dx,b+=dy){const target=at(g,a,b);if(type==='r'){if(!target)add(g,moves,from,a,b);else{add(g,moves,from,a,b);break;}}else if(!screened){if(target)screened=true;else add(g,moves,from,a,b);}else if(target){add(g,moves,from,a,b);break;}}}}
 if(type==='n'){for(const [dx,dy] of [[1,2],[-1,2],[1,-2],[-1,-2],[2,1],[2,-1],[-2,1],[-2,-1]])if(!at(g,x+(Math.abs(dx)===2?Math.sign(dx):0),y+(Math.abs(dy)===2?Math.sign(dy):0)))add(g,moves,from,x+dx,y+dy);}
 if(type==='b'){for(const dx of [-2,2])for(const dy of [-2,2]){const nx=x+dx,ny=y+dy;if(!at(g,x+dx/2,y+dy/2)&&(g.hidden&&p.revealed||p.color==='w'&&ny>=5||p.color==='b'&&ny<=4))add(g,moves,from,nx,ny);}}
 if(type==='a'){for(const dx of [-1,1])for(const dy of [-1,1])if(g.hidden&&p.revealed||palace(p.color,x+dx,y+dy))add(g,moves,from,x+dx,y+dy);}
 if(type==='k'){for(const [dx,dy] of directions)if(palace(p.color,x+dx,y+dy))add(g,moves,from,x+dx,y+dy);const enemy=royal(g,other(p.color));if(enemy>=0&&enemy%9===x){let clear=true;for(let yy=Math.min(y,Math.floor(enemy/9))+1;yy<Math.max(y,Math.floor(enemy/9));yy++)if(at(g,x,yy))clear=false;if(clear)moves.push(action(idAt(g,from),idAt(g,enemy)));}}
 if(type==='p'){add(g,moves,from,x,y+(p.color==='w'?-1:1));if(p.color==='w'?y<=4:y>=5){add(g,moves,from,x-1,y);add(g,moves,from,x+1,y);}}
 return moves;
}
export function checked(g,side=g.side){const king=royal(g,side);if(king<0)return true;const target=idAt(g,king);return g.grid.some((p,i)=>p&&p.color!==side&&pseudo(g,i).some(m=>m.to===target));}
export function actions(g){const out=[];for(let from=0;from<90;from++){const p=g.grid[from];if(!p||p.color!==g.side)continue;for(const a of pseudo(g,from)){const to=locate(g,a.to),taken=g.grid[to];if(taken?.type==='k')continue;g.grid[from]=null;g.grid[to]={...p,revealed:true};const safe=!checked(g,p.color);g.grid[from]=p;g.grid[to]=taken;if(safe)out.push(a);}}return out;}
export function apply(g,a){return movePiece(g,a);}
export function result(g){if(!actions(g).length)return victory(other(g.side),checked(g)?'将死':'困毙');return null;}
export const values={k:30000,r:1000,c:500,n:450,b:220,a:220,p:100};
