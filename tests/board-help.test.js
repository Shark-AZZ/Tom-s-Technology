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

test('battle arrows default off and remain independent from dashed assists, including restore and review',()=>{
 const game=new Chess(),noop=()=>{},history=[game.move('e4'),game.move('e5')],oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 let saved={fen:game.fen(),study:{battle:true,assist:true,notes:history.map((move,i)=>({color:move.color,ply:i+1,move}))}};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>JSON.stringify(saved)}});
 const make=()=>createStudy({game:()=>game,data:()=>({result:null}),mode:()=> 'local',cursor:()=>null,esc:s=>s,epoch:()=>0,pauseClock:noop,resumeClock:noop,persist:noop,render:noop});
 try{
  const study=make(),overlay=ply=>study.overlay({},false,ply);
  assert.equal(study.arrowHints,false);assert.equal(study.assist,true);
  assert.equal((overlay(2).match(/class="move-guide"/g)||[]).length,2);assert.ok(!overlay(2).includes('marker-end='));assert.match(overlay(2),/stroke-dasharray=/);
  study.toggleArrows();assert.equal((overlay(2).match(/class="move-arrow"/g)||[]).length,2);assert.equal((overlay(2).match(/class="move-guide"/g)||[]).length,2);
  study.toggleAssist();assert.equal((overlay(2).match(/class="move-arrow"/g)||[]).length,2);assert.ok(!overlay(2).includes('move-guide'));
  saved.study=study.serialize();const restored=make();assert.equal(restored.arrowHints,true);assert.equal(restored.assist,false);
  assert.equal((restored.overlay({},true,1).match(/class="move-arrow"/g)||[]).length,1);assert.equal(restored.overlay({},false,0),'');
  study.toggleArrows();assert.equal(overlay(2),'');study.toggleAssist();assert.match(overlay(2),/move-guide/);assert.ok(!overlay(2).includes('move-arrow'));
 }finally{if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else delete globalThis.localStorage;}
});
