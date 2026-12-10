import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {predictMove,matchesPrediction} from '../src/sync.js';
import {syncClock,advanceClock,recordTime,rewindClock} from '../server/clock.js';
test('online white thinking starts at room creation and survives a saved-clock restore',()=>{
 const r={chess:new Chess(),started:false};syncClock(r,1000);syncClock(r,6000);
 assert.equal(r.clock.totals.w,5000);
 const restored={chess:new Chess(),started:false,clock:JSON.parse(JSON.stringify(r.clock))};syncClock(restored,9000);
 assert.equal(restored.clock.totals.w,8000);assert.equal(restored.clock.totals.b,0);
});
test('optimistic move displays immediately without mutating authoritative state',()=>{const c=new Chess(),state={fen:c.fen(),history:[],turn:'w'};const predicted=predictMove(state,{from:'e2',to:'e4'});assert.equal(predicted.turn,'b');assert.equal(new Chess(predicted.fen).get('e4').type,'p');assert.equal(state.history.length,0);assert.equal(state.fen,c.fen());assert.ok(matchesPrediction(predicted,{index:0,move:{from:'e2',to:'e4'}}));assert.ok(!matchesPrediction(predicted,{index:0,move:{from:'d2',to:'d4'}}));assert.throws(()=>predictMove(state,{from:'e2',to:'e5'}));});
test('clock records per move, pauses for requests but continues over refresh/disconnect and rewinds with undo',()=>{const r={chess:new Chess(),started:true,players:[{sid:'a'},{sid:'b'}]};syncClock(r,1000);assert.equal(r.clock.runningSince,1000);advanceClock(r,3500);r.chess.move('e4');recordTime(r,3500);syncClock(r,3500);assert.equal(r.clock.moveTimes[0],2500);assert.equal(r.clock.totals.w,2500);r.pending={};syncClock(r,4500);syncClock(r,9500);assert.equal(r.clock.totals.b,1000);r.pending=null;syncClock(r,10000);r.players[0].sid=null;syncClock(r,11000);syncClock(r,20000);assert.equal(r.clock.totals.b,11000);r.chess.undo();rewindClock(r);assert.deepEqual(r.clock.moveTimes,[]);assert.deepEqual(r.clock.totals,{w:0,b:0});});
