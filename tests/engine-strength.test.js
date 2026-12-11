import test from 'node:test';import assert from 'node:assert/strict';import {Chess} from 'chess.js';
import {enginePosition,maximumOpening} from '../server/engine-position.js';
import {createGame} from '../shared/games/index.js';import {searchPosition} from '../shared/games/search.js';
test('engine receives validated history for repetitions and safely falls back for mismatched positions',()=>{
 const c=new Chess();for(const m of ['Nf3','Nf6','Ng1','Ng8'])c.move(m);
 assert.equal(enginePosition(c.fen(),c.history({verbose:true})),'position startpos moves g1f3 g8f6 f3g1 f6g8');
 assert.equal(enginePosition(new Chess().fen(),c.history({verbose:true})),'position fen '+new Chess().fen());
});
test('opening variety only uses deeply evaluated nearly equal moves and preserves forced mates',()=>{
 const analysis={best:'e2e4',rows:[{uci:'e2e4',cp:30,depth:16},{uci:'d2d4',cp:25,depth:16},{uci:'a2a4',cp:-40,depth:16}]};
 assert.equal(maximumOpening(analysis,()=>.99),'d2d4');assert.equal(maximumOpening(analysis,()=>0),'e2e4');
 analysis.rows[0].mate=3;assert.equal(maximumOpening(analysis,()=>.99),'e2e4');
});
test('maximum search restores the board and returns a legal move within a bounded time budget',()=>{
 for(const kind of ['xiangqi','jungle','gomoku']){const g=createGame({kind}),before=g.fen(),start=performance.now(),r=searchPosition(g,'maximum',{budget:150});assert.equal(g.fen(),before);assert.ok(g.moves({verbose:true}).some(a=>a.from===r.move.from&&a.to===r.move.to));assert.ok(performance.now()-start<1200);}
});
