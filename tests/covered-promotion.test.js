import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../shared/games/index.js';
import {piece,locate} from '../shared/games/common.js';
import {Chess} from 'chess.js';
import {promotionChoices} from '../src/promotion.js';
function position(side,from,type,cover){const g=createGame({kind:'chess',hidden:true});g.grid.fill(null);g.grid[locate(g,'e1')]=piece('w','k');g.grid[locate(g,'e8')]=piece('b','k');g.grid[locate(g,from)]=piece(side,type,{cover,revealed:!cover});g.side=side;g.initial=g.raw();return g;}
test('a real pawn revealed on its own back rank stays a pawn and can move after restoring and undoing',()=>{
 for(const [side,from,to,next] of [['w','a1','b1','b2'],['b','a8','b8','b7']]){
  const g=position(side,from,'p','r');assert.ok(g.moves({verbose:true}).some(m=>m.from===from&&m.to===to&&!m.promotion));
  g.move({from,to});assert.equal(g.grid[locate(g,to)].type,'p');assert.doesNotThrow(()=>g.outcome());
  const saved=createGame({kind:'chess',hidden:true},g.serialize());saved.side=side;assert.ok(saved.moves({verbose:true}).some(m=>m.from===to&&m.to===next));
  saved.undo();assert.equal(saved.grid[locate(saved,from)].revealed,false);
 }
});
test('standard and covered promotion menus always show queen, rook, bishop, knight',()=>{
 for(const [fen,from,to] of [['4k3/P7/8/8/8/8/8/4K3 w - - 0 1','a7','a8'],['4k3/8/8/8/8/8/p7/4K3 b - - 0 1','a2','a1']]){
  const moves=new Chess(fen).moves({verbose:true}).filter(m=>m.from===from&&m.to===to);
  assert.deepEqual(promotionChoices(moves).map(m=>m.promotion),['q','r','b','n']);
 }
 for(const [side,from,to] of [['w','a2','a8'],['b','a7','a1']]){
  const moves=position(side,from,'p','r').moves({verbose:true}).filter(m=>m.from===from&&m.to===to);
  assert.deepEqual(promotionChoices(moves.reverse()).map(m=>m.promotion),['q','r','b','n']);
 }
});
test('only real pawns reaching the opposite last rank get all four promotion choices',()=>{
 for(const [side,from,to] of [['w','a2','a8'],['b','a7','a1']])for(const promotion of ['q','r','b','n']){
  const g=position(side,from,'p','r'),moves=g.moves({verbose:true}).filter(m=>m.from===from&&m.to===to);
  assert.deepEqual(moves.map(m=>m.promotion).sort(),['b','n','q','r']);g.move({from,to,promotion});assert.equal(g.grid[locate(g,to)].type,promotion);
 }
 for(const [side,from,to] of [['w','a7','a8'],['b','a2','a1']]){
  const g=position(side,from,'n','p'),moves=g.moves({verbose:true}).filter(m=>m.from===from&&m.to===to);assert.equal(moves.length,1);assert.equal(moves[0].promotion,undefined);g.move({from,to});assert.equal(g.grid[locate(g,to)].type,'n');
 }
});
