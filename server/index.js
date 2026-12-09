import express from 'express';
import {createServer} from 'node:http';
import {Server} from 'socket.io';
import {Chess} from 'chess.js';
import {randomBytes} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {outcome,claimable,undoCount} from './game.js';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export function createApp({dataDir=process.env.DATA_DIR||path.join(root,'data')}={}) {
 const app=express(),http=createServer(app),origins=process.env.ALLOWED_ORIGINS?.split(',').map(s=>s.trim());
 const io=new Server(http,{cors:{origin:origins||false},maxHttpBufferSize:8192});
 const rooms=new Map();fs.mkdirSync(dataDir,{recursive:true});const db=path.join(dataDir,'rooms.json');
 try{for(const r of JSON.parse(fs.readFileSync(db,'utf8'))){if(Date.now()-r.updated>86400000)continue;const chess=new Chess();for(const m of r.moves)chess.move(m);rooms.set(r.code,{...r,chess,players:r.players.map(p=>({...p,sid:null}))});}}catch(e){if(e.code!=='ENOENT')console.error('无法读取存档',e.message);}
 function save(){const rows=[...rooms.values()].map(({chess,...r})=>({...r,moves:chess.history({verbose:true}).map(m=>({from:m.from,to:m.to,...(m.promotion?{promotion:m.promotion}:{})}))}));fs.writeFileSync(db+'.tmp',JSON.stringify(rows));fs.renameSync(db+'.tmp',db);}
 function snapshot(r){return {code:r.code,players:r.players.map(({color,name,ready,help,sid})=>({color,name,ready,help,online:!!sid})),started:r.started,assist:!r.players.every(p=>!p.help),fen:r.chess.fen(),history:r.chess.history({verbose:true}),check:r.chess.isCheck(),turn:r.chess.turn(),result:r.result,pending:r.pending,claimable:claimable(r.chess)};}
 function publish(r){r.updated=Date.now();save();io.to(r.code).emit('state',snapshot(r));}
 app.get('/health',(_,res)=>res.json({ok:true}));app.use(express.static(path.join(root,'dist')));
 io.on('connection',socket=>{
  let joined=null;let count=0;let since=Date.now();
  const fail=msg=>socket.emit('notice',msg);
  socket.use((packet,next)=>{if(Date.now()-since>10000){count=0;since=Date.now();}if(++count>80)return next(new Error('操作过于频繁'));next();});
  socket.on('join',(input={})=>{
   if(joined)return fail('你已经在房间中');const {code,token}=input;
   if(!/^\d{4}$/.test(code)||typeof token!=='string'||!/^[a-f0-9]{32,80}$/.test(token))return fail('请输入四位数字房间码');
   let r=rooms.get(code);if(!r){if(rooms.size>=1000)return fail('房间已满，请稍后重试');r={code,players:[],chess:new Chess(),started:false,result:null,pending:null,updated:Date.now()};rooms.set(code,r);}
   let p=r.players.find(p=>p.token===token);
   if(p?.sid && p.sid!==socket.id)return fail('此身份已在其他页面连接');
   if(!p){if(r.players.length>=2)return fail('房间已满，请换一个四位码');const color=r.players.length?(r.players[0].color==='w'?'b':'w'):(randomBytes(1)[0]%2?'w':'b');p={token,color,name:String(input.name||'棋友').trim().slice(0,16)||'棋友',ready:false,help:input.help!==false};r.players.push(p);}
   p.sid=socket.id;joined={r,p};socket.join(code);socket.emit('identity',{color:p.color});publish(r);
  });
  function active(){if(!joined)return false;const {r}=joined;if(!r.started||r.result){fail('当前不能操作');return false;}if(r.players.some(p=>!p.sid)){fail('等待对方重新连接');return false;}return true;}
  socket.on('ready',(v={})=>{if(!joined)return;const {r,p}=joined;if(r.started)return;p.help=v.help!==false;p.ready=!!v.ready;if(r.players.length===2&&r.players.every(p=>p.ready))r.started=true;publish(r);});
  socket.on('move',(m={})=>{if(!active())return;const {r,p}=joined;if(r.pending)return fail('请先处理当前申请');if(r.chess.turn()!==p.color)return fail('请等待对方落子');try{r.chess.move({from:m.from,to:m.to,promotion:m.promotion});r.result=outcome(r.chess);publish(r);}catch{fail(r.chess.isCheck()?'当前被将军，必须先解将':'这一步不符合国际象棋规则');}});
  socket.on('request',(kind)=>{if(!active())return;const {r,p}=joined;if(r.pending)return fail('已有申请等待处理');if(!['undo','draw'].includes(kind))return;if(kind==='undo'&&!undoCount(r.chess,p.color))return fail('你还没有可以撤回的落子');r.pending={id:randomBytes(8).toString('hex'),kind,from:p.color,count:kind==='undo'?undoCount(r.chess,p.color):0};publish(r);});
  socket.on('respond',(v={})=>{if(!active())return;const {r,p}=joined;const q=r.pending;if(!q||q.from===p.color||q.id!==v.id)return;if(v.accept){if(q.kind==='draw')r.result={text:'和棋 · 双方同意',winner:null};else for(let i=0;i<q.count;i++)r.chess.undo();}r.pending=null;publish(r);io.to(r.code).emit('notice',v.accept?'对方已同意申请':'对方拒绝了申请');});
  socket.on('cancelRequest',()=>{if(!joined)return;const {r,p}=joined;if(r.pending?.from===p.color){r.pending=null;publish(r);}});
  socket.on('claim',()=>{if(!active())return;const {r,p}=joined;if(r.pending)return fail('请先处理申请');if(p.color!==r.chess.turn()||!claimable(r.chess))return fail('当前不满足三次重复或五十回合申和条件');r.result={text:'和棋 · 规则申和',winner:null};publish(r);});
  socket.on('resign',()=>{if(!active())return;const {r,p}=joined;r.result={text:`${p.color==='w'?'黑':'白'}方获胜 · 对方认输`,winner:p.color==='w'?'b':'w'};r.pending=null;publish(r);});
  socket.on('leave',()=>{if(!joined)return;const {r,p}=joined;if(r.started&&!r.result){r.result={text:`${p.color==='w'?'黑':'白'}方获胜 · 对方离开`,winner:p.color==='w'?'b':'w'};r.pending=null;}socket.leave(r.code);p.sid=null;if(!r.started)r.players=r.players.filter(x=>x!==p);joined=null;if(!r.players.length)rooms.delete(r.code);publish(r);socket.emit('left');});
  socket.on('disconnect',()=>{if(!joined)return;const {r,p}=joined;p.sid=null;if(!r.started)p.ready=false;publish(r);});
 });
 const cleanup=setInterval(()=>{for(const [code,r]of rooms)if(!r.players.some(p=>p.sid)&&Date.now()-r.updated>86400000)rooms.delete(code);save();},3600000);cleanup.unref();
 return {http,io,rooms,close:async()=>{clearInterval(cleanup);await new Promise(resolve=>io.close(resolve));}};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){const {http}=createApp();http.listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log(`夜棋已启动 http://localhost:${process.env.PORT||3000}`));}
