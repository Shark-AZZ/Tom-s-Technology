import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {io} from 'socket.io-client';
import {createApp} from '../server/index.js';
import {avatarPresence} from '../src/multi/avatar-presence.js';
const wait=(socket,predicate)=>new Promise((resolve,reject)=>{
 const timeout=setTimeout(()=>{socket.off('state',receive);reject(Error('presence timeout'));},5000);
 function receive(value){if(!predicate(value))return;clearTimeout(timeout);socket.off('state',receive);resolve(value);}
 socket.on('state',receive);
});
test('background, return, close and reconnect publish correct presence without releasing the room',async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'night-presence-')),app=createApp({dataDir:dir}),clients=[];
 await new Promise(resolve=>app.http.listen(0,'127.0.0.1',resolve));
 try{
  const url='http://127.0.0.1:'+app.http.address().port;
  async function join(token,visible=true){
   const s=io(url,{autoConnect:false,forceNew:true});clients.push(s);
   const state=wait(s,v=>v.players.some(p=>p.name===token));
   s.on('connect',()=>s.emit('join',{code:'7635',token:token.repeat(48),name:token,visible}));
   s.connect();await state;return s;
  }
  const a=await join('a'),b=await join('b',false);
  let next=wait(a,v=>v.players.find(p=>p.color==='b')?.away===false);
  assert.equal((await b.timeout(5000).emitWithAck('presence',{visible:true})).ok,true);await next;
  next=wait(a,v=>v.players.find(p=>p.color==='b')?.away===true);
  await b.timeout(5000).emitWithAck('presence',{visible:false});
  const hidden=await next,player=hidden.players.find(p=>p.color==='b');
  assert.equal(player.online,true);assert.equal(avatarPresence({mode:'online',self:'w',side:'b',players:hidden.players,now:Date.now()+600000}),'away');
  next=wait(a,v=>v.players.find(p=>p.color==='b')?.online===false);b.disconnect();
  const closed=await next,since=closed.players.find(p=>p.color==='b').offlineSince;
  assert.equal(avatarPresence({mode:'online',self:'w',side:'b',players:closed.players,now:since+14999}),'away');
  assert.equal(avatarPresence({mode:'online',self:'w',side:'b',players:closed.players,now:since+15000}),'away');
  const marked=wait(a,v=>v.players.find(p=>p.color==='b')?.closed);
  await fetch(url+'/presence-close',{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify({code:'7635',token:'b'.repeat(48),sid:app.rooms.get('7635').players.find(p=>p.color==='b').lastSid})});
  const markedState=await marked;assert.equal(avatarPresence({mode:'online',self:'w',side:'b',players:markedState.players}),'offline');
  assert.equal(app.rooms.size,1);
  next=wait(a,v=>v.players.find(p=>p.color==='b')?.online===true&&!v.players.find(p=>p.color==='b').away);
  const reopened=await join('b');await next;
  const oldSid=closed.players.find(p=>p.color==='b');
  await fetch(url+'/presence-close',{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify({code:'7635',token:'b'.repeat(48),sid:'obsolete-socket'})});
  assert.equal(app.rooms.get('7635').players.find(p=>p.color==='b').closed,false);
  const left=wait(a,v=>v.departedSide==='b');await reopened.timeout(5000).emitWithAck('leave',{});assert.equal((await left).departedSide,'b');
 }finally{for(const s of clients)s.disconnect();await app.close();rmSync(dir,{recursive:true,force:true});}
});
