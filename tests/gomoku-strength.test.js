import test from 'node:test';import assert from 'node:assert/strict';
import {createGame} from '../shared/games/index.js';import {locate,piece} from '../shared/games/common.js';
import {searchPosition} from '../shared/games/search.js';import {gomokuThreat,searchGomoku} from '../shared/games/gomoku-search.js';
import {maximumBudget} from '../shared/games/think-budget.js';
import {progressLines} from '../shared/games/progress.js';
import {analyzeMultiNode} from '../server/multi-ai-node.js';
function position(white,black=[]){const g=createGame({kind:'gomoku'});for(const [color,squares] of [['w',white],['b',black]])for(const sq of squares)g.grid[locate(g,sq)]=piece(color,'s');return g;}
test('maximum wins split fours and blocks opponent split fours anywhere, including edges and diagonals',()=>{
 for(const line of [['a8','c8','d8','e8','b8'],['a1','b2','d4','e5','c3'],['k15','l15','m15','o15','n15']])for(const defender of [false,true]){
  const stones=line.slice(0,4),g=defender?position(['h1'],stones):position(stones,['h1']),before=g.fen(),r=searchPosition(g,'maximum',{budget:250});assert.equal(r.move.to,line[4]);assert.equal(g.fen(),before);
 }
});
test('a winning move outranks defense, and two winning endpoints prove a forced win',()=>{
 let g=position(['e8','f8','g8'],['e12','f12','g12']);let r=searchPosition(g,'maximum',{budget:200});assert.ok(['d8','h8'].includes(r.move.to));assert.ok(r.score>9999000);
 g=position(['a1','b1','c1','d1'],['a15','b15','c15','d15']);r=searchPosition(g,'maximum',{budget:200});assert.equal(r.move.to,'e1');
});
test('threat evaluator recognizes crossed threes, split threes, and wall-blocked fake threes',()=>{
 const cross=position(['f8','g8','h6','h7']),to=locate(cross,'h8'),board=Int8Array.from(cross.grid,p=>p?.color==='w'?1:p?2:0);
 assert.equal(gomokuThreat(board,to,1).threes,2);
 const split=position(['f8','i8']);assert.ok(gomokuThreat(Int8Array.from(split.grid,p=>p?1:0),locate(split,'g8'),1).threes>=1);
 const wall=position(['a1','b1']);assert.equal(gomokuThreat(Int8Array.from(wall.grid,p=>p?1:0),locate(wall,'c1'),1).threes,0);
});
test('maximum sees an opponents open three before it becomes a forced loss',()=>{
 const g=position(['b2','l2'],['f8','g8','h8']),r=searchPosition(g,'maximum',{budget:600});assert.ok(['e8','i8'].includes(r.move.to),r.move.to);
});
test('timeout retains a legal defensive fallback, leaves the game untouched, and budgets adapt by phase',()=>{
 const g=position(['c4','d5'],['f8','g8','h8','i8']),before=g.fen(),r=searchGomoku(g,{budget:0});assert.ok(['e8','j8'].includes(r.move.to));assert.equal(g.fen(),before);
 assert.ok(maximumBudget(position([]))<maximumBudget(g));assert.throws(()=>searchGomoku(createGame({kind:'gomoku',hidden:true})),/暗子/);
});
test('search emits real candidate progress while preserving the position and names the likely reply',()=>{
 const g=position(['h8','g7'],['g8','h7']),before=g.fen(),updates=[];searchGomoku(g,{budget:200,onProgress:u=>updates.push(u)});
 assert.ok(updates.length);assert.ok(updates.every(u=>u.depth>=1&&u.pv[0]?.to));assert.equal(g.fen(),before);
 const lines=progressLines(g.view('w'),updates.at(-1));assert.equal(lines.length,3);assert.match(lines[0],/层/);assert.match(lines[1],/对方可能/);
});
test('server analysis streams progress before delivering its final result',async()=>{
 const g=createGame({kind:'gomoku'}),events=[];const r=await analyzeMultiNode(g.view('w'),'easy',{onProgress:p=>events.push(p)});assert.ok(events.length);assert.ok(r.move.to);
});
test('forcing-four proof checks counterwins, preserves the board and finishes in an actual five',()=>{
 const g=createGame({kind:'gomoku'});for(const to of ['h8','i8','g9','i7','i9','h9','g10','g7','g11','g8','h10','j8','f10','i10'])g.move({kind:'place',to});
 const before=g.fen(),updates=[],r=searchGomoku(g,{budget:500,onProgress:u=>updates.push(u)}),proof=updates.find(u=>u.proven);
 assert.equal(r.proven,true);assert.ok(proof?.pv.length>=5);assert.equal(g.fen(),before);
 const attacker=g.turn();for(const a of proof.pv){if(g.outcome())break;if(g.turn()!==attacker){const board=Int8Array.from(g.grid,p=>p?.color==='w'?1:p?2:0),defender=g.turn()==='w'?1:2;assert.equal(board.some((p,i)=>!p&&gomokuThreat(board,i,defender).five),false);}g.move(a);}
 assert.equal(g.outcome()?.winner,attacker);
});
test('threat lookup is invariant under board rotation and exchanging colors',()=>{
 let seed=17;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
 for(let sample=0;sample<40;sample++){const board=new Int8Array(225);for(let j=0;j<22;j++)board[rng()%225]=rng()%2+1;let i=rng()%225;board[i]=0;
 const rotated=new Int8Array(225),flipped=Int8Array.from(board,p=>p?3-p:0);for(let j=0;j<225;j++)rotated[j%15*15+14-Math.floor(j/15)]=board[j];
 assert.deepEqual(gomokuThreat(board,i,1),gomokuThreat(rotated,i%15*15+14-Math.floor(i/15),1));assert.deepEqual(gomokuThreat(board,i,1),gomokuThreat(flipped,i,2));}
});
