import test from 'node:test';
import assert from 'node:assert/strict';
import {makeMessage} from '../server/messages.js';
import {previewAction} from '../src/actions.js';
import {Chess} from 'chess.js';
test('messages validate length and identity, deduplicate retries and limit bursts',()=>{const m=makeMessage({id:'message-0001',text:' 👋 '},'w',[],1000);assert.equal(m.text,'👋');assert.deepEqual(makeMessage({id:m.id,text:'retry'},'w',[m],1001),m);assert.throws(()=>makeMessage({id:'message-0002',text:'x'.repeat(201)},'w',[],1000));assert.throws(()=>makeMessage({id:'message-0002',text:'hi'},'w',Array.from({length:6},(_,i)=>({...m,id:'message-'+i})),1001));});
test('requests preview a pending application; only opponent acceptance rewinds',()=>{const c=new Chess();c.move('e4');c.move('e5');const state={players:[{color:'w'},{color:'b'}],fen:c.fen(),history:c.history({verbose:true}),turn:'w',clock:{totals:{w:500,b:600},moveTimes:[500,600],runningSince:0}};const pending=previewAction(state,'w','request','undo');assert.equal(pending.history.length,2);assert.equal(pending.pending.count,2);assert.equal(state.pending,undefined);const accepted=previewAction(pending,'b','respond',{accept:true});assert.equal(accepted.history.length,0);assert.deepEqual(accepted.clock.totals,{w:0,b:0});assert.equal(accepted.pending,null);assert.equal(previewAction(state,'w','resign').result.winner,'b');});
