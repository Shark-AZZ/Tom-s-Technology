import test from 'node:test';import assert from 'node:assert/strict';
import {Chess} from 'chess.js';import {createGame} from '../shared/games/index.js';
import {locate} from '../shared/games/common.js';import {setFormation} from '../shared/games/army.js';
import {createOnlineState,projectMove,projectRequest,projectResponse,projectReady,projectResign} from '../src/online-state.js';
import {prepareFormation,projectSetup,projectQuota} from '../src/online-actions.js';
import {afterPaint} from '../src/after-paint.js';

test('network delivery still runs when background frames are suspended and is never sent twice',()=>{
 const frames=[],timers=[];let sends=0;afterPaint(()=>sends++,{frame:fn=>frames.push(fn),setTimer:fn=>(timers.push(fn),1),clearTimer:()=>{}});
 assert.equal(sends,0);timers[0]();assert.equal(sends,1);frames.shift()();frames.shift()();assert.equal(sends,1);
});

function fixture(kind='chess',hidden=false,kids=false){const g=createGame({kind,hidden,kids});const view=g.view('w');return {g,state:{code:'1234',createdAt:100,serverNow:1000,revision:1,_receivedAt:1000,fen:kind==='chess'&&!hidden?g.fen():'position-token',gameOptions:{kind,hidden,kids},view,views:g.outcome?[view]:null,history:[],turn:'w',players:[{color:'w',name:'我',ready:true,online:true},{color:'b',name:'对方',ready:true,online:true}],started:true,result:null,pending:null,assist:true,messages:[],hints:{w:{limit:null,used:0,request:null},b:{limit:null,used:0,request:null}},clock:{turnMs:200,moveTimes:[],totals:{w:0,b:0},runningSince:1000}}};}
test('each game renders a move before acknowledgement, including cached custom-board views, without changing authority',()=>{
 for(const kind of ['chess','xiangqi','gomoku','jungle']){
  const {g,state}=fixture(kind),a=g.moves({verbose:true})[0],ledger=createOnlineState({now:()=>1000});ledger.receive(state);
  const saved=JSON.stringify(ledger.confirmed);ledger.begin('move',s=>s.history.length? s:projectMove(s,a,'w',1100));
  const v=ledger.value;assert.equal(v.history.length,1);assert.equal(v.turn,'b');assert.equal(v.clock.moveTimes[0],300);assert.equal(v.clock.turnMs,0);assert.equal(JSON.stringify(ledger.confirmed),saved);
  if(v.views)assert.deepEqual(v.views[1].grid,v.view.grid);
  ledger.receive({...state,revision:2,players:state.players.map(p=>({...p,name:'更新姓名'}))});assert.equal(ledger.value.history.length,1,'unrelated packets cannot restore the old board');
  ledger.finish('move');assert.equal(ledger.value.history.length,0,'a rejected move restores the authoritative board');
 }
});
test('immediate international chess implements castling, en passant and chosen underpromotion',()=>{
 for(const [fen,a,check] of [
  ['r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1',{from:'e1',to:'g1'},v=>{assert.equal(v.grid[locate(v,'f1')].type,'r');assert.equal(v.grid[locate(v,'h1')],null);}],
  ['4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2',{from:'e5',to:'d6'},v=>assert.equal(v.grid[locate(v,'d5')],null)],
  ['7k/P7/8/8/8/8/8/7K w - - 0 1',{from:'a7',to:'a8',promotion:'n'},v=>assert.equal(v.grid[locate(v,'a8')].type,'n')]
 ]){const {state}=fixture(),c=new Chess(fen);state.fen=fen;state.view.grid=c.board().flat();check(projectMove(state,a,'w',1100).view);}
});
test('flips never invent hidden identities, and rollback preserves their hidden status',()=>{
 const {state}=fixture('xiangqi',true,true),a={kind:'flip',to:'a8'},next=projectMove(state,a,'w');
 assert.equal(next.view.grid[locate(next.view,'a8')].type,'?');assert.equal(next.view.grid[locate(next.view,'a8')].pending,true);
 assert.equal(state.view.grid[locate(state.view,'a8')].pending,undefined);
});
test('independent pending actions survive other acknowledgements; compact history is retained and stale packets ignored',()=>{
 const {state}=fixture('jungle'),ledger=createOnlineState({now:()=>1100});ledger.receive(state);
 ledger.begin('rename',s=>({...s,players:s.players.map(p=>p.color==='w'?{...p,name:'新名称'}:p)}));
 ledger.begin('ready',s=>projectReady({...s,players:s.players.map(p=>({...p,ready:false}))},'w'));
 ledger.finish('rename',{...state,revision:2,players:state.players.map(p=>p.color==='w'?{...p,name:'新名称'}:p),views:null});
 assert.equal(ledger.value.players[0].ready,true);assert.equal(ledger.value.players[0].name,'新名称');assert.equal(ledger.value.views.length,1);
 assert.equal(ledger.receive({...state,revision:1}),false);
 ledger.receive({...state,createdAt:200,revision:1,views:[state.view]});assert.equal(ledger.receive({...state,createdAt:100,revision:99}),false);
});
test('requests and their accept/reject/cancel outcomes are visible without a server round trip, and never apply twice',()=>{
 const {state}=fixture(),q={id:'a'.repeat(24),kind:'assist',from:'b'},pending=projectRequest(state,q,1100);
 assert.equal(pending.pending.id,q.id);assert.equal(pending.clock.runningSince,null);assert.equal(state.pending,null);
 const accepted=projectResponse(pending,q,true,'w',1200);assert.equal(accepted.assist,false);assert.equal(accepted.pending,null);assert.equal(accepted.clock.runningSince,1200);
 assert.equal(projectResponse(accepted,q,true,'w',1300),accepted);
 const rejected=projectResponse(pending,q,false,'w',1200);assert.equal(rejected.assist,true);assert.equal(rejected.pending,null);
 const resigned=projectResign(state,'w',1100);assert.equal(resigned.result.actor,'w');assert.equal(resigned.result.winner,'b');assert.equal(resigned.clock.runningSince,null);
});
test('hint quota and army formation update locally while rejecting forged inventories',()=>{
 const {state}=fixture('army'),input={formation:prepareFormation(state,'w')},next=projectSetup(state,'w',input);
 assert.deepEqual(next.view.grid.filter(p=>p?.color==='b'),state.view.grid.filter(p=>p?.color==='b'));
 const server=createGame({kind:'army'});setFormation(server,'w',input.formation);
 assert.deepEqual(server.grid.filter(p=>p?.color==='w').map(p=>p.type),next.view.grid.filter(p=>p?.color==='w').map(p=>p.type));
 const before=server.fen();assert.throws(()=>setFormation(server,'w',input.formation.map(p=>({...p,type:'k'}))));assert.equal(server.fen(),before);
 const asked=projectQuota(state,'hint-request','w',{id:'request'});assert.equal(asked.hints.w.request.id,'request');assert.equal(state.hints.w.request,null);
 const granted=projectQuota(asked,'hint-grant','b',{target:'w',count:5});assert.equal(granted.hints.w.limit,5);assert.equal(granted.hints.w.request,null);
});
