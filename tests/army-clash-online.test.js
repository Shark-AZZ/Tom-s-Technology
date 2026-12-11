import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';
import {io} from 'socket.io-client';import {createApp} from '../server/index.js';
import {createGame} from '../shared/games/index.js';import {armyClash} from '../shared/games/army-clash.js';
import {clashOverlay} from '../src/multi/clash.js';import {piece,locate} from '../shared/games/common.js';
import {projectResponse,createOnlineState} from '../src/online-state.js';
const wait=(s,event,pred=()=>true)=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>{s.off(event,fn);reject(Error(event+' timeout'));},6000);function fn(v){if(!pred(v))return;clearTimeout(timer);s.off(event,fn);resolve(v);}s.on(event,fn);});
const ack=(s,e,v={})=>new Promise(resolve=>s.emit(e,v,resolve));
function fixture(g){g.phase='play';g.grid.fill(null);for(const [sq,color,type] of [['a6','w','k'],['a7','b','l'],['b1','w','f'],['b12','b','f'],['e10','b','e']])g.grid[locate(g,sq)]=piece(color,type);g.initial=g.raw();}

test('PK disclosure is limited to dark army collisions, expires after two seconds and stays separate from board projection',()=>{
 const g=createGame({kind:'army'});fixture(g);const move={from:'a6',to:'a7'};
 assert.equal(armyClash(g,move),null);const value=armyClash(g,move,{enabled:true,now:100,id:'one'});
 assert.deepEqual(value.pieces,[{color:'w',type:'k'},{color:'b',type:'l'}]);assert.equal(value.expiresAt,2100);
 assert.match(clashOverlay(value,{now:200}),/司令/);assert.equal(clashOverlay(value,{now:2100}),'');
 assert.equal(g.view('w').grid[locate(g,'a7')].type,'?');
 for(const flag of ['hidden','open','kids']){g[flag]=true;assert.equal(armyClash(g,move,{enabled:true}),null);g[flag]=false;}
});

test('online PK requires opponent consent; temporary ranks do not leak into snapshots; resignation and draw reveal all past plies',async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'army-pk-')),app=createApp({dataDir:dir}),sockets=[];
 await new Promise(r=>app.http.listen(0,'127.0.0.1',r));
 try{
  for(const name of ['first','second']){const s=io('http://127.0.0.1:'+app.http.address().port,{autoConnect:false,forceNew:true});sockets.push(s);s.on('identity',v=>s.color=v.color);s.on('state',v=>s.state=v);s.connect();await wait(s,'connect');const joined=wait(s,'state');s.emit('join',{code:'4168',token:(name==='first'?'a':'b').repeat(48),name,compact:true,gameOptions:{kind:'army',open:true}});await joined;}
  const [first,second]=sockets,room=app.rooms.get('4168'),a=sockets.find(s=>s.color==='w'),b=sockets.find(s=>s.color==='b');
  assert.equal(room.chess.open,undefined);assert.equal(first.state.view.grid.filter(p=>p?.type==='?').length,25);
  const ask=async enabled=>{const pending=wait(second,'state',v=>v.pending?.kind==='pk');assert.ok((await ack(first,'request',{kind:'pk',enabled})).ok);return (await pending).pending;};
  let q=await ask(true);assert.ok(!(await ack(first,'respond',{id:q.id,accept:true})).ok);assert.equal(!!room.pkReveal,false);
  assert.ok((await ack(second,'respond',{id:q.id,accept:false})).ok);assert.equal(!!room.pkReveal,false);
  q=await ask(true);const accepted=wait(first,'state',v=>v.pkReveal&&!v.pending);await ack(second,'respond',{id:q.id,accept:true});const agreed=await accepted;assert.ok(projectResponse({...agreed,pending:q,pkReveal:false},q,true,second.color).pkReveal);
  fixture(room.chess);await ack(a,'ready',{ready:true});await ack(b,'ready',{ready:true});
  const events=sockets.map(s=>wait(s,'clash')),moved=await ack(a,'move',{from:'a6',to:'a7',expectedFen:a.state.fen});assert.ok(moved.ok,moved.message);
  for(const value of await Promise.all(events))assert.deepEqual(value.pieces.map(p=>p.type),['k','l']);
  assert.equal(moved.state.view.grid[locate(room.chess,'e10')].type,'?');
  const synced=wait(b,'state');b.emit('sync');await synced;assert.equal(b.state.history[0].piece,undefined);assert.match(b.state.history[0].san,/^暗棋/);
  const end=wait(a,'state',v=>!!v.result&&Array.isArray(v.views));await ack(b,'resign');const ended=await end;
  assert.equal(ended.views.length,2);assert.ok(ended.views.every(v=>v.grid.filter(Boolean).every(p=>p.type!=='?')));assert.equal(ended.history[0].piece,'k');assert.equal(ended.history[0].captured,'l');
  const store=createOnlineState();store.receive({...ended,result:null,views:ended.views.map(v=>({...v,grid:v.grid.map(p=>p?{...p,type:'?'}:null)})),revision:ended.revision-1});store.receive(ended);assert.equal(store.value.views[0].grid[locate(room.chess,'a7')].type,'l');
  const restart=wait(b,'state',v=>v.pending?.kind==='restart');await ack(a,'request',{kind:'restart'});const rq=(await restart).pending;await ack(b,'respond',{id:rq.id,accept:true});assert.equal(room.pkReveal,false);
  await ack(a,'setup');await ack(b,'setup');
  const pendingDraw=wait(b,'state',v=>v.pending?.kind==='draw');await ack(a,'request',{kind:'draw'});q=(await pendingDraw).pending;
  const drawn=wait(a,'state',v=>!!v.result&&Array.isArray(v.views));await ack(b,'respond',{id:q.id,accept:true});assert.ok((await drawn).views[0].grid.filter(Boolean).every(p=>p.type!=='?'));
 }finally{sockets.forEach(s=>s.disconnect());await app.close();rmSync(dir,{recursive:true,force:true});}
});
