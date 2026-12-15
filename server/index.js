import {expireRoomTurn} from '../shared/turn-limit.js';
import {createRoomAccess,allRoomPlayersClosed} from './room-access.js';
import {sameAction} from '../shared/games/common.js';
import {maximumBudget} from '../shared/games/think-budget.js';
import {compactGame,restoreGame,CompactLayoutLedger} from '../shared/session-store.js';
import {preparedPosition} from './prepared-position.js';
import express from 'express';
import {createServer} from 'node:http';
import {Server} from 'socket.io';
import {Chess} from 'chess.js';
import {randomBytes,createHash} from 'node:crypto';
import {progressLines} from '../shared/games/progress.js';
import {explainMove} from './commentary.js';
import {armyClash} from '../shared/games/army-clash.js';
import {createGame} from '../shared/games/index.js';
import {setFormation} from '../shared/games/army.js';
import {settingsForMode,boardSpec} from '../shared/games/catalog.js';
import {analyzeMultiNode} from './multi-ai-node.js';
import {externalGameAi} from '../shared/games/api.js';
import {rulesFor} from '../shared/games/rules.js';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {concessionResult} from './result.js';
import {outcome,claimable,undoCount} from './game.js';
import {initClock,advanceClock,syncClock,recordTime,rewindClock} from './clock.js';
import {makeMessage} from './messages.js';
import {playerName} from './players.js';
import {swapPlayers,defaultPlayerSides} from './swap.js';
import {swapHintSides,hintState,requestHints,grantHints,rejectHints,lockHints,canUseHint,spendHint} from './hints.js';
import {analyzeNode} from './stockfish-node.js';
import {moveFromUci,strongestLevel} from './ai-profiles.js';
import {explainHint} from './commentary.js';
import {aiSettings,chooseAi} from './ai.js';
const gameSettings=input=>settingsForMode(input,'online');
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export function createApp({dataDir=process.env.DATA_DIR||path.join(root,'data'),roomRetentionMs=180000}={}) {
 const app=express(),http=createServer(app),origins=process.env.ALLOWED_ORIGINS?.split(',').map(s=>s.trim());
 http.on('connection',socket=>socket.setNoDelay(true));
 const io=new Server(http,{cors:{origin:origins||false},maxHttpBufferSize:131072});
 const rooms=new Map(),vacancies=new Map(),creationRate=new Map();let closing=false,aiInFlight=0;fs.mkdirSync(dataDir,{recursive:true});const access=createRoomAccess(dataDir),db=path.join(dataDir,'rooms.json');const shuffleFile=path.join(dataDir,'shuffle-ledger.json');let used=new CompactLayoutLedger();try{used=new CompactLayoutLedger(JSON.parse(fs.readFileSync(shuffleFile,'utf8')));}catch{}
 const newGame=(options={},saved)=>createGame({...options,used},saved);
 function publicFen(r){return r.chess.kind&&r.chess.outcome?createHash('sha256').update(r.chess.fen()).digest('hex'):r.chess.fen();}
 try{for(const r of JSON.parse(fs.readFileSync(db,'utf8'))){if(r.vacantSince&&allRoomPlayersClosed(r)&&Date.now()-r.vacantSince>=roomRetentionMs)continue;const chess=r.gameSave?newGame(r.gameOptions,restoreGame(r.gameSave)):newGame();if(!r.gameSave)for(const m of r.moves)chess.move(m);const restored={...r,chess,players:r.players.map(p=>({...p,sid:null,offlineSince:p.offlineSince||Date.now()}))};restored.createdAt??=restored.updated||Date.now();initClock(restored);advanceClock(restored);syncClock(restored);restored.vacantSince??=Date.now();access.initialize(restored);rooms.set(restored.roomKey,restored);}}catch(e){if(e.code!=='ENOENT')console.error('无法读取存档',e.message);}
 let saveTimer=null,writing=null,saveDirty=false;
 function save(){saveDirty=true;if(!closing&&!saveTimer&&!writing){saveTimer=setTimeout(()=>{saveTimer=null;void flushSave();},120);saveTimer.unref();}}
 async function flushSave(){
  clearTimeout(saveTimer);saveTimer=null;if(writing){await writing;if(saveDirty)return flushSave();return;}if(!saveDirty)return;saveDirty=false;
  const rows=[...rooms.values()].map(({chess,...r})=>({...r,gameOptions:{kind:chess.kind||'chess',hidden:!!chess.hidden,...(chess.kids?{kids:true}:{})},gameSave:compactGame(chess),moves:chess.history({verbose:true})}));
  const content=JSON.stringify(rows),layouts=JSON.stringify([...used]);
  writing=(async()=>{try{await fs.promises.writeFile(db+'.tmp',content);await fs.promises.rename(db+'.tmp',db);await fs.promises.writeFile(shuffleFile,layouts);}catch(e){console.error('无法写入存档',e.message);}})();
  await writing;writing=null;if(saveDirty&&!closing)save();
 }
 function releaseRoom(r){
  if(rooms.get(r.roomKey)!==r)return;rooms.delete(r.roomKey);clearTimeout(vacancies.get(r.roomKey));vacancies.delete(r.roomKey);
  for(const p of r.players){const target=p.sid&&io.sockets.sockets.get(p.sid);p.sid=null;if(target){target.emit('room-expired',{code:r.code,roomId:r.roomId});target.leave(r.roomKey);target.disconnect(true);}}save();
 }
 function trackVacancy(r){
  if(closing||rooms.get(r.roomKey)!==r)return;
  if(!allRoomPlayersClosed(r)){r.vacantSince=null;clearTimeout(vacancies.get(r.roomKey));vacancies.delete(r.roomKey);return;}
  r.vacantSince??=Date.now();if(vacancies.has(r.roomKey))return;
  const timer=setTimeout(()=>{vacancies.delete(r.roomKey);if(rooms.get(r.roomKey)===r&&allRoomPlayersClosed(r)){if(Date.now()-r.vacantSince>=roomRetentionMs)releaseRoom(r);else trackVacancy(r);}},Math.max(0,roomRetentionMs-(Date.now()-r.vacantSince)));timer.unref();vacancies.set(r.roomKey,timer);
 }
 for(const room of rooms.values())trackVacancy(room);
 function snapshot(r,viewer){const view=r.chess.view?.(viewer,undefined,{reveal:!!r.result}),member=r.players.find(p=>p.color===viewer),reviewKey=r.createdAt+'|'+viewer+'|'+r.chess.kind+'|'+!!r.result,fullReview=!member?.compact||member.reviewKey!==reviewKey;if(member?.compact)member.reviewKey=reviewKey;return {roomId:r.roomId,privateRoom:r.roomKey!==r.code,invite:r.invite,roomExpiresAt:r.vacantSince?r.vacantSince+roomRetentionMs:null,departedSide:r.lastDeparture||null,selfColor:viewer,prepared:preparedPosition(r,member),gameOptions:{kind:r.chess.kind||'chess',hidden:!!r.chess.hidden,...(r.chess.kids?{kids:true}:{})},view,legal:r.chess.moves({verbose:true}).map(({from,to,kind,promotion})=>({from,to,kind,promotion})),views:r.chess.outcome&&fullReview?Array.from({length:r.chess.history().length+1},(_,ply)=>r.chess.view(viewer,ply,{reveal:!!r.result})):null,createdAt:r.createdAt,endedAt:r.endedAt||null,revision:r.revision||0,hints:hintState(r),messages:r.messages||[],serverNow:Date.now(),clock:r.clock,code:r.code,players:r.players.map(({color,name,ready,help,sid,rematch,offlineSince,departed,visible,closed})=>({color,name,ready,help,rematch:!!rematch,online:!!sid&&!closed,closed:!!closed,away:!!sid&&visible===false,offlineSince:sid?null:offlineSince||null,departed:!!departed})),started:r.started,pkReveal:!!r.pkReveal,assist:r.assist!==false,fen:publicFen(r),history:view?.history||r.chess.history({verbose:true}),check:r.chess.isCheck(),turn:r.chess.turn(),result:r.result,pending:r.pending,claimable:claimable(r.chess)};}
 function publish(r,{first,ack}={}){r.createdAt??=Date.now();expireRoomTurn(r);if(r.result)r.endedAt??=Date.now();else r.endedAt=null;r.revision=(r.revision||0)+1;syncClock(r,r.result?.reason==='超时（5分钟未落子）'?r.endedAt:undefined);r.updated=Date.now();trackVacancy(r);const players=first?[first,...r.players.filter(p=>p!==first)]:r.players;for(const p of players)if(p.sid){const state=snapshot(r,p.color);io.to(p.sid).emit('state',state);if(p===first&&typeof ack==='function')ack(p.fastAck?{ok:true}:{ok:true,state:{...state,views:null}});}save();}
 app.get('/health',(_,res)=>res.json({ok:true,service:'night-chess',version:1,connections:io.engine.clientsCount,onlinePlayers:[...rooms.values()].reduce((n,r)=>n+r.players.filter(p=>p.sid&&!p.closed&&!p.departed).length,0),rooms:rooms.size}));app.use(express.static(path.join(root,'dist')));
 app.post('/presence-close',express.text({type:'text/plain',limit:'2kb'}),(req,res)=>{
  try{const input=JSON.parse(req.body),r=input.roomId?access.identity(rooms,input.roomId):[...rooms.values()].find(r=>r.code===input.code&&r.players.some(p=>p.token===input.token&&(p.sid===input.sid||p.lastSid===input.sid))),p=r?.players.find(p=>p.token===input.token);
   if(p&&!p.departed&&typeof input.sid==='string'&&(p.sid===input.sid||!p.sid&&p.lastSid===input.sid)){p.closed=true;p.visible=false;p.offlineSince??=Date.now();publish(r);}
  }catch{}res.sendStatus(204);
 });
 io.on('connection',socket=>{
  socket.emit('server-info',{service:'night-chess',version:1,capabilities:['multi-games','private-rooms-v1']});
  let joined=null;let count=0;let since=Date.now();
  const fail=msg=>socket.emit('notice',msg);
  socket.use((packet,next)=>{if(Date.now()-since>10000){count=0;since=Date.now();}if(++count>80)return next(new Error('操作过于频繁'));next();});
  socket.on('join',(input={})=>{
   if(joined)return fail('你已经在房间中');const {code,token}=input;
   if(!/^\d{4}$/.test(code)||typeof token!=='string'||!/^[a-f0-9]{32,80}$/.test(token))return fail('请输入四位数字房间码');
   let roomKey,r;
   try{
    if(input.resume){r=input.roomId?access.identity(rooms,input.roomId):rooms.get(code);if(!r||!r.players.some(p=>p.token===token)){socket.emit('room-expired',{code});return;}}
    else if(input.invite){r=access.invitation(rooms,input.invite);if(!r||r.code!==code){socket.emit('room-expired',{code});return;}}
    else{roomKey=access.key(code,input.passphrase);r=rooms.get(roomKey);}
   }catch(e){return fail(e.message);}
   if(r?.vacantSince&&allRoomPlayersClosed(r)&&Date.now()-r.vacantSince>=roomRetentionMs){releaseRoom(r);if(input.resume||input.invite){socket.emit('room-expired',{code});return;}r=null;}
   if(!r){const address=socket.handshake.address||'unknown',now=Date.now();let rate=creationRate.get(address);if(!rate||now-rate.at>=60000){rate={at:now,count:0};creationRate.set(address,rate);}if(rate.count>=20)return fail('创建房间过于频繁，请稍后再试');rate.count++;if(rooms.size>=1000)return fail('房间已满，请稍后重试');r=access.initialize({code,players:[],chess:newGame((()=>{try{return gameSettings(input.gameOptions||{});}catch{return {kind:'chess',hidden:false};}})()),started:false,result:null,pending:null,updated:Date.now()},roomKey);rooms.set(r.roomKey,r);}
   let p=r.players.find(p=>p.token===token);if(!p&&r.vacantSince&&allRoomPlayersClosed(r)){socket.emit('reserved',{code,expiresAt:r.vacantSince+roomRetentionMs,serverNow:Date.now()});return;}
   if(p?.sid&&p.sid!==socket.id){const previous=io.sockets.sockets.get(p.sid);previous?.emit('session-replaced');previous?.disconnect(true);}
   if(!p){if(r.players.length>=2)return fail('房间已满，请换一个四位码');const color=r.players.length?(r.players[0].color==='w'?'b':'w'):'w';p={token,color,name:String(input.name||'棋友').trim().slice(0,16)||'棋友',ready:false,help:input.help!==false};r.players.push(p);}
   try{p.name=playerName(input.name||p.name);}catch{}p.fastAck=input.fastAck===true;p.compact=input.compact===true;p.cacheHidden=input.cacheHidden===true;p.reviewKey=null;p.offlineSince=null;p.departed=false;if(r.lastDeparture===p.color)r.lastDeparture=null;p.closed=false;p.lastSid=socket.id;p.visible=input.visible!==false;if(p.visible)p.closed=false;p.sid=socket.id;joined={r,p};socket.join(r.roomKey);socket.emit('identity',{color:p.color});publish(r);
  });
  socket.on('presence',(input={},ack)=>{
   if(!joined||joined.p.sid!==socket.id||typeof input.visible!=='boolean'){ack?.({ok:false});return;}
   const {r,p}=joined;
   if(p.visible!==input.visible||input.visible&&p.closed){p.visible=input.visible;if(input.visible)p.closed=false;publish(r);}
   ack?.({ok:true});
  });
  socket.on('rename',(input={},ack)=>{try{if(!joined)throw Error('请先进入房间');joined.p.name=playerName(input.name);publish(joined.r);if(typeof ack==='function')ack({ok:true,name:joined.p.name,state:snapshot(joined.r,joined.p.color)});}catch(e){if(typeof ack==='function')ack({ok:false,message:e.message});}});
  function active(allowOffline=false){if(!joined)return false;const {r}=joined;if(!r.started||r.result){fail('当前不能操作');return false;}if(!allowOffline&&r.players.some(p=>!p.sid)){fail('对方离线中');return false;}return true;}
  const actionReply=(ack,ok=true,message)=>{if(typeof ack==='function')ack({ok,...(message?{message}:{}),...(joined&&(!ok||!joined.p.fastAck)?{state:snapshot(joined.r,joined.p.color)}:{})});else if(message)fail(message);};
  const requestId=input=>typeof input?.id==='string'&&/^[a-f0-9]{16,80}$/.test(input.id)?input.id:randomBytes(8).toString('hex');
  function publishIdentities(r){for(const p of r.players)if(p.sid)io.to(p.sid).emit('identity',{color:p.color});}
  function restartRoom(r,legacy=false){swapPlayers(r);r.started=!legacy;r.players.forEach(p=>{p.ready=!legacy;p.rematch=false;});publishIdentities(r);}
  socket.on('rematch',(input={},ack)=>{if(!joined)return actionReply(ack,false,'请先进入房间');const {r,p}=joined;if(r.players.length!==2||r.players.some(p=>!p.sid))return actionReply(ack,false,'等待对方在线后再来一局');if(r.pending&&r.pending.kind!=='restart')return actionReply(ack,false,'请先处理当前申请');p.rematch=true;if(r.pending?.kind==='restart'&&r.pending.from!==p.color)restartRoom(r,!!r.pending.legacy);else if(!r.pending)r.pending={id:requestId(input),kind:'restart',from:p.color,legacy:true};publish(r);actionReply(ack);});
  let lastAi=0,aiController=null;
  socket.on('ai-move',async(input={},ack)=>{if(typeof ack!=='function')return;if((aiInFlight>=1&&!aiController)||(Date.now()-lastAi<1000&&!aiController))return ack({ok:false,message:'AI 正在处理请求，请稍后重试'});if(typeof input.fen!=='string'||input.fen.length>140)return ack({ok:false,message:'局面格式不正确'});lastAi=Date.now();aiController?.abort();const controller=new AbortController();aiController=controller;aiInFlight++;try{const result=await chooseAi(input.fen,{...aiSettings(dataDir),difficulty:input.difficulty,adaptive:input.adaptive,history:input.history,signal:controller.signal,onProgress:row=>socket.emit('ai-progress',{lines:explainMove(input.fen,moveFromUci(row.uci),row),depth:row.depth})});ack({ok:true,...result});}catch(e){ack({ok:false,message:e.name==='TimeoutError'?'AI 接口响应超时，请重试':e.message});}finally{aiInFlight--;if(aiController===controller)aiController=null;}});
  socket.on('game-ai',async(input={},ack)=>{if(typeof ack!=='function')return;if(aiInFlight>=2)return ack({ok:false,message:'AI 正在处理请求'});let counted=false;try{const v=input.view,spec=gameSettings(v);if(!v||v.width!==boardSpec(spec).width||v.height!==boardSpec(spec).height||!Array.isArray(v.grid)||v.grid.length!==boardSpec(spec).width*boardSpec(spec).height||!Array.isArray(v.history)||v.history.length>2000||!['w','b'].includes(v.side))throw Error('局面格式无效');aiInFlight++;counted=true;const analysis=await analyzeMultiNode(v,input.difficulty,{adaptive:input.adaptive,onProgress:update=>socket.emit('ai-progress',{lines:progressLines(v,update),depth:update.depth})}),config=aiSettings(dataDir);let reply=analysis;if(config.enabled&&config.apiKey){const external=await externalGameAi({...v,rules:rulesFor(spec)},{...config,difficulty:input.difficulty,adaptive:input.adaptive},analysis.move);reply={...analysis,...external,selectedScore:analysis.rootScores?.find(r=>sameAction(r.move,external.move))?.score??null};}ack({ok:true,...reply});}catch(e){ack({ok:false,message:e.message});}finally{if(counted)aiInFlight=Math.max(0,aiInFlight-1);}});
  const hintBusy=new Set();
  socket.on('hint-request',(input={},ack)=>{if(typeof ack!=='function'||!joined)return;try{const {r,p}=joined;if(!r.started)throw Error('请先双方准备后再申请提示');if(!r.players.some(q=>q!==p&&q.sid))throw Error('请等待对方在线');requestHints(r,p.color,requestId(input));publish(r);ack({ok:true});}catch(e){ack({ok:false,message:e.message});}});
  socket.on('hint-grant',(input={},ack)=>{if(typeof ack!=='function'||!joined)return;try{const {r,p}=joined;grantHints(r,p.color,input.target,input.id,input.count);publish(r);ack({ok:true});}catch(e){ack({ok:false,message:e.message});}});
  socket.on('hint-reject',(input={},ack)=>{if(typeof ack!=='function'||!joined)return;try{const {r,p}=joined;rejectHints(r,p.color,input.target,input.id);publish(r);const requester=r.players.find(q=>q.color===input.target);if(requester?.sid)io.to(requester.sid).emit('notice','对方拒绝了提示申请');ack({ok:true});}catch(e){ack({ok:false,message:e.message});}});
  socket.on('hint-cancel',(_,ack)=>{if(!joined)return;hintState(joined.r)[joined.p.color].request=null;publish(joined.r);if(typeof ack==='function')ack({ok:true});});
  socket.on('hint-use',async(input={},ack)=>{
   if(typeof ack!=='function'||!joined)return;const {r,p}=joined,hintColor=p.color,fen=r.chess.fen(),game=r.createdAt,id=String(input.id||'');
   if(!/^[a-f0-9]{16,80}$/.test(id))return ack({ok:false,message:'提示请求格式无效'});
   const key=game+':'+id;r.hintReceipts??=[];const cached=r.hintReceipts.find(x=>x.key===key&&x.color===hintColor);if(cached)return ack(cached.reply);if(hintBusy.has(hintColor))return ack({ok:false,message:'正在分析，请稍候'});
   try{if(!r.started||r.pending||r.result||r.chess.turn()!==hintColor||r.players.some(q=>!q.sid))throw Error('请在自己的回合请求提示');if(input.expectedFen!==publicFen(r))throw Error('局面已变化，请重新请求提示');canUseHint(r,hintColor);hintBusy.add(hintColor);
    const analysis=r.chess.outcome?await analyzeMultiNode(r.chess.view(hintColor),strongestLevel):await analyzeNode(fen,strongestLevel,{history:r.chess.history({verbose:true}),time:maximumBudget({kind:'chess',grid:r.chess.board().flat(),history:r.chess.history({verbose:true}),check:r.chess.isCheck()})});if(p.color!==hintColor||!socket.connected||p.sid!==socket.id||!joined||joined.r!==r||r.createdAt!==game||r.chess.fen()!==fen||r.result)throw Error('局面已变化，本次不扣次数');const text=r.chess.outcome?analysis.text:explainHint(fen,analysis);spendHint(r,hintColor);const reply={ok:true,text,fen:publicFen(r),move:analysis.move||moveFromUci(analysis.best)};r.hintReceipts.push({key,color:hintColor,reply});r.hintReceipts=r.hintReceipts.slice(-30);publish(r);ack(reply);
   }catch(e){ack({ok:false,message:e.message});}finally{hintBusy.delete(hintColor);}
  });
  socket.on('chat',(input={},ack)=>{if(!joined)return;if(!joined.r.players.some(p=>p!==joined.p&&p.sid)){if(typeof ack==='function')ack({ok:false,message:'对方不在线，消息未发送'});return;}try{const {r,p}=joined;r.messages??=[];const message=makeMessage(input,p.color,r.messages);if(!r.messages.some(m=>m.id===message.id&&m.from===p.color))r.messages.push(message);r.messages=r.messages.slice(-60);save();io.to(r.roomKey).emit('chat',message);if(typeof ack==='function')ack({ok:true,message});}catch(e){if(typeof ack==='function')ack({ok:false,message:e.message});}});
  socket.on('sync',()=>{if(joined)publish(joined.r);});
  function changeGame(r,options){defaultPlayerSides(r);publishIdentities(r);r.chess=newGame(options);r.pkReveal=false;r.started=false;r.result=null;r.pending=null;r.hints=null;r.hintReceipts=[];r.clock=null;r.createdAt=Math.max(Date.now(),(r.createdAt||0)+1);r.endedAt=null;r.players.forEach(p=>{p.ready=false;p.rematch=false;});}
  socket.on('game-request',(input={},ack)=>{try{if(!joined)throw Error('请先进入房间');const {r,p}=joined,options=gameSettings(input);if(r.pending)throw Error('请先处理当前申请');if(r.players.length<2&&!r.started)changeGame(r,options);else{if(r.players.some(q=>!q.sid))throw Error('请等待对方在线');r.pending={id:requestId(input),kind:'game',from:p.color,options};}publish(r);actionReply(ack);}catch(e){actionReply(ack,false,e.message);}});
  socket.on('setup',(input={},ack)=>{try{if(!joined)throw Error('请先进入房间');const {r,p}=joined;if(r.chess.phase!=='setup')throw Error('当前不在布阵阶段');if(input.formation){setFormation(r.chess,p.color,input.formation);r.chess.initial=r.chess.raw();}else if(input.from)r.chess.setupSwap(p.color,input.from,input.to);else r.chess.confirmSetup(p.color,!!input.random);publish(r);actionReply(ack);}catch(e){actionReply(ack,false,e.message);}});
  socket.on('ready',(v={},ack)=>{const respond=reply=>{if(typeof ack==='function')ack(reply);};if(!joined)return respond({ok:false,message:'请先进入房间'});const {r,p}=joined;if(r.started)return respond({ok:true,state:snapshot(r,p.color)});if(v.ready&&(r.players.length!==2||r.players.some(p=>!p.sid)))return respond({ok:false,message:'等待对方在线后准备',state:snapshot(r,p.color)});p.help=v.help!==false;p.ready=!!v.ready;if(r.players.length===2&&r.players.every(p=>p.ready&&p.sid))r.started=true;publish(r);respond({ok:true,state:snapshot(r,p.color)});});
  socket.on('move',(m={},ack)=>{const reject=message=>{fail(message);if(typeof ack==='function')ack({ok:false,message,state:joined?snapshot(joined.r,joined.p.color):null});};if(!active(true)){if(typeof ack==='function')ack({ok:false,message:'当前不能落子',state:joined?snapshot(joined.r,joined.p.color):null});return;}const {r,p}=joined;if(expireRoomTurn(r)){publish(r);return reject('本回合已超时');}if(r.pending)return reject('请先处理当前申请');if(r.chess.turn()!==p.color)return reject('请等待对方落子');if(m.expectedFen&&m.expectedFen!==publicFen(r))return reject('局面已更新，请重新落子');try{advanceClock(r);const clash=armyClash(r.chess,m,{enabled:r.pkReveal,id:randomBytes(8).toString('hex')});const played=r.chess.move({from:m.from,to:m.to,kind:m.kind,promotion:m.promotion});if(played.assigned&&played.assigned!==p.color){r.players.forEach(q=>{q.color=q.color==='w'?'b':'w';if(q.sid)io.to(q.sid).emit('identity',{color:q.color});});r.hints=swapHintSides(r.hints);r.hintReceipts=r.hintReceipts?.map(receipt=>({...receipt,color:receipt.color==='w'?'b':'w'}));}recordTime(r);lockHints(r,p.color);r.result=outcome(r.chess);publish(r,{first:p,ack});if(clash)io.to(r.roomKey).emit('clash',clash);}catch{reject(r.chess.isCheck()?'当前被将军，必须先解将':'这一步不符合当前棋种规则');}});
  socket.on('request',(input,ack)=>{
   if(!joined)return actionReply(ack,false,'请先进入房间');const {r,p}=joined,kind=typeof input==='string'?input:input?.kind;
   if(!['undo','draw','assist','swap','restart','pk'].includes(kind))return actionReply(ack,false,'申请类型无效');
   if(r.pending){if(r.pending.id===input?.id&&r.pending.from===p.color)return actionReply(ack);return actionReply(ack,false,'已有申请等待处理');}
   if(r.players.length!==2||r.players.some(q=>!q.sid))return actionReply(ack,false,'请等待对方在线');
   if(!['restart','swap','pk'].includes(kind)&&(!r.started||r.result))return actionReply(ack,false,'当前不能申请');
   if(kind==='pk'&&(r.result||r.chess.kind!=='army'||r.chess.hidden||r.chess.open||r.chess.kids))return actionReply(ack,false,'当前玩法无需PK亮棋');if(kind==='assist'&&r.assist===false)return actionReply(ack,false,'辅助提示已关闭');if(kind==='undo'&&!undoCount(r.chess,p.color))return actionReply(ack,false,'你还没有可以撤回的落子');
   r.pending={id:requestId(input),kind,from:p.color,...(kind==='pk'?{enabled:input.enabled===true}:{}),count:kind==='undo'?undoCount(r.chess,p.color):0};if(kind==='restart')p.rematch=true;publish(r);actionReply(ack);
  });
  socket.on('respond',(v={},ack)=>{
   if(!joined)return actionReply(ack,false,'请先进入房间');const {r,p}=joined,q=r.pending;if(!q||q.from===p.color||q.id!==v.id)return actionReply(ack,false,'申请已失效');
   if(q.kind==='restart'){if(v.accept){if(r.players.some(p=>!p.sid))return actionReply(ack,false,'请等待对方在线');restartRoom(r,!!q.legacy);}else{r.pending=null;r.players.forEach(p=>p.rematch=false);}publish(r);actionReply(ack);const requester=r.players.find(other=>other!==p);if(requester?.sid)io.to(requester.sid).emit('notice',v.accept?'对方已同意重来一局':'对方拒绝了重开申请');return;}
   if(q.kind==='game'){if(v.accept)changeGame(r,q.options);else r.pending=null;publish(r);actionReply(ack);return;}
   if(q.kind==='swap'||q.kind==='pk'){if(r.players.some(p=>!p.sid))return actionReply(ack,false,q.kind==='pk'?'请等待双方在线后设置':'请等待双方在线后换边');}else if(!r.started||r.result||r.players.some(p=>!p.sid))return actionReply(ack,false,'当前不能处理申请');
   if(v.accept){if(q.kind==='swap'){swapPlayers(r);for(const player of r.players)if(player.sid)io.to(player.sid).emit('identity',{color:player.color});}else if(q.kind==='pk'){r.pkReveal=!!q.enabled;}else if(q.kind==='assist'){r.assist=false;r.players.forEach(p=>p.help=false);}else if(q.kind==='draw')r.result={text:'和棋 · 双方同意',winner:null};else{for(let i=0;i<q.count;i++){const undone=r.chess.undo();if(undone?.assigned&&undone.assigned!==undone.previousSide){r.players.forEach(p=>{p.color=p.color==='w'?'b':'w';if(p.sid)io.to(p.sid).emit('identity',{color:p.color});});r.hints=swapHintSides(r.hints);r.hintReceipts=r.hintReceipts?.map(receipt=>({...receipt,color:receipt.color==='w'?'b':'w'}));}}rewindClock(r);}}
   r.pending=null;publish(r);actionReply(ack);const requester=r.players.find(other=>other!==p),label=q.kind==='undo'?'悔棋':q.kind==='swap'?'换边':q.kind==='assist'?'关闭辅助提示':q.kind==='pk'?(q.enabled?'开启':'关闭')+'PK时展示对方棋子':'求和';if(requester?.sid)io.to(requester.sid).emit('notice',v.accept?'对方已同意'+label:'对方拒绝了申请');socket.emit('notice',v.accept?'已同意对方'+label:'已拒绝对方申请');
  });
  socket.on('cancelRequest',(_,ack)=>{if(!joined)return actionReply(ack,false,'请先进入房间');const {r,p}=joined;if(r.pending?.from===p.color){r.pending=null;r.players.forEach(p=>p.rematch=false);publish(r);}actionReply(ack);});
  socket.on('claim',()=>{if(!active())return;const {r,p}=joined;if(r.pending)return fail('请先处理申请');if(p.color!==r.chess.turn()||!claimable(r.chess))return fail('当前不满足三次重复或五十回合申和条件');r.result={text:'和棋 · 规则申和',winner:null};publish(r);});
  socket.on('resign',(_,ack)=>{if(!joined||!joined.r.started||joined.r.result)return actionReply(ack,false,'当前不能认输');const {r,p}=joined;r.result=concessionResult(p.color);r.pending=null;publish(r);actionReply(ack);});
  socket.on('leave',(_,ack)=>{if(!joined){ack?.({ok:true});return;}const {r,p}=joined;if(r.started&&!r.result){r.result=concessionResult(p.color,'leave');r.pending=null;}socket.leave(r.roomKey);p.sid=null;p.departed=true;r.lastDeparture=p.color;p.offlineSince=Date.now();if(!r.started)r.players=r.players.filter(x=>x!==p);joined=null;if(r.players.every(p=>p.departed))releaseRoom(r);else publish(r);socket.emit('left');ack?.({ok:true});});
  socket.on('disconnect',()=>{aiController?.abort();if(!joined)return;const {r,p}=joined;if(p.sid!==socket.id)return;p.sid=null;p.offlineSince=Date.now();if(!r.started)p.ready=false;publish(r);});
 });
 const turnWatch=setInterval(()=>{for(const r of rooms.values())if(expireRoomTurn(r))publish(r);},1000);turnWatch.unref();
 const cleanup=setInterval(()=>{for(const [address,rate] of creationRate)if(Date.now()-rate.at>=60000)creationRate.delete(address);for(const r of rooms.values())trackVacancy(r); },roomRetentionMs);cleanup.unref();
 return {http,io,rooms,close:async()=>{closing=true;clearInterval(turnWatch);clearInterval(cleanup);for(const timer of vacancies.values())clearTimeout(timer);await new Promise(resolve=>io.close(resolve));await flushSave();}};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){const {http}=createApp();http.listen(Number(process.env.PORT)||42880,'0.0.0.0',()=>console.log(`夜棋已启动 http://localhost:${process.env.PORT||42880}`));}
