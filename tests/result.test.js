import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {concessionResult,resultText} from '../server/result.js';
import {previewAction} from '../src/actions.js';
test('each player sees their own or the opponents resignation; same-screen uses colors',()=>{
 for(const actor of ['w','b']){const r=concessionResult(actor),other=actor==='w'?'b':'w';
  assert.equal(r.winner,other);assert.equal(r.actor,actor);assert.match(resultText(r,actor),/我方认输/);assert.match(resultText(r,other),/对方认输/);
  assert.ok(resultText(r).endsWith((actor==='w'?'白方':'黑方')+'认输'));
  assert.match(resultText(JSON.parse(JSON.stringify(r)),actor),/我方认输/);
 }
});
test('old fixed opponent wording is corrected from saved winner without altering checkmate/draw',()=>{
 const old={winner:'b',text:'黑方获胜 · 对方认输'};assert.equal(resultText(old,'w'),'黑方获胜 · 我方认输');assert.equal(resultText(old,'b'),'黑方获胜 · 对方认输');assert.equal(resultText(old),'黑方获胜 · 白方认输');
 for(const r of [{winner:'b',text:'黑方获胜 · 将死'},{winner:null,text:'和棋 · 双方同意'}])assert.equal(resultText(r,'w'),r.text);
});
test('optimistic resignation identifies actor rather than side to move; leaving uses same perspective',()=>{
 const c=new Chess();c.move('e4');const state={players:[{color:'w'},{color:'b'}],history:c.history({verbose:true}),turn:'b'};
 const preview=previewAction(state,'w','resign');assert.equal(preview.result.winner,'b');assert.match(resultText(preview.result,'w'),/我方认输/);assert.equal(state.result,undefined);
 assert.match(resultText(concessionResult('b','leave'),'b'),/我方离开/);assert.match(resultText(concessionResult('b','leave'),'w'),/对方离开/);
});
