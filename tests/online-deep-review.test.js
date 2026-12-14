import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {io} from 'socket.io-client';
import {createApp} from '../server/index.js';
import {createOnlineState,projectMove,projectResponse} from '../src/online-state.js';
import {locate} from '../shared/games/common.js';
const wait=(s,event,predicate=()=>true)=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>{s.off(event,ready);reject(Error(event+' timeout'));},8000);function ready(value){if(!predicate(value))return;clearTimeout(timer);s.off(event,ready);resolve(value);}s.on(event,ready);});
const ack=(s,event,input={})=>s.timeout(15000).emitWithAck(event,input);
async function pair(app,code,options,clients){const url='http://127.0.0.1:'+app.http.address().port,result=[];for(const token of ['a','b']){const s=io(url,{autoConnect:false,forceNew:true});clients.push(s);const ledger=createOnlineState();s.on('state',v=>{ledger.receive(v);s.state=ledger.value;});s.on('identity',v=>s.color=v.color);const connected=wait(s,'connect');s.connect();await connected;const joined=wait(s,'state');s.emit('join',{code,token:token.repeat(48),name:token,gameOptions:options,compact:true,cacheHidden:true});await joined;result.push(s);}for(const s of result)assert.ok((await ack(s,'ready',{ready:true})).ok);return result;}
async function quota(requester,approver,count){const incoming=wait(approver,'state',s=>!!s.hints[requester.color]?.request);const reply=await ack(requester,'hint-request',{});assert.ok(reply.ok,reply.message);const q=(await incoming).hints[requester.color].request,accepted=wait(requester,'state',s=>s.hints[requester.color].limit===count);assert.ok((await ack(approver,'hint-grant',{target:requester.color,id:q.id,count})).ok);await accepted;}
test('all first-flip color assignments and undo retain each player’s approved hints in server and instant preview',async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'night-review-quota-')),app=createApp({dataDir:dir}),clients=[];await new Promise(resolve=>app.http.listen(0,'127.0.0.1',resolve));
 try{let i=0;for(const options of [{kind:'army',hidden:true},{kind:'jungle',hidden:true},{kind:'xiangqi',kids:true},{kind:'chess',kids:true}]){
  const code=String(6300+i++),[a,b]=await pair(app,code,options,clients),room=app.rooms.get(code);await quota(a,b,3);await quota(b,a,5);
  const move=room.chess.moves({verbose:true}).find(m=>room.chess.grid[locate(room.chess,m.to)]?.color==='b'),before=a.state,preview=projectMove(before,move,a.color);
  assert.equal(preview.hints.b.limit,3);assert.equal(preview.hints.w.limit,5);const played=await ack(a,'move',{...move,expectedFen:before.fen});assert.ok(played.ok,played.message);assert.equal(a.color,'b');assert.equal(played.state.hints.b.limit,3);assert.equal(played.state.hints.w.limit,5);
  const requestState=wait(b,'state',s=>s.pending?.kind==='undo'),asked=await ack(a,'request',{kind:'undo'}),q=asked.state.pending,projected=projectResponse((await requestState,b.state),q,true,b.color);assert.equal(projected.players.find(p=>p.name==='a').color,'w');assert.equal(projected.hints.w.limit,3);
  const restored=wait(a,'state',s=>s.history.length===0&&!s.pending);const undone=await ack(b,'respond',{id:q.id,accept:true});assert.ok(undone.ok,undone.message);await restored;assert.equal(a.color,'w');assert.equal(room.hints.w.limit,3);assert.equal(room.hints.b.limit,5);assert.equal(room.hints.w.locked,true);assert.equal(room.chess.history().length,0);a.disconnect();b.disconnect();
 }}finally{for(const s of clients)s.disconnect();await app.close();rmSync(dir,{recursive:true,force:true});}
});
test('a hint interrupted by restarting and swapping colors releases its original busy slot',async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'night-review-hint-')),app=createApp({dataDir:dir}),clients=[];await new Promise(resolve=>app.http.listen(0,'127.0.0.1',resolve));
 try{const [a,b]=await pair(app,'6399',{kind:'gomoku'},clients);await quota(a,b,2);const pending=ack(a,'hint-use',{id:'1'.repeat(24),expectedFen:a.state.fen});
  const restart=async()=>{const q=await ack(a,'request',{kind:'restart'});assert.ok(q.ok,q.message);const epoch=a.state.createdAt,changed=wait(a,'state',s=>s.createdAt!==epoch);assert.ok((await ack(b,'respond',{id:q.state.pending.id,accept:true})).ok);await changed;};
  await restart();const old=await pending;assert.equal(old.ok,false);await restart();assert.equal(a.color,'w');await quota(a,b,1);const current=await ack(a,'hint-use',{id:'2'.repeat(24),expectedFen:a.state.fen});assert.ok(current.ok,current.message);
 }finally{for(const s of clients)s.disconnect();await app.close();rmSync(dir,{recursive:true,force:true});}
});
