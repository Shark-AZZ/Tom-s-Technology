import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {io} from 'socket.io-client';
import {createApp} from '../server/index.js';
function wait(s,event,pred=()=>true){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{s.off(event,fn);reject(Error(event+' timed out'));},4000);function fn(v){if(pred(v)){clearTimeout(timer);s.off(event,fn);resolve(v);}}s.on(event,fn);});}
test('both sides must consent to swap before preparation or first move; a played game swaps identities and restarts legally',async()=>{
 const dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'night-swap-')),app=createApp({dataDir}),clients=[];await new Promise(r=>app.http.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+app.http.address().port;
 async function join(name,token){const s=io(url,{autoConnect:false,forceNew:true});clients.push(s);s.on('identity',x=>s.color=x.color);let next=wait(s,'connect');s.connect();await next;next=wait(s,'state');s.emit('join',{name,token:token.repeat(48),code:'6459'});await next;return s;}
 async function swap(a,b){let next=wait(b,'state',d=>d.pending?.kind==='swap');a.emit('request','swap');const pending=await next;next=wait(a,'state',d=>!d.pending);b.emit('respond',{id:pending.pending.id,accept:true});return next;}
 const ack=(s,event,input)=>s.timeout(4000).emitWithAck(event,input);
 try{const a=await join('Alice','a'),b=await join('Bob','b'),original=a.color;
 const pending=wait(b,'state',s=>s.pending?.kind==='swap');await ack(a,'request',{kind:'swap'});const q=(await pending).pending;
 assert.equal((await ack(a,'respond',{id:q.id,accept:true})).ok,false);assert.equal((await ack(b,'respond',{id:q.id,accept:false})).ok,true);assert.equal(a.color,original);
 const prepared=await swap(a,b);assert.equal(prepared.started,false);assert.notEqual(a.color,original);assert.equal(prepared.history.length,0);await ack(a,'ready',{ready:true});await ack(b,'ready',{ready:true});let d=await swap(a,b);assert.equal(d.started,true);assert.equal(a.color,original);let white=a.color==='w'?a:b,black=a.color==='b'?a:b;assert.equal((await ack(white,'move',{from:'e2',to:'e4'})).ok,true);assert.equal((await ack(black,'move',{from:'e7',to:'e5'})).ok,true);const created=d.createdAt;d=await swap(a,b);assert.equal(d.history.length,0);assert.equal(d.clock.moveTimes.length,0);assert.ok(d.createdAt>created);assert.equal(d.turn,'w');assert.notEqual(a.color,original);white=a.color==='w'?a:b;assert.equal((await ack(white,'move',{from:'d2',to:'d4'})).ok,true);
 await ack(white,'resign',{});d=await swap(a,b);assert.equal(d.result,null);assert.equal(d.history.length,0);assert.equal(d.started,true);
 }finally{clients.forEach(s=>s.disconnect());await app.close();fs.rmSync(dataDir,{recursive:true,force:true});}
});
