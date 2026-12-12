import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../shared/games/index.js';
import {analyzeGame,belief} from '../shared/games/search.js';
import {builtinProfileFor} from '../server/ai-profiles.js';
import {sameAction} from '../shared/games/common.js';
test('adaptive tiers and maximum use legal actions across all custom boards, hidden variants and children variants',async()=>{
 for(const kind of ['chess','xiangqi','gomoku','army','jungle'])for(const variant of [{hidden:false},{hidden:true},...(kind==='gomoku'?[]:[{kids:true}])]){
  if(kind==='chess'&&!variant.hidden&&!variant.kids)continue;
  const g=createGame({kind,...variant});if(g.phase==='setup'){g.confirmSetup('w');g.confirmSetup('b');}const before=g.fen(),view=g.view('w');
  for(const level of ['easy','normal','hard','maximum']){
   const analysis=await analyzeGame(view,level,{budget:15,depth:1,adaptive:level==='maximum'?undefined:{strength:.25,userSkill:.25,level}});
   assert.ok(g.moves({verbose:true}).some(m=>sameAction(m,analysis.move)),kind+'/'+JSON.stringify(variant)+'/'+level);
   assert.equal(g.fen(),before);
  }
 }
});
test('standard chess adapts all three human tiers but maximum is unaffected by the player estimate',()=>{
 for(const level of ['easy','normal','hard'])assert.ok(builtinProfileFor(level,{strength:.9}).depth>builtinProfileFor(level,{strength:0}).depth,level);
 assert.deepEqual(builtinProfileFor('maximum',{strength:0}),builtinProfileFor('maximum',{strength:1}));
});
