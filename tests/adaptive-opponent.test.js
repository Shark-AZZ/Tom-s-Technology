import test from 'node:test';
import assert from 'node:assert/strict';
import {createAdaptiveOpponent,adaptiveSearch} from '../shared/games/adaptive.js';
import {builtinCandidate,builtinProfileFor} from '../server/ai-profiles.js';

test('normal adjusts gradually to actual replies, ignores duplicates and hidden guesses, and resets per match',()=>{
 const ai=createAdaptiveOpponent();ai.observe({ply:1,reference:0,selected:0});
 ai.observe({ply:3,reference:700,selected:0});assert.ok(ai.profile().strength<.25);const weak=ai.profile().strength;
 ai.observe({ply:3,reference:-500,selected:0});assert.equal(ai.profile().strength,weak);
 ai.observe({ply:5,reference:-500,selected:0,hidden:true});assert.equal(ai.profile().strength,weak);
 ai.observe({ply:7,reference:-500,selected:0});assert.ok(ai.profile().strength>weak);assert.ok(ai.profile().strength<=weak+.061);
 ai.reset();assert.equal(ai.profile().strength,.25);
 const low=adaptiveSearch(0),high=adaptiveSearch(.85);assert.ok(high.depth>low.depth);assert.ok(high.noise<low.noise);
 assert.ok(builtinProfileFor('normal',{strength:.85}).depth>builtinProfileFor('normal',{strength:0}).depth);
});
test('beginner has a wider error range, normal remains bounded, and maximum retains final engine move',()=>{
 const result={best:'a',rows:[{uci:'a',cp:100},{uci:'b',cp:-100},{uci:'c',cp:-450}]};
 assert.equal(builtinCandidate(result,'easy',{rng:()=>.99}),'c');
 assert.equal(builtinCandidate(result,'normal',{rng:()=>.99}),'b');
 assert.equal(builtinCandidate(result,'maximum',{rng:()=>{throw Error('must not weaken');}}),'a');
});
