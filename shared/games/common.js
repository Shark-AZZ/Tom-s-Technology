export const other=side=>side==='w'?'b':'w';
export const clone=value=>JSON.parse(JSON.stringify(value));
export const cell=(x,y,height)=>String.fromCharCode(97+x)+(height-y);
export function coords(value,height){if(typeof value!=='string'||!/^([a-z])(\d{1,2})$/.test(value))return null;const x=value.charCodeAt(0)-97,y=height-Number(value.slice(1));return x>=0&&y>=0?[x,y]:null;}
export const inside=(g,x,y)=>x>=0&&y>=0&&x<g.width&&y<g.height;
export const index=(g,x,y)=>y*g.width+x;
export const at=(g,x,y)=>inside(g,x,y)?g.grid[index(g,x,y)]:null;
export const locate=(g,sq)=>{const xy=coords(sq,g.height);return xy&&inside(g,...xy)?index(g,...xy):-1;};
export const idAt=(g,i)=>cell(i%g.width,Math.floor(i/g.width),g.height);
export const effective=p=>p?.revealed===false&&p.cover?p.cover:p?.type;
export const directions=[[1,0],[-1,0],[0,1],[0,-1]];
export function action(from,to,extra={}){return {...(from?{from}:{}),to,...extra};}
export function sameAction(a,b){return a.from===b.from&&a.to===b.to&&(a.kind||'move')===(b.kind||'move')&&(a.promotion||'')===(b.promotion||'');}
export function piece(side,type,extra={}){const bytes=new Uint8Array(10);globalThis.crypto.getRandomValues(bytes);return {id:Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join(''),color:side,type,revealed:true,...extra};}
export function royal(g,side){return g.grid.findIndex(p=>p?.color===side&&p.type==='k');}
export function victory(winner,reason){return {winner,reason,text:(winner?(winner==='w'?'先手方':'后手方')+'获胜':'和棋')+' · '+reason};}
export function movePiece(g,a){const from=locate(g,a.from),to=locate(g,a.to),moving=g.grid[from],taken=g.grid[to];if(!moving)throw Error('没有可移动的棋子');g.grid[from]=null;g.grid[to]={...moving,revealed:true};return {moving,taken,from,to};}
