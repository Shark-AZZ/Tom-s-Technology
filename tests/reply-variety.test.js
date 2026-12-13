import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../shared/games/index.js';
import {searchPosition} from '../shared/games/search.js';
import {rememberReply,replyPosition} from '../shared/games/reply-choice.js';

function position(moves){
 const g=createGame({kind:'gomoku'});
 for(const to of moves)g.move({kind:'place',to});
 return g;
}
test('human tiers rotate viable replies after a rematch even with the same random seed',()=>{
 for(const level of ['easy','normal','hard']){
  let memory={};const used=new Set();
  for(let i=0;i<4;i++){
   const game=position(['h8','i8','g9','f10','k7']);
   const key=replyPosition(game.view(game.turn()),level);
   const {move}=searchPosition(game,level,{depth:2,budget:600,rng:()=>0,adaptive:{strength:.55,recent:memory[key]}});
   memory=rememberReply(memory,key,move);used.add(move.to);
  }
  assert.ok(used.size>=3,level+' used '+[...used]);
 }
});
test('a repeated forced block takes precedence over recent replies',()=>{
 const g=position(['a8','h7','c8','k5','d8','l4','e8']);
 for(const level of ['easy','normal','hard']){
  const r=searchPosition(g,level,{rng:()=>.99,adaptive:{strength:.55,recent:['b8']}});
  assert.equal(r.move.to,'b8');
 }
});

test('AI battle levels stay independent of the human profile and hints have no sampling profile',async()=>{
 const {opponentProfile}=await import('../shared/games/adaptive.js');
 const human={profile:level=>({level,strength:.3})};
 const tiers=['easy','normal','hard'];
 assert.deepEqual(tiers.map(level=>opponentProfile('battle',level,human).strength),[.12,.45,.8]);
 for(const level of tiers)assert.equal(opponentProfile('ai',level,human).strength,.3);
 for(const mode of ['battle','ai','practice','duel','online'])assert.equal(opponentProfile(mode,'maximum',human),undefined);
});
test('dark gomoku blocks a visible four at all four tiers irrespective of reply history',async()=>{
 const {analyzeGame}=await import('../shared/games/search.js');
 const {piece,locate}=await import('../shared/games/common.js');
 const g=createGame({kind:'gomoku',hidden:true});
 for(const to of ['a8','c8','d8','e8'])g.grid[locate(g,to)]=piece('b','s');
 g.grid[locate(g,'f6')]=piece('b','s',{revealed:false});
 const view=g.view('w');assert.equal(view.grid[locate(g,'f6')],null);
 for(const level of ['easy','normal','hard','maximum']){
  const result=await analyzeGame(view,level,{budget:80,adaptive:{strength:.55,recent:['b8']}});
  assert.equal(result.move.to,'b8');assert.equal(result.uncertain,true);
 }
});
test('standard chess varies close engine replies at each human tier and preserves forced mate',async()=>{
 const {builtinCandidate}=await import('../server/ai-profiles.js');
 const rows=[{uci:'e2e4',cp:20},{uci:'d2d4',cp:18},{uci:'g1f3',cp:16},{uci:'f2f3',cp:-250}];
 for(const level of ['easy','normal','hard']){
  const recent=[];
  for(let i=0;i<3;i++)recent.push(builtinCandidate({best:'e2e4',rows},level,{adaptive:{strength:.45,recent},rng:()=>0}));
  assert.equal(new Set(recent).size,3,level);
  assert.equal(builtinCandidate({best:'a7a8q',rows:[{uci:'a7a8q',mate:1},...rows]},level,{adaptive:{strength:.45,recent:['a7a8q']}}),'a7a8q');
 }
});
