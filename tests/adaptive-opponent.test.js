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
test('adaptive easy, normal and hard bracket the same user, while timing alone cannot inflate skill',()=>{
 const ai=createAdaptiveOpponent();const initial=ai.profile().userSkill;
 assert.ok(ai.profile('easy').strength<ai.profile('normal').strength);assert.ok(ai.profile('normal').strength<ai.profile('hard').strength);
 for(let ply=1;ply<8;ply++)ai.playerMove({ply,elapsed:200});assert.equal(ai.profile().userSkill,initial);
 const before=builtinProfileFor('maximum');assert.deepEqual(builtinProfileFor('maximum',ai.profile('hard')),before);
 ai.observe({ply:8,reference:0,selected:0});ai.playerMove({ply:9,elapsed:1000,purpose:0});ai.observe({ply:10,reference:800,selected:0});assert.ok(ai.profile().userSkill<initial);
});
test('learning persists per game type and a result is counted once across refresh',()=>{
 const ai=createAdaptiveOpponent();ai.reset('gomoku');ai.result(true,'match-1');const learned=ai.profile().userSkill;
 const restored=createAdaptiveOpponent(ai.export());restored.reset('gomoku');assert.equal(restored.profile().userSkill,learned);
 assert.equal(restored.result(true,'match-1'),false);assert.equal(restored.profile().userSkill,learned);
 restored.reset('chess');assert.equal(restored.profile().userSkill,.25);
});
