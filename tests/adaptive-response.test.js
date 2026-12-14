import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../shared/games/index.js';
import {locate,piece} from '../shared/games/common.js';
import {searchPosition,pickGameCandidate,analyzeGame} from '../shared/games/search.js';
import {createAdaptiveOpponent} from '../shared/games/adaptive.js';
import {playerEvidence} from '../shared/games/player-evidence.js';
import {adaptiveSearch} from '../shared/games/adaptive.js';
import {builtinCandidate,builtinProfileFor} from '../server/ai-profiles.js';

test('empty maximum gomoku opens immediately and opposite corners of a symmetric reply have equal evaluations',()=>{
 const g=createGame({kind:'gomoku'}),opening=searchPosition(g,'maximum');
 assert.equal(opening.move.to,'h8');assert.equal(opening.nodes,1);
 g.move(opening.move);
 const run=rng=>searchPosition(g,'maximum',{depth:2,budget:500,rng});
 const left=run(()=>0),right=run(()=>.99);
 assert.notEqual(left.move.to,right.move.to);
 assert.equal(left.score,right.score);
 assert.equal(left.rootScores.find(r=>r.move.to===right.move.to)?.score,left.score);
});

test('hidden human tiers can allocate their own sampled budget without a caller override',async()=>{
 const g=createGame({kind:'jungle',hidden:true}),r=await analyzeGame(g.view('w'),'normal',{adaptive:{strength:.1}});assert.ok(g.moves({verbose:true}).some(m=>m.to===r.move.to&&m.kind===r.move.kind));
});

test('human tiers implement support-win, matched ability, challenge and unrestricted maximum separately',()=>{
 const rows=[{a:'convert advantage',value:50},{a:'give opportunity',value:0},{a:'collapse',value:-9000}];
 assert.equal(pickGameCandidate(rows,'easy',()=>0,adaptiveSearch(.1,'easy')).a,'give opportunity');
 assert.equal(builtinCandidate({best:'a',rows:[{uci:'a',cp:50},{uci:'b',cp:0},{uci:'c',cp:-9000}]},'easy',{adaptive:{strength:.1},rng:()=>0}),'b');
 for(const skill of [0,.25,.6,.95]){const ai=createAdaptiveOpponent({kinds:{chess:{strength:skill}}});assert.ok(ai.profile('easy').strength<ai.profile('normal').strength||skill===0);assert.ok(ai.profile('hard').strength>ai.profile('normal').strength||skill===.95);assert.deepEqual(builtinProfileFor('maximum',ai.profile()),builtinProfileFor('maximum'));}
 assert.ok(builtinProfileFor('normal',{strength:.9}).skill>builtinProfileFor('normal',{strength:.1}).skill);
});

test('every gomoku human tier recognizes split wins and mandatory defensive gaps in different directions',()=>{
 for(const level of ['easy','normal','hard'])for(const squares of [['a8','c8','d8','e8','b8'],['a1','b2','d4','e5','c3']])for(const enemy of [false,true]){
  const g=createGame({kind:'gomoku'});for(const sq of squares.slice(0,4))g.grid[locate(g,sq)]=piece(enemy?'b':'w','s');
  g.grid[locate(g,'k5')]=piece(enemy?'w':'b','s');const before=g.fen(),r=searchPosition(g,level,{budget:150,adaptive:{strength:.45},rng:()=>.99});
  assert.equal(r.move.to,squares[4],level+'/'+enemy);assert.equal(g.fen(),before);assert.ok(Number.isFinite(r.reference));assert.ok(Number.isFinite(r.selectedScore));
 }
});

test('equal alternatives vary without including forced losses or dropping a proven win',()=>{
 const rows=[{a:'a',value:100},{a:'b',value:100},{a:'lose',value:-9999999}];
 for(const level of ['easy','normal','hard']){assert.equal(pickGameCandidate(rows,level,()=>0).a,'a');assert.equal(pickGameCandidate(rows,level,()=>.99).a,'b');}
 assert.equal(pickGameCandidate([{a:'mate',value:9999998},...rows],'hard',()=>.99).a,'mate');
});

test('hard gomoku varies symmetry-equivalent replies and supplies scores for player learning',()=>{
 const g=createGame({kind:'gomoku'});g.move({kind:'place',to:'h8'});const choices=new Set();
 for(const rng of [()=>0,()=>.99]){const r=searchPosition(g,'hard',{budget:1000,depth:1,adaptive:{strength:.45},rng});choices.add(r.move.to);assert.ok(Number.isFinite(r.reference));assert.ok(Number.isFinite(r.selectedScore));}
 assert.equal(choices.size,2);
});

test('relaxed gomoku still answers an open three instead of handing over an unavoidable four',()=>{
 for(const level of ['easy','normal','hard']){const g=createGame({kind:'gomoku'});for(const sq of ['f8','g8','h8'])g.grid[locate(g,sq)]=piece('b','s');for(const sq of ['b2','l2'])g.grid[locate(g,sq)]=piece('w','s');const r=searchPosition(g,level,{budget:300,adaptive:{strength:.25},rng:()=>.99});assert.ok(['e8','i8'].includes(r.move.to),level+': '+r.move.to);}
});

test('style and skill persist separately per kind, assisted moves and unverified captures cannot inflate learning',()=>{
 const ai=createAdaptiveOpponent();ai.reset('gomoku');
 for(let i=1;i<=8;i++){ai.playerMove({ply:i,elapsed:900,purpose:.9,attack:1,defense:0});ai.observe({ply:i,kind:'gomoku',reference:0,selected:0});}
 const p=ai.profile();assert.ok(p.userSkill>.25);assert.ok(p.style.attack>.65);const restored=createAdaptiveOpponent(ai.export());restored.reset('gomoku');assert.deepEqual(restored.profile(),p);restored.reset('xiangqi');assert.equal(restored.profile().userSkill,.25);assert.equal(restored.profile().style.attack,.5);
 const evidence=playerEvidence({kind:'xiangqi',hidden:false,grid:[]},{},{captured:'r'});assert.equal(evidence.purpose,undefined);assert.equal(evidence.technique,undefined);
 const before=ai.profile();ai.playerMove({ply:9,purpose:1,attack:0,defense:1,assisted:true});assert.deepEqual(ai.profile(),before);
});
test('quiet openings alone never promote a beginner and a loss eases the next game',()=>{
 const ai=createAdaptiveOpponent();ai.reset('gomoku');
 const before=ai.profile().userSkill;
 for(let ply=0;ply<20;ply+=2)ai.observe({ply,kind:'gomoku',reference:0,selected:0});
 assert.equal(ai.profile().userSkill,before);
 ai.result(false,'loss');assert.ok(ai.profile().userSkill<=before-.1);
});

test('beginner gomoku tiers leave room to develop before launching forcing attacks',()=>{
 const g=createGame({kind:'gomoku'});
 for(const to of ['h8','j9','f8','l9'])g.move({kind:'place',to});
 for(const [level,strength] of [['easy',.05],['normal',.35]]){
  let quiet=0;
  for(let seed=1;seed<=16;seed++){
   let state=seed;const rng=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
   const result=searchPosition(g,level,{adaptive:{strength},rng});
   const row=result.rootScores.find(r=>r.move.to===result.move.to);
   if(row.presses===false)quiet++;
  }
  assert.ok(quiet>=4,level+' chose only '+quiet+' quiet moves');
 }
});
