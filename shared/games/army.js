import {at,inside,index,locate,idAt,other,directions,action,piece,victory} from './common.js';
import {freshShuffle,shuffle} from './random.js';
export const inventory={k:1,g:1,d:2,v:2,r:2,b:2,c:3,l:3,e:3,m:3,z:2,f:1};
export const ranks={k:9,g:8,d:7,v:6,r:5,b:4,c:3,l:2,e:1,m:0,z:0,f:0};
export const camp=(x,y)=>[[1,2],[3,2],[2,3],[1,4],[3,4],[1,9],[3,9],[2,8],[1,7],[3,7]].some(([a,b])=>a===x&&b===y);
export const headquarters=(x,y)=>(x===1||x===3)&&(y===0||y===11);
const territory=(side,y)=>side==='w'?y>=6:y<=5;
function allowed(p,i){const x=i%5,y=Math.floor(i/5);return territory(p.color,y)&&!camp(x,y)&&(p.type!=='f'||headquarters(x,y))&&(p.type!=='m'||(p.color==='w'?y>=10:y<=1))&&(p.type!=='z'||(p.color==='w'?y!==6:y!==5));}
export function validSetup(g,side){return g.grid.every((p,i)=>!p||p.color!==side||allowed(p,i));}
export function setFormation(g,side,formation){
 if(g.phase!=='setup'||g.setupReady?.[side]||!Array.isArray(formation)||formation.length!==25)throw Error('当前不能更改布阵');
 const grid=g.grid.slice(),positions=new Set(grid.flatMap((p,i)=>p?.color===side?[i]:[])),bags=new Map();
 for(const p of grid)if(p?.color===side){if(!bags.has(p.type))bags.set(p.type,[]);bags.get(p.type).push(p);}
 for(const row of formation){const i=locate(g,row?.to),p=bags.get(row?.type)?.pop();if(!positions.delete(i)||!p||!allowed(p,i))throw Error('布阵位置无效');grid[i]=p;}
 if(positions.size)throw Error('布阵棋子不完整');g.grid=grid;
}
export function randomSetup(g,side,{used=new Set(),strategic=false,deadline=Infinity}={}){
 const spots=g.grid.flatMap((p,i)=>p?.color===side?[i]:[]),pieces=spots.map(i=>g.grid[i]),marker='@army-last:'+side+':';let previous=null;for(const entry of used)if(entry.startsWith(marker))try{previous=JSON.parse(entry.slice(marker.length));}catch{}
 let best=null,score=-Infinity,samples=0;for(let attempt=0;attempt<1000;attempt++){const slots=new Map(),remaining=new Set(spots);for(const type of ['f','m','z','rest']){const group=shuffle(pieces.filter(p=>type==='rest'?!['f','m','z'].includes(p.type):p.type===type));for(const p of group){const candidates=shuffle([...remaining].filter(i=>allowed(p,i)));if(!candidates.length)throw Error('布阵位置不足');const i=candidates[0];slots.set(i,p);remaining.delete(i);}}
 const types=spots.map(i=>slots.get(i).type),key='army:'+side+':'+types.join('');if(used.has(key))continue;const matches=previous?types.reduce((n,t,i)=>n+(t===previous[i]?1:0),0):0;const rating=strategic?formationQuality(slots,side)-matches*25:-matches;
 if(rating>score){best={slots,types,key};score=rating;}
 if(++samples>=(strategic?64:32)||!strategic&&!matches||Date.now()>=deadline)break;}
 if(!best)throw Error('请重新生成布阵');
 if(strategic)for(let n=0;n<64&&Date.now()<deadline;n++){
  const [a,b]=shuffle(spots).slice(0,2),pa=best.slots.get(a),pb=best.slots.get(b);
  if(pa.type===pb.type||!allowed(pa,b)||!allowed(pb,a))continue;
  const slots=new Map(best.slots);slots.set(a,pb);slots.set(b,pa);
  const types=spots.map(i=>slots.get(i).type),key='army:'+side+':'+types.join('');
  if(used.has(key))continue;
  const matches=previous?types.reduce((sum,t,i)=>sum+(t===previous[i]?1:0),0):0;
  const rating=formationQuality(slots,side)-matches*25;
  if(rating>score){best={slots,types,key};score=rating;}
 }
 used.add(best.key);for(const entry of used)if(entry.startsWith(marker))used.delete(entry);used.add(marker+JSON.stringify(best.types));spots.forEach(i=>g.grid[i]=best.slots.get(i));
}
// Deployment searches score only the owner's army. Enemy identities remain unknown.
function formationQuality(slots,side){
 const pieces=[...slots],flag=pieces.find(([,p])=>p.type==='f')?.[0];
 const distance=(a,b)=>Math.abs(a%5-b%5)+Math.abs(Math.floor(a/5)-Math.floor(b/5));
 let score=0,frontPower=0,reserveEngineer=0;
 for(const [i,p] of pieces){
  const x=i%5,y=Math.floor(i/5),depth=side==='w'?11-y:y,rank=ranks[p.type],d=distance(i,flag);
  if(p.type==='f')continue;
  if(headquarters(x,y)){score-=80+(rank||1)*25;continue;}
  if(p.type==='m'){
   score+=d===1?36:d===2?20:Math.max(0,14-d*3);
   for(const [j,q] of pieces)if(j>i&&q.type==='m'&&distance(i,j)===1)score-=5;
   continue;
  }
  if(p.type==='z'){
   score+=depth>=1&&depth<=3?24:4;
   const guarded=pieces.filter(([j,q])=>ranks[q.type]>=7&&distance(i,j)<=2).length;
   score+=Math.min(2,guarded)*10;
   if(pieces.some(([j,q])=>j!==i&&q.type==='z'&&distance(i,j)<3))score-=18;
  }else if(p.type==='e'){
   score+=(x===0||x===4||depth===1||depth===5)?18:0;
   score+=depth>=3?18:8;if(depth<=2)reserveEngineer++;
  }else{
   if(rank>=7)score+=depth>=2&&depth<=4?32:depth===5?5:12;
   else if(rank>=5)score+=depth>=3?20:8;
   else score+=depth>=4?14:6;
   if(depth===5&&rank>=5)frontPower++;
   if(d<=2&&rank>=4&&rank<=7)score+=12;
  }
  // Early access to a protected camp helps avoid exposing valuable pieces.
  for(const [dx,dy] of directions)if(camp(x+dx,y+dy))score+=rank>=5?7:3;
 }
 score+=Math.min(2,frontPower)*22;
 if(!frontPower)score-=35;
 score+=reserveEngineer===1?22:reserveEngineer===0?-16:0;
 return score;
}
export function setup(g,options={}){
 g.grid=Array(60).fill(null);for(const side of ['w','b']){const positions=Array.from({length:60},(_,i)=>i).filter(i=>territory(side,Math.floor(i/5))&&!camp(i%5,Math.floor(i/5)));const bag=Object.entries(inventory).flatMap(([type,n])=>Array.from({length:n},()=>piece(side,type)));positions.forEach((i,j)=>g.grid[i]=bag[j]);if(!g.hidden)randomSetup(g,side,options);}
 if(g.hidden){const positions=g.grid.flatMap((p,i)=>p?[i]:[]),bag=freshShuffle(positions.map(i=>g.grid[i]),{used:options.used,key:items=>'army-flip:'+items.map(p=>p.color+p.type).join('')});positions.forEach((i,j)=>g.grid[i]={...bag[j],revealed:false});g.assigned=false;}else{g.phase='setup';g.setupReady={w:false,b:false};}
}
function railway(x,y,nx,ny){if(Math.abs(x-nx)+Math.abs(y-ny)!==1)return false;if(y===ny&&[1,5,6,10].includes(y))return true;if(x===nx&&(x===0||x===4)&&Math.min(y,ny)>=1&&Math.max(y,ny)<=10)return true;return x===2&&nx===2&&Math.min(y,ny)===5&&Math.max(y,ny)===6;}
function road(x,y,nx,ny){if(Math.abs(x-nx)>1||Math.abs(y-ny)>1)return false;if((y<=5)!==(ny<=5))return x===nx&&[0,2,4].includes(x)&&Math.abs(y-ny)===1;if(x===nx||y===ny)return true;return camp(x,y)||camp(nx,ny);}
function enter(g,p,to){const target=g.grid[to],x=to%5,y=Math.floor(to/5);if(target?.color===p.color)return false;if(target&&camp(x,y))return false;if(g.hidden&&target&&!target.revealed)return false;if(g.hidden&&target?.type==='m'&&!['e','z'].includes(p.type))return false;if(g.hidden&&target?.type==='f'&&g.grid.some(q=>q?.color===target.color&&q.type==='m'))return false;return true;}
export function actions(g){
 const out=[],seen=new Set();function add(i,to){const a=action(idAt(g,i),idAt(g,to)),key=a.from+a.to;if(!seen.has(key)&&enter(g,g.grid[i],to)){seen.add(key);out.push(a);}}
 for(let i=0;i<60;i++){const p=g.grid[i];if(!p)continue;if(!p.revealed){out.push({kind:'flip',to:idAt(g,i)});continue;}if(p.color!==g.side||['f','m'].includes(p.type))continue;const x=i%5,y=Math.floor(i/5);if(!g.hidden&&headquarters(x,y))continue;
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if((dx||dy)&&inside(g,x+dx,y+dy)&&road(x,y,x+dx,y+dy))add(i,index(g,x+dx,y+dy));
  if(p.type==='e'){const queue=[[x,y]],visited=new Set([i]);for(let q=0;q<queue.length;q++){const [cx,cy]=queue[q];for(const [dx,dy] of directions){const nx=cx+dx,ny=cy+dy;if(!inside(g,nx,ny)||!railway(cx,cy,nx,ny))continue;const to=index(g,nx,ny);if(visited.has(to))continue;visited.add(to);add(i,to);if(!g.grid[to])queue.push([nx,ny]);}}}
  else for(const [dx,dy] of directions){let cx=x,cy=y;while(inside(g,cx+dx,cy+dy)&&railway(cx,cy,cx+dx,cy+dy)){cx+=dx;cy+=dy;const to=index(g,cx,cy);add(i,to);if(g.grid[to])break;}}
 }return out;
}
export function apply(g,a){
 if(a.kind==='flip'){const to=locate(g,a.to),p=g.grid[to];g.grid[to]={...p,revealed:true};let assigned=null;if(!g.assigned){assigned=p.color;g.assigned=true;}return {revealed:p,assigned};}
 const from=locate(g,a.from),to=locate(g,a.to),moving=g.grid[from],taken=g.grid[to];g.grid[from]=null;let attackerLost=false,defenderLost=false;
 if(!taken)g.grid[to]={...moving};else if(taken.type==='f'){defenderLost=true;g.grid[to]={...moving};g.forcedResult=victory(moving.color,'夺取军旗');}
 else if(moving.type==='z'||taken.type==='z'){attackerLost=defenderLost=true;g.grid[to]=null;}
 else if(taken.type==='m'){if(moving.type==='e'){defenderLost=true;g.grid[to]={...moving};}else attackerLost=true;}
 else if(ranks[moving.type]>ranks[taken.type]){defenderLost=true;g.grid[to]={...moving};}
 else if(ranks[moving.type]===ranks[taken.type]){attackerLost=defenderLost=true;g.grid[to]=null;}else attackerLost=true;
 if(!g.hidden){const dead=[];if(attackerLost&&moving.type==='k')dead.push(moving.color);if(defenderLost&&taken?.type==='k')dead.push(taken.color);if(dead.length)g.grid=g.grid.map(p=>p&&p.type==='f'&&dead.includes(p.color)?{...p,public:true}:p);}
 return {moving,taken:defenderLost?taken:null,attackerLost,defenderLost,clash:!!taken,hiddenDefender:taken&&!g.hidden&&!taken.public};
}
export function result(g){if(g.forcedResult)return g.forcedResult;if(g.phase!=='setup'&&!actions(g).length)return victory(other(g.side),'无子可动');return null;}
export const values={f:20000,k:1100,g:950,d:800,v:680,r:560,b:450,c:350,l:250,e:650,m:250,z:750};
