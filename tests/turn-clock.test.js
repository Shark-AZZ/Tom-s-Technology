import test from 'node:test';
import assert from 'node:assert/strict';
import {thinkingTimes} from '../src/turn-clock.js';
test('each turn starts fresh while the opponent retains their last move time',()=>{
 const d={turn:'w',history:[{color:'w'},{color:'b'}],clock:{totals:{w:5000,b:8000},moveTimes:[5000,8000]}};
 assert.deepEqual(thinkingTimes(d,{w:5000,b:8000}),{w:0,b:8000});
 assert.deepEqual(thinkingTimes(d,{w:7000,b:8000}),{w:2000,b:8000});
 d.history.push({color:'w'});d.clock.moveTimes.push(2000);d.clock.totals={w:7000,b:8000};d.turn='b';assert.deepEqual(thinkingTimes(d,{w:7000,b:8100}),{w:2000,b:100});
 d.result={};assert.deepEqual(thinkingTimes(d,{w:7000,b:8100}),{w:2000,b:8000});
});
test('server turn time includes the current live interval and is preserved on refresh or pause',()=>{
 const d={turn:'b',history:[{color:'w'}],clock:{totals:{w:4000,b:2500},turnMs:2500,moveTimes:[4000],runningSince:1}};
 assert.deepEqual(thinkingTimes(d,{w:4000,b:3200}),{w:4000,b:3200});
 const restored=JSON.parse(JSON.stringify(d));restored.clock.runningSince=null;assert.deepEqual(thinkingTimes(restored,restored.clock.totals),{w:4000,b:2500});
});
