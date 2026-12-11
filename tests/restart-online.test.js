import test from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';
import {io} from 'socket.io-client';import {createApp} from '../server/index.js';import {createOnlineState} from '../src/online-state.js';
const wait=(s,pred)=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>{s.off('state',handler);reject(Error('state timeout'));},5000);function handler(v){if(pred(v)){clearTimeout(timer);s.off('state',handler);resolve(v);}}s.on('state',handler);});
const ack=(s,event,payload={})=>new Promise(resolve=>s.emit(event,payload,resolve));
test('restart is an explicit opponent request before/during/after games, including resign, draw and checkmate',async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'restart-online-')),app=createApp({dataDir:dir}),clients=[];await new Promise(r=>app.http.listen(0,'127.0.0.1',r));
 try{
  for(const token of ['a','b']){const s=io('http://127.0.0.1:'+app.http.address().port,{autoConnect:false,forceNew:true});clients.push(s);s.on('state',v=>s.state=v);s.on('identity',v=>s.color=v.color);s.connect();await new Promise(r=>s.on('connect',r));const joined=wait(s,()=>true);s.emit('join',{code:'8821',name:token,token:token.repeat(48),compact:true});await joined;}
  const [a,b]=clients,r=app.rooms.get('8821');
  let q=wait(b,s=>s.pending?.kind==='restart');const first=await ack(a,'request',{kind:'restart',id:'1'.repeat(24)});assert.equal(first.ok,true);assert.equal((await q).pending.from,a.color);
  const old=r.createdAt;assert.equal((await ack(b,'respond',{id:first.state.pending.id,accept:false})).ok,true);assert.equal(r.createdAt,old);
  await ack(a,'ready',{ready:true});await ack(b,'ready',{ready:true});
  for(const finish of ['resign','draw','checkmate']){
   const white=clients.find(s=>s.color==='w'),black=clients.find(s=>s.color==='b');
   if(finish==='resign'){await ack(white,'move',{from:'e2',to:'e4'});const reply=await ack(white,'resign');assert.equal(reply.ok,true);}
   if(finish==='draw'){const ask=await ack(a,'request',{kind:'draw',id:'2'.repeat(24)});await ack(b,'respond',{id:ask.state.pending.id,accept:true});}
   if(finish==='checkmate')for(const [s,from,to] of [[white,'f2','f3'],[black,'e7','e5'],[white,'g2','g4'],[black,'d8','h4']])assert.equal((await ack(s,'move',{from,to})).ok,true);
   assert.ok(r.result,finish);assert.equal(r.pending,null,'ending alone must not request a new game');assert.ok(r.players.every(p=>!p.rematch));
   const epoch=r.createdAt;q=wait(b,s=>s.pending?.kind==='restart');const request=await ack(a,'request',{kind:'restart',id:'3'.repeat(24)});assert.equal(request.ok,true);assert.ok((await q).result,'the finished board remains until accepted');
   const accepted=await ack(b,'respond',{id:request.state.pending.id,accept:true});assert.equal(accepted.ok,true);assert.equal(r.result,null);assert.equal(r.chess.history().length,0);assert.equal(r.started,true);assert.ok(r.createdAt>epoch);
  }
  const request=await ack(a,'request',{kind:'restart',id:'4'.repeat(24)});assert.equal(request.ok,true,'restart is also available in an active game');assert.equal((await ack(a,'respond',{id:request.state.pending.id,accept:true})).ok,false,'requester cannot approve themselves');await ack(a,'cancelRequest');assert.equal(r.pending,null);
 }finally{clients.forEach(s=>s.disconnect());await app.close();rmSync(dir,{recursive:true,force:true});}
});
test('compact updates reuse review frames instead of sending the entire replay after each action',async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'compact-online-')),app=createApp({dataDir:dir}),clients=[];await new Promise(r=>app.http.listen(0,'127.0.0.1',r));
 try{for(const token of ['c','d']){const s=io('http://127.0.0.1:'+app.http.address().port,{autoConnect:false,forceNew:true});clients.push(s);s.on('state',v=>s.state=v);s.on('identity',v=>s.color=v.color);s.connect();await new Promise(r=>s.on('connect',r));const joined=wait(s,()=>true);s.emit('join',{code:'8822',token:token.repeat(48),compact:true,gameOptions:{kind:'jungle'}});const first=await joined;s.initial=first;assert.ok(first.views);}
  const [a,b]=clients,ledger=createOnlineState();ledger.receive(a.initial);ledger.receive(a.state);a.on('state',s=>ledger.receive(s));await ack(a,'ready',{ready:true});await ack(b,'ready',{ready:true});
  const allReceived=wait(a,s=>s.history.length===8);for(let i=0;i<8;i++){const r=app.rooms.get('8822'),actor=clients.find(s=>s.color===r.chess.turn()),move=r.chess.moves({verbose:true})[0];const reply=await ack(actor,'move',move);assert.equal(reply.ok,true);assert.equal(reply.state.views,null);}
  await allReceived;assert.equal(ledger.value.views.length,9);assert.equal(ledger.value.views[8].history.length,8);assert.equal(ledger.value.views[0].history.length,0);
  const sync=wait(a,()=>true);a.emit('sync');assert.equal((await sync).views,null);
 }finally{clients.forEach(s=>s.disconnect());await app.close();rmSync(dir,{recursive:true,force:true});}
});
