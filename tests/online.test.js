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
 let update=wait(a,'state',d=>d.players.find(p=>p.color===a.color).ready);a.emit('ready',{ready:true,help:false});await update;update=wait(a,'state',d=>d.started);b.emit('ready',{ready:true,help:false});let d=await update;assert.equal(d.assist,true);
 const white=a.color==='w'?a:b,black=a.color==='b'?a:b;
 const incoming=wait(b,'chat');const chatAck=await new Promise(resolve=>a.emit('chat',{id:'test-chat-0001',text:'👋 你好'},resolve));assert.equal(chatAck.ok,true);assert.equal((await incoming).text,'👋 你好');
const notice=wait(black,'notice');black.emit('move',{from:'e7',to:'e5'});assert.match(await notice,/等待/);
 const illegal=wait(white,'notice');white.emit('move',{from:'e2',to:'e5'});assert.match(await illegal,/规则/);
 const rejected=await new Promise(resolve=>white.emit('move',{from:'e2',to:'e4',expectedFen:'stale'},resolve));assert.equal(rejected.ok,false);assert.equal(rejected.state.history.length,0);
 update=wait(a,'state',d=>d.history.length===1);const ack=new Promise(resolve=>white.emit('move',{from:'e2',to:'e4'},resolve));const first=await update;assert.equal((await ack).ok,true);assert.equal(first.clock.moveTimes.length,1);assert.ok(first.clock.moveTimes[0]>=0);
 update=wait(a,'state',d=>d.history.length===2);black.emit('move',{from:'e7',to:'e5'});await update;
 update=wait(a,'state',d=>!!d.pending);white.emit('request','undo');d=await update;assert.equal(d.pending.count,2);
 const frozen=wait(white,'notice');white.emit('move',{from:'g1',to:'f3'});assert.match(await frozen,/申请/);
 update=wait(a,'state',d=>!d.pending&&d.history.length===0);black.emit('respond',{id:d.pending.id,accept:true});await update;
 update=wait(b,'state',d=>!d.players.find(p=>p.name==='Alice').online);a.disconnect();await update;
 const rejoined=await join('a'.repeat(48),'Alice');assert.equal(rejoined.color,a.color);
 update=wait(b,'state',d=>!!d.pending);rejoined.emit('request','draw');d=await update;
 update=wait(b,'state',d=>!!d.result);b.emit('respond',{id:d.pending.id,accept:true});assert.match((await update).result.text,/双方同意/);
 update=wait(b,'state',d=>d.players.some(p=>p.rematch));rejoined.emit('rematch');await update;update=wait(b,'state',d=>!d.result&&!d.started);b.emit('rematch');const rematch=await update;assert.equal(rematch.history.length,0);assert.equal(rematch.clock.moveTimes.length,0);

 for(const s of clients)s.disconnect();await app.close();app=createApp({dataDir:dir});assert.equal(app.rooms.get('1234').result,null);assert.ok(app.rooms.get('1234').players.every(p=>!p.sid));
 }finally{for(const s of clients)s.disconnect();await app.close();rmSync(dir,{recursive:true,force:true});}
});
test('both players prepare concurrently exactly once; acknowledgement is idempotent',async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'night-ready-'));const app=createApp({dataDir:dir});await new Promise(r=>app.http.listen(0,'127.0.0.1',r));const clients=[];const url='http://127.0.0.1:'+app.http.address().port;
 try{for(const token of ['a','b']){const s=io(url,{autoConnect:false,forceNew:true});clients.push(s);s.connect();await wait(s,'connect');const state=wait(s,'state');s.emit('join',{code:'4567',token:token.repeat(48),name:token});await state;}
 const replies=await Promise.all(clients.map(s=>new Promise(resolve=>s.emit('ready',{ready:true,help:false},resolve))));assert.ok(replies.every(r=>r.ok));assert.ok(app.rooms.get('4567').started);const again=await new Promise(resolve=>clients[0].emit('ready',{ready:true,help:false},resolve));assert.equal(again.state.started,true);assert.ok(again.state.revision>=replies[0].state.revision);
 }finally{for(const s of clients)s.disconnect();await app.close();rmSync(dir,{recursive:true,force:true});}
});
test('one online player keeps room; both offline reserve code, restore identity, then release',async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'night-retention-'));const app=createApp({dataDir:dir,roomRetentionMs:2000});await new Promise(r=>app.http.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+app.http.address().port,clients=[];
 async function connect(token){const s=io(url,{autoConnect:false,forceNew:true});clients.push(s);s.connect();await wait(s,'connect');return {s,token};}
 async function join(c){const next=wait(c.s,'state');c.s.emit('join',{code:'8765',token:c.token,name:c.token[0]});return next;}
 async function closeBrowser(c){const p=app.rooms.get('8765').players.find(p=>p.token===c.token);await fetch(url+'/presence-close',{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify({code:'8765',token:c.token,sid:p.sid})});c.s.disconnect();}

 try{const a=await connect('a'.repeat(48)),b=await connect('b'.repeat(48));await join(a);await join(b);let next=wait(b.s,'state',d=>!d.players.find(p=>p.name==='a').online);await closeBrowser(a);await next;await new Promise(r=>setTimeout(r,200));assert.ok(app.rooms.has('8765'));await closeBrowser(b);await new Promise(r=>setTimeout(r,15));const stranger=await connect('c'.repeat(48));next=wait(stranger.s,'reserved');stranger.s.emit('join',{code:'8765',token:stranger.token});const reserved=await next;assert.ok(reserved.expiresAt>reserved.serverNow);const returned=await connect(a.token);assert.equal((await join(returned)).players.length,2);await closeBrowser(returned);await new Promise(r=>setTimeout(r,2200));assert.equal(app.rooms.has('8765'),false);const fresh=await join(stranger);assert.equal(fresh.history.length,0);assert.equal(fresh.players.length,1);
 }finally{for(const s of clients)s.disconnect();await app.close();rmSync(dir,{recursive:true,force:true});}
});
