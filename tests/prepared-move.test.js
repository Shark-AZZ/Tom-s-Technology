import test from 'node:test';import assert from 'node:assert/strict';
import {createGame} from '../shared/games/index.js';import {preparedPosition} from '../server/prepared-position.js';
import {projectMove,projectReady,createOnlineState} from '../src/online-state.js';import {locate} from '../shared/games/common.js';
const variants=['chess','xiangqi','gomoku','army','jungle'].flatMap(kind=>[{kind,hidden:true},...(kind==='gomoku'?[]:[{kind,kids:true}])]);variants.push({kind:'army',hidden:false});
function fixture(options){const g=createGame(options);if(g.phase==='setup'){g.confirmSetup('w');g.confirmSetup('b');}return {g,room:{chess:g,createdAt:101,started:true},member:{cacheHidden:true}};}
function snapshot(g,room,member,viewer=g.turn()) {return {code:'1234',createdAt:room.createdAt,revision:g.history().length+1,gameOptions:{kind:g.kind,hidden:g.hidden,...(g.kids?{kids:true}:{})},prepared:preparedPosition(room,member),view:g.view(viewer),history:g.view(viewer).history,turn:g.turn(),fen:'public-position-'+g.history().length,clock:{turnMs:120,moveTimes:[],runningSince:null},players:[],result:null};}

test('prepared layout is sent only after both ready and only to clients opting into hidden caching',()=>{
 for(const options of variants){const {g,room,member}=fixture(options);assert.ok(preparedPosition(room,member));assert.equal(preparedPosition({...room,started:false},member),null);assert.equal(preparedPosition(room,{cacheHidden:false}),null);assert.ok(preparedPosition(room,member).position.grid.filter(Boolean).every(p=>!p.id));}
 assert.equal(preparedPosition({chess:createGame(),started:true,createdAt:1},{cacheHidden:true}),null);
});

test('all cached hidden games reveal or move immediately before server delivery with the same result as authoritative play',()=>{
 for(const options of variants){const {g,room,member}=fixture(options);for(let ply=0;ply<6&&!g.outcome();ply++){
  const side=g.turn(),s=snapshot(g,room,member,side),action=g.moves({verbose:true}).find(a=>a.kind==='flip')||g.moves({verbose:true})[0],before=JSON.stringify(s);
  const preview=projectMove(s,action,side,500);assert.equal(JSON.stringify(s),before,'cached source must remain immutable');
  const played=g.move(action),viewer=played.assigned&&played.assigned!==side?(side==='w'?'b':'w'):side;
  assert.deepEqual(preview.view.grid,g.view(viewer).grid,JSON.stringify(options));assert.equal(preview.turn,g.turn());assert.ok(preview.view.grid.every(p=>!p?.pending));
  if(action.kind==='flip')assert.notEqual(preview.view.grid[locate(g,action.to)].type,'?');
 }
 }
});

test('stale or missing cache never guesses identities, and rejecting a projected flip restores the covered board',()=>{
 const {g,room,member}=fixture({kind:'xiangqi',kids:true}),s=snapshot(g,room,member),a=g.moves({verbose:true})[0];
 const stale=projectMove({...s,prepared:{...s.prepared,epoch:100}},a,g.turn());assert.equal(stale.view.grid[locate(g,a.to)].type,'?');
 const ledger=createOnlineState();ledger.receive(s);ledger.begin('flip',state=>projectMove(state,a,'w'));assert.notEqual(ledger.value.view.grid[locate(g,a.to)].type,'?');ledger.finish('flip');assert.equal(ledger.value.view.grid[locate(g,a.to)].type,'?');
 const changed={...s,createdAt:102,prepared:null,revision:1};ledger.receive(changed);assert.equal(ledger.value.prepared,null);
});

test('ready acknowledgement waits for the prepared board once, while later uploads do not gate other actions',()=>{
 const {g,room,member}=fixture({kind:'army',hidden:true}),state=snapshot(g,room,member);state.started=false;state.prepared=null;state.players=[{color:'w',ready:false,online:true},{color:'b',ready:true,online:true}];
 const ready=projectReady(state,'w');assert.ok(ready.players.every(p=>p.ready));assert.equal(ready.started,false);
 assert.equal(projectReady({...state,prepared:preparedPosition(room,member)},'w').started,true);
});
