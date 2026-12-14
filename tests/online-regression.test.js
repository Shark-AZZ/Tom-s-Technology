import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../shared/games/index.js';
import {createOnlineState,projectMove,projectResign,projectResponse} from '../src/online-state.js';
import {preparedPosition} from '../server/prepared-position.js';
import {other} from '../shared/games/common.js';

function snapshot(g,viewer='w'){
 const view=g.view(viewer);return {code:'2468',createdAt:100,serverNow:1000,_receivedAt:5000,gameOptions:{kind:g.kind,hidden:g.hidden,kids:g.kids},fen:g.fen(),view,views:g.outcome?Array.from({length:g.history().length+1},(_,ply)=>g.view(viewer,ply)):null,history:view.history,turn:g.turn(),selfColor:viewer,players:[{color:'w',name:'A'},{color:'b',name:'B'}],started:true,result:null,pending:null,clock:{turnMs:200,moveTimes:[],totals:{w:0,b:0},activeColor:g.turn(),runningSince:1000}};
}
test('optimistic finishing moves and resignation use the current server-relative end time',()=>{
 const g=createGame();for(const m of ['f3','e5','g4'])g.move(m);const s=snapshot(g);
 assert.equal(projectMove(s,{from:'d8',to:'h4'},'b',5300).endedAt,1300);
 assert.equal(projectResign(s,'b',5300).endedAt,1300);
});
test('rooms sharing digits and a timestamp cannot reuse another room’s cached review frames',()=>{
 const g=createGame({kind:'jungle'}),first={...snapshot(g),roomId:'first'},ledger=createOnlineState();ledger.receive(first);ledger.receive({...first,roomId:'second',views:null,view:{...first.view,history:[]}});assert.equal(ledger.value.roomId,'second');assert.equal(ledger.value.views,null);
});
test('undo immediately restores the active color and recalculates completed move times',()=>{
 const g=createGame();for(const m of ['e4','e5','Nf3'])g.move(m);const s=snapshot(g),q={id:'undo',kind:'undo',count:1,from:'w'};s.pending=q;s.clock={...s.clock,moveTimes:[500,800,900],totals:{w:1400,b:800},runningSince:null};
 const result=projectResponse(s,q,true,'b',5300);assert.equal(result.turn,'w');assert.equal(result.clock.activeColor,'w');assert.deepEqual(result.clock.totals,{w:500,b:800});assert.deepEqual(result.clock.moveTimes,[500,800]);assert.equal(result.clock.turnMs,0);
});
test('undoing a first flip restores player colors and the viewer before the server response',()=>{
 const g=createGame({kind:'army',hidden:true}),before=g.view('w'),first=g.moves({verbose:true}).find(m=>g.grid.find((p,i)=>String.fromCharCode(97+i%g.width)+(g.height-Math.floor(i/g.width))===m.to)?.color==='b');g.move(first);
 const s=snapshot(g,'b');s.players=[{color:'b',name:'A'},{color:'w',name:'B'}];s.views=[before,s.view];s.prepared=preparedPosition({chess:g,createdAt:s.createdAt,started:true},{cacheHidden:true});const q={id:'flip-back',kind:'undo',count:1,from:'b'};s.pending=q;
 const next=projectResponse(s,q,true,'w',5300);assert.equal(next.players.find(p=>p.name==='A').color,'w');assert.equal(next._selfColor,'w');assert.equal(next.view.assigned,false);assert.equal(next.view.grid.filter(p=>p&&p.type!=='?').length,0);
});
