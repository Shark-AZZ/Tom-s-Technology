import test from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';
import {io} from 'socket.io-client';import {createApp} from '../server/index.js';
import {projectMove,createOnlineState} from '../src/online-state.js';
const wait=(s,event,pred=()=>true)=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>{s.off(event,fn);reject(Error(event+' timeout'));},6000);function fn(v){if(!pred(v))return;clearTimeout(timer);s.off(event,fn);resolve(v);}s.on(event,fn);});
const ack=(s,e,v={})=>s.timeout(6000).emitWithAck(e,v);
test('prepared clients receive the fixed layout only after readiness, flip before a delayed move acknowledgement, and keep other operations responsive',async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'prepared-online-')),app=createApp({dataDir:dir}),clients=[];
 app.io.on('connection',s=>s.use((packet,next)=>packet[0]==='move'?setTimeout(next,150):next()));
 await new Promise(r=>app.http.listen(0,'127.0.0.1',r));
 try{
  for(const token of ['a','b']){const s=io('http://127.0.0.1:'+app.http.address().port,{autoConnect:false,forceNew:true});clients.push(s);s.on('state',v=>s.state=v);s.on('identity',v=>s.color=v.color);s.connect();await wait(s,'connect');const joined=wait(s,'state');s.emit('join',{code:'2478',token:token.repeat(48),name:token,cacheHidden:true,compact:true,gameOptions:{kind:'xiangqi',kids:true}});assert.equal((await joined).prepared,null);}
  const [a,b]=clients;assert.equal((await ack(a,'ready',{ready:true})).state.prepared,null);const ready=await ack(b,'ready',{ready:true});assert.ok(ready.state.prepared);
  const room=app.rooms.get('2478'),actor=clients.find(c=>c.color===room.chess.turn()),m=room.chess.moves({verbose:true}).find(m=>room.chess.grid.find((p,i)=>String.fromCharCode(97+i%4)+(8-Math.floor(i/4))===m.to)?.color==='b'),before=actor.state;
  const ledger=createOnlineState();ledger.receive(before);actor.on('state',s=>ledger.receive(s));ledger.begin('flip',s=>s.fen===before.fen?projectMove(s,m,'w'):s);
  let complete=false;const sent=ack(actor,'move',{...m,expectedFen:before.fen}).then(r=>{complete=true;ledger.finish('flip',r.state);return r;});
  assert.equal(complete,false);assert.ok(ledger.value.view.grid.some(p=>p?.type!=='?'));assert.equal(ledger.value._selfColor,'b');assert.equal(ledger.value.turn,'w');
  const renamed=await ack(actor,'rename',{name:'新名字'});assert.ok(renamed.ok);assert.equal(complete,false,'rename must not wait for move acknowledgement');assert.equal(ledger.value.players.find(p=>p.color==='b').name,'新名字');assert.ok(ledger.value.view.grid.some(p=>p?.type!=='?'));
  assert.ok((await sent).ok);assert.equal(actor.color,'b');assert.ok(ledger.value.view.grid.some(p=>p?.type!=='?'));
  const epoch=room.createdAt,q=await ack(a,'request',{kind:'swap'});assert.ok(q.ok);const changed=await ack(b,'respond',{id:q.state.pending.id,accept:true});assert.ok(changed.ok);assert.ok(changed.state.createdAt>epoch);assert.equal(changed.state.prepared.epoch,changed.state.createdAt);assert.equal(changed.state.prepared.position.log.length,0);
 }finally{clients.forEach(s=>s.disconnect());await app.close();rmSync(dir,{recursive:true,force:true});}
});
