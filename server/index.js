import express from 'express';
import {createServer} from 'node:http';
import {Server} from 'socket.io';
import {Chess} from 'chess.js';
import {randomBytes} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {outcome,claimable,undoCount} from './game.js';
import {initClock,advanceClock,syncClock,recordTime,rewindClock} from './clock.js';
import {makeMessage} from './messages.js';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export function createApp({dataDir=process.env.DATA_DIR||path.join(root,'data'),roomRetentionMs=60000}={}) {
 const app=express(),http=createServer(app),origins=process.env.ALLOWED_ORIGINS?.split(',').map(s=>s.trim());
 const io=new Server(http,{cors:{origin:origins||false},maxHttpBufferSize:8192});
 const rooms=new Map(),vacancies=new Map();let closing=false;fs.mkdirSync(dataDir,{recursive:true});const db=path.join(dataDir,'rooms.json');
 try{for(const r of JSON.parse(fs.readFileSync(db,'utf8'))){if(r.vacantSince&&Date.now()-r.vacantSince>=roomRetentionMs)continue;const chess=new Chess();for(const m of r.moves)chess.move(m);const restored={...r,chess,players:r.players.map(p=>({...p,sid:null}))};initClock(restored).runningSince=null;restored.vacantSince??=Date.now();rooms.set(r.code,restored);}}catch(e){if(e.code!=='ENOENT')console.error('无法读取存档',e.message);}
 function save(){const rows=[...rooms.values()].map(({chess,...r})=>({...r,moves:chess.history({verbose:true}).map(m=>({from:m.from,to:m.to,...(m.promotion?{promotion:m.promotion}:{})}))}));fs.writeFileSync(db+'.tmp',JSON.stringify(rows));fs.renameSync(db+'.tmp',db);}
 function trackVacancy(r){if(closing||rooms.get(r.code)!==r)return;if(r.players.some(p=>p.sid)){r.vacantSince=null;clearTimeout(vacancies.get(r.code));vacancies.delete(r.code);return;}r.vacantSince??=Date.now();if(vacancies.has(r.code))return;const timer=setTimeout(()=>{vacancies.delete(r.code);if(rooms.get(r.code)===r&&!r.players.some(p=>p.sid)&&Date.now()-r.vacantSince>=roomRetentionMs){rooms.delete(r.code);save();}},Math.max(0,roomRetentionMs-(Date.now()-r.vacantSince)));timer.unref();vacancies.set(r.code,timer);}
 for(const room of rooms.values())trackVacancy(room);
 function snapshot(r){return {messages:r.messages||[],serverNow:Date.now(),clock:r.clock,code:r.code,players:r.players.map(({color,name,ready,help,sid,rematch})=>({color,name,ready,help,rematch:!!rematch,online:!!sid})),started:r.started,assist:!r.players.every(p=>!p.help),fen:r.chess.fen(),history:r.chess.history({verbose:true}),check:r.chess.isCheck(),turn:r.chess.turn(),result:r.result,pending:r.pending,claimable:claimable(r.chess)};}
 function publish(r){syncClock(r);r.updated=Date.now();trackVacancy(r);save();io.to(r.code).emit('state',snapshot(r));}
 app.get('/health',(_,res)=>res.json({ok:true,connections:io.engine.clientsCount,onlinePlayers:[...rooms.values()].reduce((n,r)=>n+r.players.filter(p=>p.sid).length,0),rooms:rooms.size}));app.use(express.static(path.join(root,'dist')));
 io.on('connection',socket=>{
  let joined=null;let count=0;let since=Date.now();
  const fail=msg=>socket.emit('notice',msg);
  socket.use((packet,next)=>{if(Date.now()-since>10000){count=0;since=Date.now();}if(++count>80)return next(new Error('操作过于频繁'));next();});
  socket.on('join',(input={})=>{
   if(joined)return fail('你已经在房间中');const {code,token}=input;
   if(!/^\d{4}$/.test(code)||typeof token!=='string'||!/^[a-f0-9]{32,80}$/.test(token))return fail('请输入四位数字房间码');
   let r=rooms.get(code);if(r?.vacantSince&&Date.now()-r.vacantSince>=roomRetentionMs&&!r.players.some(p=>p.sid)){clearTimeout(vacancies.get(code));vacancies.delete(code);rooms.delete(code);r=null;}if(!r){if(rooms.size>=1000)return fail('房间已满，请稍后重试');r={code,players:[],chess:new Chess(),started:false,result:null,pending:null,updated:Date.now()};rooms.set(code,r);}
   let p=r.players.find(p=>p.token===token);if(!p&&r.vacantSince&&!r.players.some(p=>p.sid)){socket.emit('reserved',{code,expiresAt:r.vacantSince+roomRetentionMs,serverNow:Date.now()});return;}
   if(p?.sid && p.sid!==socket.id)return fail('此身份已在其他页面连接');
   if(!p){if(r.players.length>=2)return fail('房间已满，请换一个四位码');const color=r.players.length?(r.players[0].color==='w'?'b':'w'):(randomBytes(1)[0]%2?'w':'b');p={token,color,name:String(input.name||'棋友').trim().slice(0,16)||'棋友',ready:false,help:input.help!==false};r.players.push(p);}
   p.sid=socket.id;joined={r,p};socket.join(code);socket.emit('identity',{color:p.color});publish(r);
  });
  function active(){if(!joined)return false;const {r}=joined;if(!r.started||r.result){fail('当前不能操作');return false;}if(r.players.some(p=>!p.sid)){fail('等待对方重新连接');return false;}return true;}
  socket.on('rematch',()=>{if(!joined)return;const {r,p}=joined;if(!r.result)return;if(r.players.length!==2||r.players.some(p=>!p.sid))return fail('等待对方在线后再来一局');p.rematch=true;if(r.players.length===2&&r.players.every(p=>p.rematch&&p.sid)){r.chess.reset();r.clock=null;r.result=null;r.pending=null;r.started=false;r.players.forEach(p=>{p.ready=false;p.rematch=false;});}publish(r);});
  socket.on('chat',(input={},ack)=>{if(!joined)return;if(!joined.r.players.some(p=>p!==joined.p&&p.sid)){if(typeof ack==='function')ack({ok:false,message:'对方不在线，消息未发送'});return;}try{const {r,p}=joined;r.messages??=[];const message=makeMessage(input,p.color,r.messages);if(!r.messages.some(m=>m.id===message.id&&m.from===p.color))r.messages.push(message);r.messages=r.messages.slice(-60);save();io.to(r.code).emit('chat',message);if(typeof ack==='function')ack({ok:true,message});}catch(e){if(typeof ack==='function')ack({ok:false,message:e.message});}});
  socket.on('sync',()=>{if(joined)publish(joined.r);});
  socket.on('ready',(v={})=>{if(!joined)return;const {r,p}=joined;if(r.started)return;p.help=v.help!==false;p.ready=!!v.ready;if(r.players.length===2&&r.players.every(p=>p.ready))r.started=true;publish(r);});
  socket.on('move',(m={},ack)=>{const reject=message=>{fail(message);if(typeof ack==='function')ack({ok:false,message,state:joined?snapshot(joined.r):null});};if(!active()){if(typeof ack==='function')ack({ok:false,message:'当前不能落子',state:joined?snapshot(joined.r):null});return;}const {r,p}=joined;if(r.pending)return reject('请先处理当前申请');if(r.chess.turn()!==p.color)return reject('请等待对方落子');if(m.expectedFen&&m.expectedFen!==r.chess.fen())return reject('局面已更新，请重新落子');try{advanceClock(r);r.chess.move({from:m.from,to:m.to,promotion:m.promotion});recordTime(r);r.result=outcome(r.chess);publish(r);if(typeof ack==='function')ack({ok:true,state:snapshot(r)});}catch{reject(r.chess.isCheck()?'当前被将军，必须先解将':'这一步不符合国际象棋规则');}});
  socket.on('request',(kind)=>{if(!active())return;const {r,p}=joined;if(r.pending)return fail('已有申请等待处理');if(!['undo','draw'].includes(kind))return;if(kind==='undo'&&!undoCount(r.chess,p.color))return fail('你还没有可以撤回的落子');r.pending={id:randomBytes(8).toString('hex'),kind,from:p.color,count:kind==='undo'?undoCount(r.chess,p.color):0};publish(r);});
  socket.on('respond',(v={})=>{if(!active())return;const {r,p}=joined;const q=r.pending;if(!q||q.from===p.color||q.id!==v.id)return;if(v.accept){if(q.kind==='draw')r.result={text:'和棋 · 双方同意',winner:null};else {for(let i=0;i<q.count;i++)r.chess.undo();rewindClock(r);}}r.pending=null;publish(r);io.to(r.code).emit('notice',v.accept?'对方已同意申请':'对方拒绝了申请');});
  socket.on('cancelRequest',()=>{if(!joined)return;const {r,p}=joined;if(r.pending?.from===p.color){r.pending=null;publish(r);}});
  socket.on('claim',()=>{if(!active())return;const {r,p}=joined;if(r.pending)return fail('请先处理申请');if(p.color!==r.chess.turn()||!claimable(r.chess))return fail('当前不满足三次重复或五十回合申和条件');r.result={text:'和棋 · 规则申和',winner:null};publish(r);});
  socket.on('resign',()=>{if(!active())return;const {r,p}=joined;r.result={text:`${p.color==='w'?'黑':'白'}方获胜 · 对方认输`,winner:p.color==='w'?'b':'w'};r.pending=null;publish(r);});
  socket.on('leave',()=>{if(!joined)return;const {r,p}=joined;if(r.started&&!r.result){r.result={text:`${p.color==='w'?'黑':'白'}方获胜 · 对方离开`,winner:p.color==='w'?'b':'w'};r.pending=null;}socket.leave(r.code);p.sid=null;if(!r.started)r.players=r.players.filter(x=>x!==p);joined=null;if(!r.players.length)rooms.delete(r.code);publish(r);socket.emit('left');});
  socket.on('disconnect',()=>{if(!joined)return;const {r,p}=joined;p.sid=null;if(!r.started)p.ready=false;publish(r);});
 });
 const cleanup=setInterval(()=>{for(const r of rooms.values())trackVacancy(r);},roomRetentionMs);cleanup.unref();
 return {http,io,rooms,close:async()=>{closing=true;clearInterval(cleanup);for(const timer of vacancies.values())clearTimeout(timer);await new Promise(resolve=>io.close(resolve));}};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){const {http}=createApp();http.listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log(`夜棋已启动 http://localhost:${process.env.PORT||3000}`));}
