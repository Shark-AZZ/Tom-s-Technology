import {Chess} from 'chess.js';
import {piece,index,effective,locate,other,movePiece,victory} from './common.js';
import {freshShuffle} from './random.js';
export function setup(g,{used}={}){const chess=new Chess();g.grid=chess.board().flatMap(row=>row.map(p=>p?piece(p.color,p.type):null));for(const side of ['w','b']){const spots=g.grid.flatMap((p,i)=>p?.color===side&&p.type!=='k'?[i]:[]),bag=freshShuffle(spots.map(i=>g.grid[i]),{used,key:items=>'covered-chess:'+side+':'+items.map(p=>p.type).join('')});spots.forEach((i,j)=>g.grid[i]={...bag[j],cover:g.grid[i].type,revealed:false});}g.ep='-';}
export function effectiveFen(g){const rows=[];for(let y=0;y<8;y++){let row='',empty=0;for(let x=0;x<8;x++){const p=g.grid[index(g,x,y)];if(!p)empty++;else{if(empty){row+=empty;empty=0;}const type=effective(p);row+=p.color==='w'?type.toUpperCase():type;}}if(empty)row+=empty;rows.push(row);}return rows.join('/')+' '+g.side+' - '+(g.ep||'-')+' '+(g.quiet||0)+' '+(Math.floor(g.log.length/2)+1);}
// A revealed pawn may legally start on its own home rank in this custom mode.
// chess.js normally rejects such a FEN before it can generate its forward move.
const position=g=>new Chess(effectiveFen(g),{skipValidation:true});
const promotionRank=(p,to)=>Math.floor(to/8)===(p.color==='w'?0:7);
const promotions=['q','r','b','n'];
export function checked(g){return position(g).isCheck();}
export function actions(g){
 const moves=[],seen=new Set();
 for(const m of position(g).moves({verbose:true})){
  const moving=g.grid[locate(g,m.from)],to=locate(g,m.to),promotes=moving.type==='p'&&promotionRank(moving,to);
  for(const promotion of promotes?promotions:[null]){
   const key=m.from+m.to+(promotion||'');if(seen.has(key))continue;seen.add(key);
   moves.push({from:m.from,to:m.to,...(promotion?{promotion}:{}),flags:promotion?m.flags.replace('p','')+'p':m.flags.replace('p','')});
  }
 }
 return moves;
}
export function apply(g,a){
 const chess=position(g),from=locate(g,a.from),to=locate(g,a.to),moving=g.grid[from];
 // A pawn cover can request a temporary promotion in chess.js even when the
 // revealed piece is not a pawn. Only the real identity is committed below.
 const template=chess.moves({verbose:true}).find(m=>m.from===a.from&&m.to===a.to&&(!m.promotion||m.promotion===(a.promotion||'q')));
 const m=chess.move({from:a.from,to:a.to,...(template?.promotion?{promotion:template.promotion}:{})});
 let taken=g.grid[to];if(m.flags.includes('e')){const captured=to+(moving.color==='w'?8:-8);taken=g.grid[captured];g.grid[captured]=null;}
 g.grid[from]=null;const promotes=moving.type==='p'&&promotionRank(moving,to),type=promotes?(a.promotion||'q'):moving.type;
 g.grid[to]={...moving,type,revealed:true};
 g.ep=moving.type==='p'&&m.piece==='p'&&m.flags.includes('b')?String.fromCharCode(97+to%8)+(moving.color==='w'?'3':'6'):'-';
 return {moving,taken,promotion:promotes?type:null};
}
export function result(g){const c=position(g);if(c.isCheckmate())return victory(other(g.side),'将死');if(c.isStalemate())return victory(null,'无子可动');if(!g.grid.some(p=>p&&!p.revealed)&&c.isInsufficientMaterial())return victory(null,'子力不足');if(g.quiet>=150)return victory(null,'七十五回合规则');return null;}
export const values={k:30000,q:900,r:500,b:330,n:320,p:100};
