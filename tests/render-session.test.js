import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Chess} from 'chess.js';
import {renderApp} from '../src/render.js';
import {readRoomSession,saveRoomSession,clearRoomSession} from '../src/room-session.js';
import {createStudy} from '../src/study-ui.js';

test('board squares and decoded images survive selection, status changes and move updates; input focus survives rendering',()=>{
 const dom=new JSDOM('<div id="app"></div>'),doc=dom.window.document,root=doc.querySelector('#app');
 const html=(selected=false,moved=false,notice='')=>`<main><section><div>${notice}</div><div data-dom-key="board"><button data-sq="e2" class="${selected?'selected':''}">${moved?'':'<span><img src="pawn.png"></span>'}</button><button data-sq="e4">${moved?'<span><img src="pawn.png"></span>':''}</button><button data-sq="a1"><span><img src="rook.png"></span></button></div></section><form id="join-form"><input id="nickname" value="Alice"><input id="room" value="1234"></form></main>`;
 renderApp(root,html());const board=root.querySelector('[data-dom-key]'),square=root.querySelector('[data-sq=e2]'),pawn=square.querySelector('img'),rook=root.querySelector('[data-sq=a1] img'),input=root.querySelector('#room');input.value='5829';input.focus();input.setSelectionRange(2,2);
 renderApp(root,html(true,false,'对方离线中'));assert.equal(root.querySelector('[data-dom-key]'),board);assert.equal(root.querySelector('[data-sq=e2]'),square);assert.equal(square.querySelector('img'),pawn);assert.equal(root.querySelector('#room'),input);assert.equal(input.value,'5829');assert.equal(doc.activeElement,input);assert.equal(input.selectionStart,2);
 renderApp(root,html(false,true));assert.equal(root.querySelector('[data-sq=a1] img'),rook);assert.equal(root.querySelector('[data-sq=e2] img'),null);assert.ok(root.querySelector('[data-sq=e4] img'));dom.window.close();
});

test('online room survives a new tab/browser page and is cleared only on explicit leave',()=>{
 const storage=new JSDOM('',{url:'https://game.example'}).window.localStorage,emptyTab=new JSDOM('',{url:'https://game.example'}).window.sessionStorage;
 const room={code:'5829',server:'https://old.example',name:'Alice',help:true};saveRoomSession(storage,emptyTab,room);assert.deepEqual(readRoomSession(storage,new JSDOM('',{url:'https://game.example'}).window.sessionStorage),room);clearRoomSession(storage,emptyTab);assert.equal(readRoomSession(storage,emptyTab),null);
});

test('battle settings are independent and opening, cancelling or saving them does not pause play; bulbs dim outside own turn',async()=>{
 const dom=new JSDOM('<dialog id="dialog"></dialog>',{url:'https://game.example'});globalThis.document=dom.window.document;globalThis.localStorage=dom.window.localStorage;const game=new Chess();let actions;
 const h={game:()=>game,data:()=>({result:null,started:true,history:[],turn:'w',players:[{color:'w',online:true},{color:'b',online:true}]}),mode:()=> 'local',ai:()=>false,color:()=> 'w',connecting:()=>false,cursor:()=>null,esc:s=>s,epoch:()=>0,pauseClock:()=>{},resumeClock:()=>{},persist:()=>{},render:()=>{},notify:()=>{},modal:(_title,body,buttons)=>{const dlg=document.querySelector('#dialog');if(dlg.dataset.markup!==body){dlg.innerHTML=body;dlg.dataset.markup=body;}actions=buttons;}};
 try{const study=createStudy(h);study.setBattle(true);study.toggle();assert.equal(study.running,true);study.config('w');assert.equal(study.running,true);document.querySelector('[data-battle-level=normal]').click();actions[1].fn();assert.equal(study.level('w'),'normal');assert.equal(study.level('b'),'maximum');assert.equal(study.running,true);
 study.config('b');assert.equal(document.querySelector('[data-battle-level=maximum]').getAttribute('aria-pressed'),'true');assert.equal(document.querySelector('[data-battle-level=normal]').getAttribute('aria-pressed'),'false');document.querySelector('[data-battle-level=easy]').click();actions[1].fn();assert.equal(study.level('b'),'easy');assert.equal(study.level('w'),'normal');assert.equal(study.running,true);study.config('b');actions[0].fn?.();assert.equal(study.running,true);
 study.setBattle(false);const output=study.hintButton('b',h.data());assert.match(output,/disabled/);await study.hint('w');const quota=document.querySelector('#hint-quota');assert.equal(quota.placeholder,'可输入 1-999 的数字');assert.equal(quota.value,'');assert.equal(quota.min,'1');
 }finally{delete globalThis.document;delete globalThis.localStorage;dom.window.close();}
});
