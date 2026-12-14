import test from 'node:test';import assert from 'node:assert/strict';
import {swapLocalSides,defaultLocalSides} from '../src/side-swap.js';import {swapPlayers} from '../server/swap.js';
import {createGame} from '../shared/games/index.js';

test('local exchange moves names and settings with participants without changing their default identity',()=>{
 const original={human:'w',reverse:false,names:{w:'小白',b:'小蓝'},configs:{w:{difficulty:'easy',apiKey:'first'},b:{difficulty:'maximum',apiKey:'second'}}};
 const saved=structuredClone(original),next=swapLocalSides(original);
 assert.equal(next.human,'b');assert.equal(next.reverse,true);assert.equal(next.configs.w,original.configs.b);assert.equal(next.configs.b,original.configs.w);assert.deepEqual(next.names,{w:'小蓝',b:'小白'});
 assert.deepEqual(swapLocalSides(next),original);assert.deepEqual(original,saved);
 assert.deepEqual(defaultLocalSides(next),original,'new game/mode/variant restores player first, with the same identities');
 const resumed=JSON.parse(JSON.stringify(next));assert.deepEqual(defaultLocalSides(resumed),original,'refresh keeps the active side mapping recoverable');
 resumed.names.b='新称呼';resumed.configs.w.difficulty='hard';const fresh=defaultLocalSides(resumed);assert.equal(fresh.names.w,'新称呼');assert.equal(fresh.configs.b.difficulty,'hard');
 const unnamed=swapLocalSides({...original,names:{w:null,b:'另一位'}});assert.deepEqual(unnamed.names,{w:'另一位',b:null});assert.deepEqual(defaultLocalSides(unnamed).names,{w:null,b:'另一位'});
});

test('every game and children variant restarts legally after exchanging seats, clearing clocks, quotas and PK',()=>{
 const variants=['chess','xiangqi','gomoku','army','jungle'].flatMap(kind=>[{kind,hidden:false},{kind,hidden:true},...(kind==='gomoku'?[]:[{kind,kids:true}])]);
 for(const options of variants){
  const g=createGame(options);if(g.phase==='setup'){g.confirmSetup('w');g.confirmSetup('b');}g.move(g.moves({verbose:true})[0]);
  const room={chess:g,players:[{name:'甲',color:'w',ready:true},{name:'乙',color:'b',ready:true}],createdAt:100,started:true,result:{winner:'w'},clock:{turnMs:1234},hints:{w:{limit:3}},pkReveal:true,pending:{kind:'swap'}};
  assert.equal(swapPlayers(room,100),true);assert.equal(room.chess.history().length,0);assert.equal(room.createdAt,101);assert.equal(room.chess.kind,options.kind);assert.equal(!!room.chess.kids,!!options.kids);assert.equal(room.result,null);assert.equal(room.clock,null);assert.equal(room.hints,null);assert.equal(room.pkReveal,false);assert.equal(room.pending,null);assert.equal(room.players[0].name,'甲');assert.equal(room.players[0].color,'b');assert.equal(room.chess.turn(),'w');
  if(g.phase==='setup'){g.confirmSetup('w');g.confirmSetup('b');}assert.ok(g.moves({verbose:true}).length);
 }
});

test('swapping or resetting a won army game clears terminal markers and keeps enemy ranks hidden',()=>{
 for(const options of [{kind:'army'},{kind:'army',hidden:true},{kind:'army',kids:true}]){
  const g=createGame(options);if(g.phase==='setup'){g.confirmSetup('w');g.confirmSetup('b');}
  g.forcedResult={winner:'w',reason:'夺取军旗'};assert.ok(g.outcome());
  const room={chess:g,players:[{color:'w'},{color:'b'}],createdAt:1};
  swapPlayers(room);
  assert.equal(g.forcedResult,undefined);assert.equal(g.outcome(),null);
  if(g.phase==='setup'){g.confirmSetup('w');g.confirmSetup('b');}
  assert.equal(g.outcome(),null);
  for(const viewer of ['w','b']){
   const v=g.view(viewer);
   assert.ok(v.grid.some(p=>p?.type==='?'));
   if(!g.hidden)assert.ok(v.grid.filter(p=>p?.color!==viewer).every(p=>!p||p.type==='?'));
  }
 }
});
