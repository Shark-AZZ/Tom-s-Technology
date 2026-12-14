import test from 'node:test';
import assert from 'node:assert/strict';
import {createChatHistory} from '../src/chat-history.js';
test('chat survives truncated snapshots and storage failures without mixing rooms',async()=>{
 const h=createChatHistory(null),all=Array.from({length:300},(_,i)=>({id:String(i),at:i,text:'消息'+i}));
 await h.store('room-a',all);assert.equal(h.merge('room-a',all.slice(-60)).length,300);
 assert.equal((await h.load('room-a')).length,300);assert.equal(h.merge('room-b').length,0);
 assert.equal(h.merge('room-a',[{...all[0],text:'更新'}])[0].text,'更新');
 assert.equal(h.view('room-a',[{id:'pending',at:301,text:'发送中'}]).length,301);
 assert.equal(h.merge('room-a').length,300);
});
