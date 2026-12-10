import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {squareCenter,boardArrows} from '../src/board-arrows.js';
import {explainHint,explainMove,normalizeCommentary} from '../server/commentary.js';
import {createStudy} from '../src/study-ui.js';
test('hint and battle moves name the actual piece instead of SAN',()=>{
 const fen=new Chess().fen(),hint=explainHint(fen,{best:'e2e4',rows:[{uci:'e2e4',pv:['e2e4','e7e5']}]});
 assert.match(hint,/^建议 小兵（e2 → e4）/);assert.ok(!hint.includes('建议 e4'));
 const lines=explainMove(fen,{from:'g1',to:'f3'},{pv:['g1f3','d7d5']});assert.match(lines[2],/^本步：马（g1 → f3）/);assert.match(lines[1],/小兵（d7 → d5）/);
 assert.equal(normalizeCommentary({self:'发展',opponent:'应对',action:'Nf3'},lines)[2],lines[2]);
});
test('arrow endpoints stay aligned with squares in either board orientation',()=>{
 assert.deepEqual(squareCenter('e2'),{x:4.5,y:6.5});assert.deepEqual(squareCenter('e4',true),{x:3.5,y:3.5});assert.equal(squareCenter('a9'),null);
 const html=boardArrows([{from:'e2',to:'e4',kind:'hint'},{from:'a8',to:'a6',kind:'b'}],true);assert.equal((html.match(/<line /g)||[]).length,2);assert.match(html,/x1="3.5" y1="1.5" x2="3.5" y2="3.5"/);assert.equal(boardArrows([{from:'invalid',to:'e4'}]),'');
});
test('battle waits for central start, preserves pause, and exposes an assist toggle without step control',()=>{
 const game=new Chess(),noop=()=>{};let ended=false;
 const study=createStudy({game:()=>game,data:()=>({result:null}),mode:()=> 'local',cursor:()=>null,esc:s=>s,epoch:()=>0,pauseClock:noop,resumeClock:noop,persist:noop,render:noop,endBattle:()=>{ended=true;}});
 study.setBattle(true);study.reset();assert.equal(study.running,false);assert.equal(study.started,false);assert.match(study.centerButton(),/>开始</);assert.ok(!study.controls().includes('只走一步'));assert.equal(study.step,undefined);
 study.toggle();assert.equal(study.running,true);assert.equal(study.centerButton(),'');study.pause();assert.equal(study.started,true);assert.equal(study.running,false);study.toggleAssist();assert.equal(study.assist,false);assert.equal(study.serialize().assist,false);study.end();assert.equal(ended,true);
});
test('room entry and preparation cannot show or send a hint quota request',async()=>{
 const game=new Chess(),noop=()=>{},calls=[];let connecting=true;const d={started:false,turn:'w',history:[],hints:{w:{limit:null,request:{id:'old-request'}},b:{limit:null,request:null}}};
 const study=createStudy({game:()=>game,data:()=>d,mode:()=> 'online',connecting:()=>connecting,color:()=> 'w',ai:()=>false,esc:s=>s,epoch:()=>0,pauseClock:noop,resumeClock:noop,persist:noop,render:noop,notify:noop,modal:()=>{throw Error('Room entry must not open a hint modal');},socket:()=>({connected:true,timeout:()=>({emit:(event,value,ack)=>{calls.push(event);ack(null,{ok:true});}})}),afterPaint:fn=>fn()});
 assert.equal(study.quotaDialog(),false);await study.hint('w');assert.deepEqual(calls,[]);connecting=false;assert.equal(study.quotaDialog(),false);await study.hint('w');assert.deepEqual(calls,[]);
 d.started=true;d.hints.w.request=null;assert.equal(study.quotaDialog(),false);assert.deepEqual(calls,[]);await study.hint('w');assert.deepEqual(calls,['hint-request']);
});

test('battle arrows default off and remain independent from legal-move assists, including restore and review',()=>{
 const game=new Chess(),noop=()=>{},history=[game.move('e4'),game.move('e5')],oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 let saved={fen:game.fen(),study:{battle:true,assist:true,notes:history.map((move,i)=>({color:move.color,ply:i+1,move}))}};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>JSON.stringify(saved)}});
 const make=()=>createStudy({game:()=>game,data:()=>({result:null}),mode:()=> 'local',cursor:()=>null,esc:s=>s,epoch:()=>0,pauseClock:noop,resumeClock:noop,persist:noop,render:noop});
 try{
  const study=make(),overlay=ply=>study.overlay({},false,ply);
  assert.equal(study.arrowHints,false);assert.equal(study.assist,true);
  assert.equal(overlay(2),'');assert.equal(study.pickedSquare(game.fen()),null);
  study.toggleArrows();assert.equal((overlay(2).match(/class="move-arrow"/g)||[]).length,2);assert.ok(!overlay(2).includes('stroke-dasharray'));
  study.toggleAssist();assert.equal((overlay(2).match(/class="move-arrow"/g)||[]).length,2);assert.ok(!overlay(2).includes('move-guide'));
  assert.equal(study.level('w'),'maximum');assert.equal(study.level('b'),'maximum');assert.equal(game.history().length,2);
  saved.study=study.serialize();saved.study.sides.w.difficulty='normal';const restored=make();assert.equal(restored.arrowHints,true);assert.equal(restored.assist,false);assert.equal(restored.level('w'),'normal');assert.equal(restored.level('b'),'maximum');
  assert.equal((restored.overlay({},true,1).match(/class="move-arrow"/g)||[]).length,1);assert.equal(restored.overlay({},false,0),'');
  study.toggleArrows();assert.equal(overlay(2),'');study.toggleAssist();assert.equal(overlay(2),'');assert.equal(study.assist,true);
 }finally{if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else delete globalThis.localStorage;}
});

test('battle reveals the chosen piece before moving, cancels pickup on pause, and alternates sides',async t=>{
 const commands=[],game=new Chess(),noop=()=>{},globals=['localStorage','document','Worker'],previous=globals.map(k=>Object.getOwnPropertyDescriptor(globalThis,k));
 const set=(key,value)=>Object.defineProperty(globalThis,key,{configurable:true,value});
 set('localStorage',{getItem:()=>null});set('document',{baseURI:'http://localhost/'});
 set('Worker',class {
  postMessage(command){commands.push(command);let reply;if(command==='uci')reply='uciok';else if(command==='isready')reply='readyok';else if(command.startsWith('position fen '))this.turn=command.split(' ')[3];else if(command.startsWith('go '))reply='bestmove '+(this.turn==='w'?'e2e4':'e7e5');if(reply)queueMicrotask(()=>this.onmessage?.({data:reply}));}
  terminate(){}
 });
 t.mock.timers.enable({apis:['setTimeout','Date']});
 const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
 const study=createStudy({game:()=>game,data:()=>({result:null}),mode:()=> 'local',cursor:()=>null,esc:s=>s,epoch:()=>0,pauseClock:noop,resumeClock:noop,persist:noop,render:noop,play:m=>game.move(m)});
 const compute=async()=>{study.tick();t.mock.timers.tick(200);await flush();t.mock.timers.tick(1300);await flush();};
 try{
  study.setBattle(true);study.toggle();await compute();assert.equal(study.pickedSquare(game.fen()),'e2');assert.equal(game.history().length,0);assert.ok(commands.includes('go movetime 2200'));assert.ok(commands.includes('setoption name MultiPV value 1'));
  assert.deepEqual(game.moves({square:study.pickedSquare(game.fen()),verbose:true}).map(m=>m.to).sort(),['e3','e4']);
  study.pause();assert.equal(study.pickedSquare(game.fen()),null);t.mock.timers.tick(700);await flush();assert.equal(game.history().length,0);
  study.toggle();await compute();assert.equal(study.pickedSquare(game.fen()),'e2');t.mock.timers.tick(700);await flush();assert.equal(game.history().length,1);assert.equal(study.pickedSquare(game.fen()),null);
  await compute();assert.equal(study.pickedSquare(game.fen()),'e7');study.toggleAssist();assert.equal(study.assist,false);assert.equal(study.pickedSquare(game.fen()),'e7');
  t.mock.timers.tick(700);await flush();assert.equal(game.history().length,2);assert.equal(study.pickedSquare(game.fen()),null);
 }finally{study.cancel();t.mock.timers.reset();globals.forEach((key,i)=>{if(previous[i])Object.defineProperty(globalThis,key,previous[i]);else delete globalThis[key];});}
});
