import {concessionResult} from '../server/result.js';
import {Chess} from 'chess.js';
import {undoCount} from '../server/game.js';
export function previewAction(state,color,event,payload) {
 const next=JSON.parse(JSON.stringify(state));const me=next.players.find(p=>p.color===color);
 if(event==='ready'){me.ready=!!payload.ready;me.help=payload.help!==false;}
 if(event==='request'){const count=payload==='undo'?undoCount(new ChessFromHistory(next.history),color):0;if(payload==='undo'&&!count)throw Error('你还没有可以撤回的落子');next.pending={id:'local-preview',kind:payload,from:color,count};}
 if(event==='cancelRequest')next.pending=null;
 if(event==='respond'){
  const q=next.pending;if(!q||q.from===color)return next;
  if(payload.accept&&q.kind==='assist'){next.assist=false;next.players.forEach(p=>p.help=false);}
  if(payload.accept&&q.kind==='draw')next.result={text:'和棋 · 双方同意',winner:null};
  if(payload.accept&&q.kind==='undo'){
   const c=new ChessFromHistory(next.history);for(let i=0;i<q.count;i++)c.undo();next.history=c.history({verbose:true});next.fen=c.fen();next.turn=c.turn();next.check=c.isCheck();
   if(next.clock){next.clock.moveTimes=next.clock.moveTimes.slice(0,next.history.length);next.clock.totals={w:0,b:0};next.history.forEach((m,i)=>next.clock.totals[m.color]+=next.clock.moveTimes[i]||0);next.clock.turnMs=0;}
  }next.pending=null;
 }
 if(event==='resign')next.result=concessionResult(color);
 if(event==='claim'){if(!next.claimable||next.turn!==color)throw Error('当前不满足规则申和条件');next.result={text:'和棋 · 规则申和',winner:null};}
 if(event==='rematch')me.rematch=true;
 if(next.clock)next.clock.runningSince=null;
 return next;
}
function ChessFromHistory(history){const c=new Chess();for(const m of history)c.move({from:m.from,to:m.to,promotion:m.promotion});return c;}
