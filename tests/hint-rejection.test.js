import test from 'node:test';
import assert from 'node:assert/strict';
import {hintState,requestHints,rejectHints,swapHintSides} from '../server/hints.js';
import {projectQuota} from '../src/online-actions.js';
test('after two refusals another hint quota request produces only refusal and no new request',()=>{
 const room={};for(const id of ['one','two']){requestHints(room,'w',id);rejectHints(room,'b','w',id);}assert.equal(room.hints.w.rejected,2);assert.throws(()=>requestHints(room,'w','third'),/对方已拒绝提示申请/);assert.equal(room.hints.w.request,null);
 assert.ok(requestHints(room,'b','other-player'));room.hints=swapHintSides(room.hints);assert.equal(room.hints.b.rejected,2);assert.throws(()=>requestHints(room,'b','again'),/拒绝/);assert.equal(hintState({}).w.rejected,0);
});
test('cancelling does not count as rejection and a duplicate rejection cannot count twice',()=>{
 const hints=hintState({});hints.w.request={id:'one',from:'w'};let s=projectQuota({hints},'hint-cancel','w',{});assert.equal(s.hints.w.rejected,0);s=projectQuota(s,'hint-request','w',{id:'two'});s=projectQuota(s,'hint-reject','b',{target:'w',id:'two'});assert.equal(s.hints.w.rejected,1);s=projectQuota(s,'hint-reject','b',{target:'w',id:'two'});assert.equal(s.hints.w.rejected,1);
});
