import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {io} from 'socket.io-client';
import {createApp} from '../server/index.js';
function wait(s,event,pred=()=>true){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{s.off(event,fn);reject(new Error('timeout '+event));},4000);function fn(v){if(!pred(v))return;clearTimeout(timer);s.off(event,fn);resolve(v);}s.on(event,fn);});}
test('two clients: matching, readiness, authority, undo, reconnect, persistence and draw',async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'night-chess-'));let app=createApp({dataDir:dir});await new Promise(r=>app.http.listen(0,'127.0.0.1',r));let url='http://127.0.0.1:'+app.http.address().port;const clients=[];
 const join=async(token,name,code='1234')=>{const s=io(url,{autoConnect:false,forceNew:true});clients.push(s);s.connect();await wait(s,'connect');const got=wait(s,'state');s.emit('join',{code,token,name,help:false});const d=await got;s.color=d.players.find(p=>p.name===name)?.color;return s;};
 try{const a=await join('a'.repeat(48),'Alice'),b=await join('b'.repeat(48),'Bob');const third=io(url,{autoConnect:false});clients.push(third);third.connect();await wait(third,'connect');const full=wait(third,'notice');third.emit('join',{code:'1234',token:'c'.repeat(48)});assert.match(await full,/已满/);
 let update=wait(a,'state',d=>d.players.find(p=>p.color===a.color).ready);a.emit('ready',{ready:true,help:false});await update;update=wait(a,'state',d=>d.started);b.emit('ready',{ready:true,help:false});let d=await update;assert.equal(d.assist,false);
 const white=a.color==='w'?a:b,black=a.color==='b'?a:b;const notice=wait(black,'notice');black.emit('move',{from:'e7',to:'e5'});assert.match(await notice,/等待/);
 const illegal=wait(white,'notice');white.emit('move',{from:'e2',to:'e5'});assert.match(await illegal,/规则/);
 update=wait(a,'state',d=>d.history.length===1);white.emit('move',{from:'e2',to:'e4'});await update;
 update=wait(a,'state',d=>d.history.length===2);black.emit('move',{from:'e7',to:'e5'});await update;
 update=wait(a,'state',d=>!!d.pending);white.emit('request','undo');d=await update;assert.equal(d.pending.count,2);
 const frozen=wait(white,'notice');white.emit('move',{from:'g1',to:'f3'});assert.match(await frozen,/申请/);
 update=wait(a,'state',d=>!d.pending&&d.history.length===0);black.emit('respond',{id:d.pending.id,accept:true});await update;
 update=wait(b,'state',d=>!d.players.find(p=>p.name==='Alice').online);a.disconnect();await update;
 const rejoined=await join('a'.repeat(48),'Alice');assert.equal(rejoined.color,a.color);
 update=wait(b,'state',d=>!!d.pending);rejoined.emit('request','draw');d=await update;
 update=wait(b,'state',d=>!!d.result);b.emit('respond',{id:d.pending.id,accept:true});assert.match((await update).result.text,/双方同意/);
 for(const s of clients)s.disconnect();await app.close();app=createApp({dataDir:dir});assert.match(app.rooms.get('1234').result.text,/双方同意/);assert.ok(app.rooms.get('1234').players.every(p=>!p.sid));
 }finally{for(const s of clients)s.disconnect();await app.close();rmSync(dir,{recursive:true,force:true});}
});
