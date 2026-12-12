import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {io} from 'socket.io-client';
import {createApp} from '../server/index.js';
import {avatarColor} from '../src/multi/avatar-color.js';
const ack=(s,event,input={})=>s.timeout(5000).emitWithAck(event,input);
function wait(s,event,pred=()=>true){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{s.off(event,fn);reject(Error(event+' timeout'));},5000);function fn(v){if(pred(v)){clearTimeout(timer);s.off(event,fn);resolve(v);}}s.on(event,fn);});}
const variants=['chess','xiangqi','gomoku','army','jungle'].flatMap(kind=>[{kind,hidden:false},{kind,hidden:true},...(kind==='gomoku'?[]:[{kind,kids:true}])]);

test('online host starts first, only an accepted rematch exchanges sides, and changing a play restores host first for every variant',async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'seat-lifecycle-')),app=createApp({dataDir:dir}),clients=[];
 await new Promise(r=>app.http.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+app.http.address().port;
 async function join(code,name,token,options){const s=io(url,{autoConnect:false,forceNew:true});clients.push(s);s.on('identity',v=>s.color=v.color);s.on('state',v=>s.state=v);const ready=wait(s,'connect');s.connect();await ready;const joined=wait(s,'state');s.emit('join',{code,name,token:token.repeat(48),gameOptions:options,compact:true});await joined;return s;}
 async function request(a,b,kind,accept=true,options){const reply=await ack(a,kind==='game'?'game-request':'request',kind==='game'?options:{kind});assert.equal(reply.ok,true,reply.message);const q=reply.state.pending,epoch=reply.state.createdAt,old=a.color;assert.ok(q);const update=wait(a,'state',v=>accept?v.createdAt>epoch:!v.pending);const answered=await ack(b,'respond',{id:q.id,accept});assert.equal(answered.ok,true,answered.message);await update;if(!accept)assert.equal(a.color,old);return answered.state;}
 try{
  let n=0;for(const options of variants){const code=String(5400+n++),a=await join(code,'房主','a',options),b=await join(code,'好友','b',options),room=app.rooms.get(code);
   assert.equal(a.color,'w');assert.equal(b.color,'b');assert.equal(room.chess.turn(),a.color);assert.equal(a.state.selfColor,'w');
   await request(a,b,'swap',false);await request(a,b,'swap');assert.equal(a.color,'b');assert.equal(b.color,'w');
   await ack(a,'ready',{ready:true});await ack(b,'ready',{ready:true});
   await request(a,b,'restart',false);assert.equal(a.color,'b');
   for(const expected of ['w','b']){await request(a,b,'restart');assert.equal(a.color,expected);assert.equal(b.color,expected==='w'?'b':'w');assert.equal(a.state.selfColor,a.color);assert.equal(b.state.selfColor,b.color);assert.equal(a.state.players.find(p=>p.name==='房主').color,a.color);assert.equal(a.state.players.find(p=>p.name==='好友').color,b.color);assert.equal(room.chess.history().length,0);assert.equal(room.chess.turn(),'w');assert.equal(room.result,null);assert.equal(room.clock.moveTimes.length,0);}
   const kinds={chess:['white','black'],xiangqi:['red','black'],gomoku:['black','white'],army:['red','blue'],jungle:['red','blue']};for(const s of [a,b])assert.equal(avatarColor(options.kind,s.state.selfColor),kinds[options.kind][s.color==='w'?0:1]);
   await request(a,b,'game',false,{kind:options.kind,hidden:!options.hidden});assert.equal(a.color,'b');
   const next=options.kind==='gomoku'?{kind:'gomoku',hidden:!options.hidden}:options.kids?{kind:options.kind,hidden:false}:{kind:options.kind,kids:true};await request(a,b,'game',true,next);assert.equal(a.color,'w');assert.equal(b.color,'b');assert.equal(a.state.selfColor,'w');assert.equal(a.state.started,false);assert.equal(a.state.turn,'w');
   a.disconnect();b.disconnect();
  }
 }finally{clients.forEach(s=>s.disconnect());await app.close();rmSync(dir,{recursive:true,force:true});}
});

test('refresh and server restore retain exchanged seats; a new room starts with its own host first',async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'seat-restore-'));let app=createApp({dataDir:dir});const clients=[];
 async function listen(){await new Promise(r=>app.http.listen(0,'127.0.0.1',r));}
 async function join(token,code='8531'){const s=io('http://127.0.0.1:'+app.http.address().port,{autoConnect:false,forceNew:true});clients.push(s);s.on('identity',v=>s.color=v.color);const connected=wait(s,'connect');s.connect();await connected;const joined=wait(s,'state');s.emit('join',{code,name:token,token:token.repeat(48)});const state=await joined;return {s,state};}
 try{await listen();let {s:a}=await join('a'),{s:b}=await join('b');const q=await ack(a,'request',{kind:'swap'});await ack(b,'respond',{id:q.state.pending.id,accept:true});assert.equal(b.color,'w');a.disconnect();b.disconnect();await app.close();app=createApp({dataDir:dir});await listen();const restored=await join('a');assert.equal(restored.s.color,'b');assert.equal(restored.state.selfColor,'b');const fresh=await join('a','8532');assert.equal(fresh.s.color,'w');assert.equal(fresh.state.turn,'w');
 }finally{clients.forEach(s=>s.disconnect());await app.close();rmSync(dir,{recursive:true,force:true});}
});
