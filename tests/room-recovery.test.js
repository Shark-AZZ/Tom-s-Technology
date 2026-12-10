import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {io} from 'socket.io-client';
import {createApp} from '../server/index.js';
import {playerHint} from '../src/player-hint.js';
function wait(s,event,pred=()=>true){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{s.off(event,fn);reject(Error('timeout '+event));},4000);function fn(v){if(pred(v)){clearTimeout(timer);s.off(event,fn);resolve(v);}}s.on(event,fn);});}

test('undo notices identify the approver; nickname syncs; own turn continues while opponent offline; refresh reclaims original identity',async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'night-recovery-')),app=createApp({dataDir:dir}),clients=[];await new Promise(r=>app.http.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+app.http.address().port;
 async function join(token,name){const s=io(url,{autoConnect:false,forceNew:true,reconnection:false});s.token=token;s.nickname=name;clients.push(s);const connected=wait(s,'connect');s.connect();await connected;const next=wait(s,'state');s.emit('join',{code:'5829',token,name});const d=await next;s.color=d.players.find(p=>p.name===name).color;return {s,d};}
 const ack=(s,event,data)=>s.timeout(4000).emitWithAck(event,data);
 try{const a=(await join('a'.repeat(48),'Alice')).s,b=(await join('b'.repeat(48),'Bob')).s;await ack(a,'ready',{ready:true});await ack(b,'ready',{ready:true});const white=a.color==='w'?a:b,black=a.color==='b'?a:b;
 let next=wait(black,'state',d=>d.pending?.kind==='assist');white.emit('request','assist');let d=await next;assert.equal(d.assist,true);white.emit('respond',{id:d.pending.id,accept:true});next=wait(white,'state');white.emit('sync');d=await next;assert.equal(d.assist,true);assert.equal(d.pending.kind,'assist');
 let notices=[wait(white,'notice'),wait(black,'notice')];next=wait(white,'state',d=>!d.pending);black.emit('respond',{id:d.pending.id,accept:false});d=await next;await Promise.all(notices);assert.equal(d.assist,true);
 next=wait(black,'state',d=>d.pending?.kind==='assist');white.emit('request','assist');d=await next;notices=[wait(white,'notice'),wait(black,'notice')];next=wait(white,'state',d=>!d.pending);black.emit('respond',{id:d.pending.id,accept:true});d=await next;await Promise.all(notices);assert.equal(d.assist,false);
 assert.equal((await ack(white,'move',{from:'e2',to:'e4'})).ok,true);assert.equal((await ack(black,'move',{from:'e7',to:'e5'})).ok,true);next=wait(black,'state',d=>!!d.pending);white.emit('request','undo');d=await next;const requesterNotice=wait(white,'notice'),ownNotice=wait(black,'notice');next=wait(white,'state',d=>d.history.length===0);black.emit('respond',{id:d.pending.id,accept:true});await next;assert.equal(await ownNotice,'已同意对方悔棋');assert.equal(await requesterNotice,'对方已同意悔棋');
 next=wait(black,'state',d=>d.players.some(p=>p.name==='新昵称'));assert.equal((await ack(white,'rename',{name:'新昵称'})).ok,true);await next;assert.equal((await ack(white,'rename',{name:' '})).ok,false);
 next=wait(white,'state',d=>!d.players.find(p=>p.color==='b').online);black.disconnect();d=await next;assert.equal(playerHint(d,'w'),'对方离线中，仍可正常落子。');const move=await ack(white,'move',{from:'e2',to:'e4'});assert.equal(move.ok,true);assert.equal(move.state.history.length,1);
 const restored=await join(black.token,black.nickname);assert.equal(restored.s.color,'b');assert.equal(restored.d.history.length,1);assert.equal(restored.d.assist,false);const createdAt=restored.d.createdAt;
 const replaced=wait(white,'session-replaced');const fresh=await join(white.token,'新昵称');await replaced;assert.equal(fresh.s.color,'w');assert.equal(fresh.d.history.length,1);assert.equal(fresh.d.createdAt,createdAt);assert.ok(fresh.d.players.every(p=>p.online));assert.equal(white.connected,false);assert.equal((await(await fetch(url+'/health')).json()).onlinePlayers,2);
 }finally{clients.forEach(s=>s.disconnect());await app.close();rmSync(dir,{recursive:true,force:true});}
});
