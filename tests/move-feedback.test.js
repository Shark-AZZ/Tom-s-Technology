import test from 'node:test';
import assert from 'node:assert/strict';
import {createMoveFeedback} from '../src/move-feedback.js';
test('audio unlocks immediately but only sounds on arrival, once per move acknowledgement',async()=>{
 let arrive;const motion=new Promise(resolve=>arrive=resolve),events=[];
 const notify=createMoveFeedback({prepare:c=>events.push(['prepare',c]),settle:()=>motion,play:c=>events.push(['sound',c])});
 const pending=notify({id:'room:1:move',capture:true});assert.deepEqual(events,[['prepare',true]]);await Promise.resolve();assert.equal(events.length,1);
 arrive();await pending;assert.deepEqual(events,[['prepare',true],['sound',true]]);await notify({id:'room:1:move',capture:true});assert.equal(events.length,2);
});
test('muting, rejecting a move, entering review or changing games before arrival cancels stale sounds',async()=>{
 for(const state of ['muted','rejected','review','new-game']){let arrive,valid=true,sounds=0;const motion=new Promise(resolve=>arrive=resolve),notify=createMoveFeedback({settle:()=>motion,play:()=>sounds++});const pending=notify({id:state,valid:()=>valid});valid=false;arrive();await pending;assert.equal(sounds,0,state);}
});
test('audio failures and no-animation boards never block an operation',async()=>{
 let sounds=0;const notify=createMoveFeedback({prepare:()=>{throw Error('audio denied');},settle:()=>Promise.resolve(),play:()=>sounds++});await notify({id:'reduced-motion'});assert.equal(sounds,1);
});
