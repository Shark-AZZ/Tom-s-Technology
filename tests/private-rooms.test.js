import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {io} from 'socket.io-client';
import {createApp} from '../server/index.js';
import {createRoomAccess,normalizeRoomPassphrase} from '../server/room-access.js';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const wait=(s,event,pred=()=>true)=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>{s.off(event,receive);reject(Error(event+' timeout'));},5000);function receive(v){if(!pred(v))return;clearTimeout(timer);s.off(event,receive);resolve(v);}s.on(event,receive);});
const ack=(s,event,data={})=>s.timeout(5000).emitWithAck(event,data);
async function fixture(retention=180000){const dir=mkdtempSync(path.join(tmpdir(),'private-rooms-')),app=createApp({dataDir:dir,roomRetentionMs:retention}),clients=[];await new Promise(r=>app.http.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+app.http.address().port;
 async function connect(token){const s=io(url,{autoConnect:false,forceNew:true,reconnection:false});clients.push(s);s.token=token.repeat(48);s.on('state',v=>s.state=v);const connected=wait(s,'connect');s.connect();await connected;return s;}
 async function join(s,input={},event='state'){const got=wait(s,event);s.emit('join',{code:'1414',name:s.token[0],token:s.token,...input});return got;}
 async function closed(s){const room=[...app.rooms.values()].find(r=>r.roomId===s.state.roomId),p=room.players.find(p=>p.token===s.token);await fetch(url+'/presence-close',{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify({code:room.code,roomId:room.roomId,token:s.token,sid:p.sid||p.lastSid})});}
 const close=async()=>{clients.forEach(s=>s.disconnect());await app.close();rmSync(dir,{recursive:true,force:true});};return {dir,app,url,clients,connect,join,closed,close};}
test('same four digits with different Han passphrases are independent rooms, invitations enter only their own room, and chat cannot cross rooms',async()=>{
 const f=await fixture();try{const a=await f.connect('a'),b=await f.connect('b'),c=await f.connect('c'),d=await f.connect('d'),e=await f.connect('e');const ra=await f.join(a,{passphrase:'灯下落子'}),rb=await f.join(b,{passphrase:'清风明月'});assert.notEqual(ra.roomId,rb.roomId);assert.equal(f.app.rooms.size,2);
 const rc=await f.join(c,{invite:ra.invite});assert.equal(rc.roomId,ra.roomId);const rd=await f.join(d);assert.notEqual(rd.roomId,ra.roomId,'guessing only the digits cannot occupy the protected room');assert.equal((await f.join(e,{passphrase:'清风明月'})).roomId,rb.roomId);
 let leaked=0;b.on('chat',()=>leaked++);const chat=wait(c,'chat');assert.ok((await ack(a,'chat',{id:'private-chat-0001',text:'只给这一局'})).ok);assert.equal((await chat).text,'只给这一局');await pause(20);assert.equal(leaked,0);assert.ok(!JSON.stringify(ra).includes('灯下落子'));
 }finally{await f.close();}
});
test('yellow/background disconnects keep rooms; both confirmed red start retention, returning cancels it, and expiry never auto-creates an old room',async()=>{
 const f=await fixture(100);try{let a=await f.connect('a'),b=await f.connect('b');const original=await f.join(a,{passphrase:'灯下落子'});await f.join(b,{invite:original.invite});for(const s of [a,b])await ack(s,'presence',{visible:false});a.disconnect();b.disconnect();await pause(150);assert.equal(f.app.rooms.size,1);
 await f.closed(a);await f.closed(b);const originalRoom=[...f.app.rooms.values()][0];assert.ok(originalRoom.vacantSince);a=await f.connect('a');assert.equal((await f.join(a,{resume:true,roomId:original.roomId})).roomId,original.roomId);await pause(150);assert.equal(f.app.rooms.size,1);
 await f.closed(a);await pause(150);assert.equal(f.app.rooms.size,0);const retry=await f.connect('a');await f.join(retry,{resume:true,roomId:original.roomId},'room-expired');assert.equal(f.app.rooms.size,0);
 const invited=await f.connect('c');await f.join(invited,{invite:original.invite},'room-expired');assert.equal(f.app.rooms.size,0);const fresh=await f.connect('d'),next=await f.join(fresh,{passphrase:'灯下落子'});assert.notEqual(next.roomId,original.roomId);
 }finally{await f.close();}
});
test('both explicit leaves release immediately, including before readiness',async()=>{
 for(const started of [false,true]){const f=await fixture();try{const a=await f.connect('a'),b=await f.connect('b');const room=await f.join(a,{passphrase:'灯下落子'});await f.join(b,{invite:room.invite});if(started){await ack(a,'ready',{ready:true});await ack(b,'ready',{ready:true});}assert.ok((await ack(a,'leave')).ok);assert.equal(f.app.rooms.size,1);assert.ok((await ack(b,'leave')).ok);assert.equal(f.app.rooms.size,0);}finally{await f.close();}}
});
test('confirmed browser closure uses a three-minute retention deadline by default',async()=>{
 const f=await fixture();try{const a=await f.connect('a'),b=await f.connect('b'),room=await f.join(a,{passphrase:'灯下落子'});await f.join(b,{invite:room.invite});await f.closed(a);const closed=wait(a,'state',s=>s.players.every(p=>p.closed)&&s.roomExpiresAt);await f.closed(b);const state=await closed;assert.ok(state.roomExpiresAt-state.serverNow>179000);assert.ok(state.roomExpiresAt-state.serverNow<=180000);}finally{await f.close();}
});
test('Han passphrases normalize, remain out of saves, and the stable local access key locates the same room after restart',async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'room-access-'));try{const a=createRoomAccess(dir),first=a.key('1414','灯下落子');assert.equal(createRoomAccess(dir).key('1414','灯下落子'),first);assert.notEqual(a.key('1414','清风明月'),first);assert.notEqual(a.key('1415','灯下落子'),first);assert.equal(normalizeRoomPassphrase(' 灯下落子 '),'灯下落子');for(const invalid of ['','字','hello','房间123','两个 字'])assert.throws(()=>a.key('1414',invalid));assert.equal(readFileSync(path.join(dir,'room-access.key')).length,32);}finally{rmSync(dir,{recursive:true,force:true});}
});
test('private rooms survive a service restart without storing a plaintext passphrase',async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'private-restore-'));let app=createApp({dataDir:dir}),s;
 const listen=()=>new Promise(r=>app.http.listen(0,'127.0.0.1',r));
 async function join(input){s=io('http://127.0.0.1:'+app.http.address().port,{autoConnect:false,reconnection:false});const ready=wait(s,'connect');s.connect();await ready;const state=wait(s,'state');s.emit('join',{code:'1414',token:'a'.repeat(48),name:'a',...input});return state;}
 try{await listen();const before=await join({passphrase:'灯下落子'});s.disconnect();await app.close();assert.ok(!readFileSync(path.join(dir,'rooms.json'),'utf8').includes('灯下落子'));app=createApp({dataDir:dir});await listen();const after=await join({resume:true,roomId:before.roomId});assert.equal(after.roomId,before.roomId);assert.equal(after.invite,before.invite);}finally{s?.disconnect();await app.close();rmSync(dir,{recursive:true,force:true});}
});
