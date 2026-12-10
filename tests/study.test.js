import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {io} from 'socket.io-client';
import {createApp} from '../server/index.js';
import {hintState,requestHints,grantHints,rejectHints,lockHints,canUseHint,spendHint} from '../server/hints.js';
import {explainMove,normalizeCommentary} from '../server/commentary.js';
import {chooseAi} from '../server/ai-engine.js';
test('hint allowance requires opponent approval before first move and survives undo and persistence',()=>{
 const r={chess:new Chess()};const q=requestHints(r,'w','request');assert.throws(()=>grantHints(r,'w','w',q.id,2));assert.throws(()=>grantHints(r,'b','w',q.id,-1));grantHints(r,'b','w',q.id,2);spendHint(r,'w');r.chess.move('e4');lockHints(r,'w');r.chess.undo();assert.throws(()=>requestHints(r,'w','again'),/首次落子/);
 const saved={chess:new Chess(),hints:JSON.parse(JSON.stringify(r.hints))};assert.equal(hintState(saved).w.used,1);spendHint(saved,'w');assert.throws(()=>canUseHint(saved,'w'),/已用完/);assert.equal(saved.hints.w.used,2);
});
test('zero means no hints and grant expires if player moves before approval',()=>{
 const r={chess:new Chess()};requestHints(r,'w','zero');grantHints(r,'b','w','zero',0);assert.throws(()=>spendHint(r,'w'));
 requestHints(r,'b','late');r.chess.move('e4');r.chess.move('e5');lockHints(r,'b');assert.throws(()=>grantHints(r,'w','b','late',4));
});
test('only the opponent can reject a pending hint request and rejection clears it',()=>{
 const r={chess:new Chess()};requestHints(r,'w','reject-me');assert.throws(()=>rejectHints(r,'w','w','reject-me'));assert.throws(()=>rejectHints(r,'b','w','old-id'));rejectHints(r,'b','w','reject-me');assert.equal(hintState(r).w.request,null);assert.equal(hintState(r).w.limit,null);requestHints(r,'w','new-request');assert.equal(hintState(r).w.request.id,'new-request');
});
test('built-in commentary uses actual move and qualified legal response; malformed model text falls back',()=>{
 const fen=new Chess().fen(),lines=explainMove(fen,{from:'e2',to:'e4'},{pv:['e2e4','e7e5'],cp:20});assert.equal(lines.length,3);assert.match(lines[0],/中心/);assert.match(lines[1],/可能.*e5/);assert.match(lines[2],/e2 → e4/);assert.deepEqual(normalizeCommentary({self:'x'},lines),lines);
 const model=normalizeCommentary({self:'计划',opponent:'可能应对',action:'行动'},lines);assert.match(model[0],/^我方/);assert.match(model[1],/^对方可能/);
});
test('API battle preserves legal model move and returns three commentary lines without engine correction',async()=>{
 const server=http.createServer(async(req,res)=>{let body='';for await(const chunk of req)body+=chunk;assert.ok(JSON.parse(JSON.parse(body).messages[1].content).legalMoves.includes('a2a3'));res.setHeader('Content-Type','application/json');res.end(JSON.stringify({choices:[{message:{content:JSON.stringify({move:'a2a3',commentary:{self:'等待局势变化',opponent:'可能推进中心兵',action:'兵走到 a3'}})}}]}));});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{const result=await chooseAi(new Chess().fen(),{enabled:true,apiKey:'test',baseUrl:'http://127.0.0.1:'+server.address().port,model:'mock',battle:true,commentary:true,difficulty:'hard',analyze:()=>{throw Error('Battle must not use engine assistance for external model');}});assert.deepEqual(result.move,{from:'a2',to:'a3'});assert.equal(result.corrected,false);assert.equal(result.commentary.length,3);}finally{await new Promise(r=>server.close(r));}
});
const wait=(s,event,predicate=()=>true)=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>{s.off(event,listener);reject(Error('timeout '+event));},7000);function listener(value){if(!predicate(value))return;clearTimeout(timer);s.off(event,listener);resolve(value);}s.on(event,listener);});
const emit=(s,event,value)=>new Promise((resolve,reject)=>s.timeout(15000).emit(event,value,(error,reply)=>error?reject(error):resolve(reply)));
test('online hint approval is authoritative, consumption idempotent, and hint text stays private',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'night-hints-')),app=createApp({dataDir:dir}),clients=[];await new Promise(r=>app.http.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+app.http.address().port;
 try{for(const name of ['a','b']){const s=io(url,{autoConnect:false,forceNew:true});clients.push(s);s.connect();await wait(s,'connect');const state=wait(s,'state');s.emit('join',{code:'5827',token:name.repeat(48),name});const d=await state;s.color=d.players.find(p=>p.name===name).color;s.token=name.repeat(48);s.nickname=name;}
 const w=clients.find(s=>s.color==='w'),b=clients.find(s=>s.color==='b');assert.equal((await emit(w,'hint-request',{})).ok,false);assert.equal(app.rooms.get('5827').hints?.w?.request??null,null);await emit(w,'ready',{ready:true});await emit(b,'ready',{ready:true});assert.equal((await emit(w,'hint-request',{})).ok,true);let room=app.rooms.get('5827'),q=room.hints.w.request;assert.equal((await emit(w,'hint-reject',{target:'w',id:q.id})).ok,false);assert.equal((await emit(b,'hint-reject',{target:'w',id:q.id})).ok,true);assert.equal(room.hints.w.request,null);assert.equal((await emit(w,'hint-request',{})).ok,true);q=room.hints.w.request;assert.equal((await emit(w,'hint-grant',{target:'w',id:q.id,count:1})).ok,false);assert.equal((await emit(b,'hint-grant',{target:'w',id:q.id,count:1})).ok,true);
 const input={id:'a'.repeat(32),expectedFen:room.chess.fen()};const answer=await emit(w,'hint-use',input);assert.equal(answer.ok,true);assert.match(answer.text,/建议/);assert.equal(room.hints.w.used,1);const duplicate=await emit(w,'hint-use',input);assert.equal(duplicate.text,answer.text);assert.equal(room.hints.w.used,1);assert.equal((await emit(w,'hint-use',{...input,id:'b'.repeat(32)})).ok,false);
 const snapshot=wait(b,'state');b.emit('sync');assert.ok(!JSON.stringify(await snapshot).includes(answer.text));assert.ok(!JSON.stringify(await snapshot).includes('hintReceipts'));
 const offline=wait(b,'state',d=>!d.players.find(p=>p.color==='w').online);w.disconnect();await offline;const restored=io(url,{autoConnect:false,forceNew:true});clients.push(restored);restored.connect();await wait(restored,'connect');const joined=wait(restored,'state');restored.emit('join',{code:'5827',token:w.token,name:w.nickname});assert.equal((await joined).hints.w.used,1);assert.equal((await emit(restored,'hint-use',input)).text,answer.text);assert.equal(room.hints.w.used,1);
 }finally{for(const s of clients)s.disconnect();await app.close();fs.rmSync(dir,{recursive:true,force:true});}
});
