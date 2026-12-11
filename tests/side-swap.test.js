import test from 'node:test';import assert from 'node:assert/strict';
import {swapLocalSides} from '../src/side-swap.js';import {swapPlayers} from '../server/swap.js';
import {createGame} from '../shared/games/index.js';

test('local side exchange preserves each participants name and AI settings, and a second exchange restores them',()=>{
 const values=new Map([['night-name-w','小白'],['night-name-b','小蓝']]),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const original={human:'w',reverse:false,configs:{w:{difficulty:'easy',apiKey:'first'},b:{difficulty:'maximum',apiKey:'second'}}};
 const next=swapLocalSides(original,storage);assert.equal(next.human,'b');assert.equal(next.reverse,true);assert.equal(next.configs.w,original.configs.b);assert.equal(next.configs.b,original.configs.w);assert.equal(values.get('night-name-b'),'小白');assert.equal(values.get('night-name-w'),'小蓝');
 assert.deepEqual(swapLocalSides(next,storage),original);assert.equal(values.get('night-name-w'),'小白');assert.equal(values.get('night-name-b'),'小蓝');
 values.delete('night-name-b');swapLocalSides(original,storage);assert.equal(values.has('night-name-w'),false);assert.equal(values.get('night-name-b'),'小白');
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
