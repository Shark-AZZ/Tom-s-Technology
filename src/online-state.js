import {preparedMove} from './prepared-move.js';
import {Chess} from 'chess.js';
import {createGame} from '../shared/games/index.js';
import {locate,other} from '../shared/games/common.js';
import {pieceName} from '../shared/games/catalog.js';
import {concessionResult} from '../server/result.js';
import {swapHintSides} from '../server/hints.js';

// The authoritative state is never edited by a local action. Outstanding local
// operations are reapplied over incoming snapshots until their acknowledgements.
export function createOnlineState({now=Date.now}={}){
 let base=null,cached=null,dirty=true;const operations=new Map();
 function receive(next){
  if(!next)return false;
  const identity=base?.code===next.code&&(!base.roomId||!next.roomId||base.roomId===next.roomId);
  if(identity&&base.createdAt===next.createdAt&&next.revision>0&&base.revision===next.revision)return false;
  if(identity&&((next.createdAt||0)<(base.createdAt||0)||(next.createdAt===base.createdAt&&(next.revision||0)<(base.revision||0))))return false;
  const same=identity&&base.createdAt===next.createdAt;
  const views=next.views|| (same&&base.views?base.views.slice(0,next.history.length+1):null);
  if(views&&next.view)views[next.history.length]=next.view;
  base={...next,views,_receivedAt:now()};dirty=true;return true;
 }
 return {get confirmed(){return base;},get pending(){return operations.size>0;},get value(){if(dirty){cached=base;for(const project of operations.values())if(cached)cached=project(cached);dirty=false;}return cached;},receive,
  begin(id,project){operations.set(id,project);dirty=true;},patch(update){if(base){base=update(base);dirty=true;}},finish(id,next){if(next)receive(next);operations.delete(id);dirty=true;},reset(next=null){operations.clear();base=null;cached=null;dirty=true;if(next)receive(next);}};
}
function clockAt(s,at){const c=structuredClone(s.clock||{moveTimes:[],turnMs:0,totals:{w:0,b:0}});if(c.runningSince!=null){const dt=Math.max(0,at-(s._receivedAt??at));c.turnMs+=dt;if(c.totals&&c.activeColor)c.totals[c.activeColor]+=dt;}c.runningSince=null;return c;}
const serverAt=(s,at)=>(s.serverNow??at)+Math.max(0,at-(s._receivedAt??at));
function updated(s,patch,at){return {...s,...patch,serverNow:serverAt(s,at),_receivedAt:at};}
function withView(s,view,patch,at){const history=view.history||s.history,views=s.views?s.views.slice(0,history.length+1):null;if(views)views[history.length]=view;return updated(s,{...patch,view,history,views},at);}
export function projectMove(s,action,color,at=Date.now()){
 let v=structuredClone(s.view);const h=s.history,clock=clockAt(s,at),prepared=preparedMove(s,action,color);let entry,result=null;
 if(prepared){v=prepared.view;entry=v.history.at(-1);result=prepared.result;}else if(v.kind==='go'){
  const game=createGame({kind:'go'});Object.assign(game,{grid:v.grid,go:v.go,side:color,log:[],phase:'play'});const meta=game.engine.apply(game,action);v.grid=game.grid;v.go=game.go;result=game.engine.result(game);entry={...action,color,piece:meta.moving?.type,captured:meta.taken?.type,san:action.kind==='pass'?'停一手':'落子（'+action.to+'）'};
 }else if(v.kind==='chess'&&!v.hidden){
  const c=new Chess(s.fen),m=c.move(action);entry={...m};v.grid=c.board().flat().map(p=>p?{color:p.color,type:p.type,revealed:true}:null);v.check=c.isCheck();
  if(c.isCheckmate())result={winner:color,reason:'将死'};else if(c.isStalemate()||c.isInsufficientMaterial())result={winner:null,reason:c.isStalemate()?'逼和':'子力不足'};
 }else{
  v.check=false;
  const from=locate(v,action.from),to=locate(v,action.to),p=v.grid[from],target=v.grid[to];let captured=target?.type,clash=false;
  if(action.kind==='flip'){if(v.grid[to])v.grid[to]={...v.grid[to],pending:true};}
  else if(action.kind==='place')v.grid[to]={color,type:'s',revealed:true};
  else if(p?.type!=='?'&&target?.type!=='?'){
   const game=createGame(s.gameOptions);Object.assign(game,{grid:v.grid,side:color,log:[],phase:'play',assigned:v.assigned});
   const meta=game.engine.apply(game,action);v.grid=game.grid;game.side=other(color);v.check=!!game.engine.checked?.(game);captured=meta.taken?.type;clash=!!meta.clash;result=game.forcedResult||null;
  }else{v.grid[from]=null;v.grid[to]={...p,pending:true};}
  const name=action.kind==='flip'?'翻开棋子':action.kind==='place'?'落子':pieceName(v.kind,p?.type,color);
  entry={...action,color,piece:p?.type,captured:captured==='?'?undefined:captured,clash,san:name+'（'+(action.from?action.from+' → ':'')+action.to+'）'};
 }
 if(!prepared)v.side=other(color);v.history=[...h,entry];clock.moveTimes=[...(clock.moveTimes||[]),clock.turnMs];clock.turnMs=0;clock.activeColor=v.side;clock.runningSince=result?null:at;
 const assigned=prepared?.played.assigned&&prepared.played.assigned!==color;
 return withView(s,v,{turn:v.side,check:!!v.check,result,endedAt:result?serverAt(s,at):null,legal:[],clock,pending:null,...(prepared?{prepared:{epoch:s.createdAt,position:prepared.position},_selfColor:prepared.viewer,...(assigned?{players:s.players.map(p=>({...p,color:other(p.color)})),hints:swapHintSides(s.hints)}:{})}:{})},at);
}
export function projectRequest(s,q,at=Date.now()){return updated(s,{pending:q,clock:clockAt(s,at)},at);}
export function projectReady(s,color,at=Date.now()){
 if(s.players.find(p=>p.color===color)?.ready)return s;
 const players=s.players.map(p=>p.color===color?{...p,ready:true}:p),needsCache='prepared' in s&&(s.gameOptions?.hidden||s.gameOptions?.kind==='army');return updated(s,{players,started:players.length===2&&players.every(p=>p.ready&&p.online)&&(!needsCache||!!s.prepared)},at);
}
export function projectResponse(s,q,accept,color,at=Date.now()){
 if(s.pending?.id!==q.id)return s;
 const clock=clockAt(s,at);clock.runningSince=s.started&&!s.result?at:null;
 let next=updated(s,{pending:null,clock},at);
 if(!accept)return next;
 if(q.kind==='assist')return {...next,assist:false};
 if(q.kind==='pk')return {...next,pkReveal:!!q.enabled};
 if(q.kind==='draw')return {...next,result:{winner:null,text:'和棋 · 双方同意'},endedAt:next.serverNow,clock:clockAt(s,at)};
 if(q.kind==='undo'){
  const ply=Math.max(0,s.history.length-q.count),view=s.views?.[ply],kept=s.history.slice(0,ply),moveTimes=(s.clock?.moveTimes||[]).slice(0,ply),totals={w:0,b:0};
  for(let i=0;i<kept.length;i++)totals[kept[i].color]+=moveTimes[i]||0;
  const swapped=s.history.slice(ply).filter(m=>m.assigned&&m.assigned!==m.previousSide).length%2===1;
  const seats=swapped?{players:s.players.map(p=>({...p,color:other(p.color)})),_selfColor:other(s._selfColor||s.selfColor||color),hints:swapHintSides(s.hints)}:{};
  const rewind=side=>({...clockAt(s,at),moveTimes,totals,activeColor:side,turnMs:0,runningSince:s.started?at:null});
  if(view)return withView(next,structuredClone(view),{...seats,turn:view.side,check:!!view.check,result:null,endedAt:null,legal:[],clock:rewind(view.side)},at);
  if(s.gameOptions?.kind!=='chess'||s.gameOptions.hidden||s.gameOptions.kids)return {...next,_onlineStatus:'已同意对方悔棋，正在恢复棋局'};
  const c=new Chess();for(const m of s.history.slice(0,ply))c.move(m);
  const v={...s.view,grid:c.board().flat().map(p=>p?{color:p.color,type:p.type,revealed:true}:null),side:c.turn(),history:s.history.slice(0,ply),check:c.isCheck()};
  return withView(next,v,{turn:v.side,check:v.check,result:null,endedAt:null,legal:[],clock:rewind(v.side)},at);
 }
 // Hidden layouts and color exchanges must be supplied by the server. Closing
 // the request and displaying the accepted status is immediate; no ranks leak.
 return {...next,_awaitingReset:true,_onlineStatus:q.kind==='restart'?'已同意重来一局，正在开始新局':q.kind==='swap'?'已同意换边，正在开始新局':'已同意更换棋种，正在开始新局'};
}
export function projectResign(s,color,at=Date.now()){return updated(s,{result:concessionResult(color),pending:null,endedAt:serverAt(s,at),clock:clockAt(s,at)},at);}
