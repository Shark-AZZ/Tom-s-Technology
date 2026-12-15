import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import fs from 'node:fs';
import {createGame} from '../shared/games/index.js';
import {locate} from '../shared/games/common.js';
import {renderBoard} from '../src/multi/board.js';
import {renderApp} from '../src/render.js';
import {createPlayerHintLayout} from '../src/player-hint-layout.js';

test('mobile army font fitting does not rewrite unchanged faces during AI pickup or status updates',()=>{
 const dom=new JSDOM('<div id="app"></div>'),win=dom.window,doc=win.document,root=doc.querySelector('#app');let measured=0,width=40;
 win.HTMLCanvasElement.prototype.getContext=()=>({measureText:()=>{measured++;return {width:60};}});win.requestAnimationFrame=fn=>fn();
 win.getComputedStyle=()=>({fontSize:'20px',font:'20px sans-serif',paddingLeft:'0',paddingRight:'0',letterSpacing:'0'});
 const g=createGame({kind:'army',open:true});g.confirmSetup('w');g.confirmSetup('b');const view=g.view('w');renderApp(root,renderBoard(view));
 for(const face of root.querySelectorAll('.token')){Object.defineProperty(face,'clientWidth',{get:()=>width});Object.defineProperty(face,'clientHeight',{get:()=>30});}
 const fit=createPlayerHintLayout(doc,win);fit();const before=measured,observer=new win.MutationObserver(()=>{});observer.observe(root,{subtree:true,attributes:true});
 for(let i=0;i<10;i++){renderApp(root,renderBoard(view,{active:i%2?'a12':null,moves:g.moves({verbose:true})}));fit();}
 assert.equal(measured,before);assert.equal(observer.takeRecords().filter(r=>r.target.classList.contains('token')).length,0);
 width=32;fit();assert.ok(measured>before);observer.disconnect();dom.window.close();
});

test('selected army cards keep their face and coordinate nodes while capture hints appear and disappear',()=>{
 const g=createGame({kind:'army',hidden:true}),v=g.view('w'),dom=new JSDOM('<div id="app"></div>'),root=dom.window.document.querySelector('#app');
 const square='a12';v.grid[locate(v,square)]={type:'k',color:'w',revealed:true};v.grid[locate(v,'a11')]={type:'l',color:'b',revealed:true};
 const draw=active=>renderApp(root,renderBoard(v,{active,moves:[{from:square,to:'a11'}]}));draw(null);
 const card=root.querySelector('[data-sq="a12"] .multi-piece'),face=card.firstElementChild,target=root.querySelector('[data-sq="a11"] .multi-piece'),rank=root.querySelector('[data-sq="a11"] .rank');
 for(let i=0;i<20;i++){draw(i%2?square:null);assert.equal(root.querySelector('[data-sq="a12"] .multi-piece'),card);assert.equal(card.firstElementChild,face);assert.equal(root.querySelector('[data-sq="a11"] .multi-piece'),target);assert.equal(root.querySelector('[data-sq="a11"] .rank'),rank);}
 dom.window.close();
});
test('AI pickup does not mutate or reattach the other army piece faces',()=>{
 const g=createGame({kind:'army',open:true});g.confirmSetup('w');g.confirmSetup('b');const view=g.view('w'),dom=new JSDOM('<div id="app"></div>'),root=dom.window.document.querySelector('#app'),moves=g.moves({verbose:true}),active=moves.find(m=>m.from).from;
 renderApp(root,renderBoard(view));const faces=[...root.querySelectorAll('.multi-piece>[data-dom-key="piece-face"]')].filter(el=>el.parentElement.parentElement.dataset.sq!==active),observer=new dom.window.MutationObserver(()=>{});
 observer.observe(root,{subtree:true,childList:true,attributes:true,characterData:true});
 for(let i=0;i<10;i++)renderApp(root,renderBoard(view,{active,moves}));
 const edits=observer.takeRecords();assert.equal(edits.some(record=>faces.some(face=>face===record.target||face.contains(record.target))),false);
 assert.ok(faces.every(face=>root.contains(face)));observer.disconnect();dom.window.close();
});
test('army first flip and orientation changes do not reorder square elements or replace the revealed card face',()=>{
 for(const kids of [false,true]){
  const g=createGame({kind:'army',hidden:true,kids}),dom=new JSDOM('<div id="app"></div>'),root=dom.window.document.querySelector('#app');
  renderApp(root,renderBoard(g.view('w')));const squares=[...root.querySelectorAll('[data-sq]')],order=squares.map(el=>el.dataset.sq),action=g.moves({verbose:true}).find(m=>m.kind==='flip'),slot=root.querySelector(`[data-sq="${action.to}"] .multi-piece`),face=slot.firstElementChild;
  g.move(action);renderApp(root,renderBoard(g.view('b'),{rev:true,dual:true}));
  assert.deepEqual([...root.querySelectorAll('[data-sq]')],squares);assert.deepEqual(squares.map(el=>el.dataset.sq),order);assert.equal(slot.firstElementChild,face);assert.ok(face.classList.contains('army-token'));
  dom.window.close();
 }
});
test('all piece families retain unchanged faces through selection and repeated state renders',()=>{
 for(const kind of ['chess','xiangqi','gomoku','army','jungle'])for(const hidden of [false,true]){
  const g=createGame({kind,hidden});if(g.phase==='setup'){g.confirmSetup('w');g.confirmSetup('b');}if(kind==='gomoku')g.move({kind:'place',to:'h8'});
  const v=g.view('w'),dom=new JSDOM('<div id="app"></div>'),root=dom.window.document.querySelector('#app');renderApp(root,renderBoard(v));
  const faces=[...root.querySelectorAll('.multi-piece>[data-dom-key="piece-face"]')];assert.ok(faces.length);
  const active=root.querySelector('[data-sq] .multi-piece>[data-dom-key="piece-face"]')?.parentElement.parentElement.dataset.sq;
  for(let i=0;i<3;i++)renderApp(root,renderBoard(v,{active,moves:g.moves({verbose:true}),rev:!!(i%2)}));
  assert.deepEqual([...root.querySelectorAll('.multi-piece>[data-dom-key="piece-face"]')],faces,kind+'/'+hidden);dom.window.close();
 }
});
test('capture B is a distinct unclipped mobile-compatible wooden sample with two audible contacts',()=>{
 const f=fs.readFileSync(new URL('../src/assets/sounds/wood-capture-B.wav',import.meta.url)),original=fs.readFileSync(new URL('../src/assets/sounds/wood-F.wav',import.meta.url));
 assert.notDeepEqual(f,original);assert.equal(f.toString('ascii',0,4),'RIFF');assert.equal(f.readUInt16LE(22),1);assert.equal(f.readUInt32LE(24),16000);assert.equal(f.readUInt16LE(34),16);
 const samples=[];for(let i=44;i<f.length;i+=2)samples.push(Math.abs(f.readInt16LE(i)));assert.ok(Math.max(...samples)<32767);
 assert.ok(Math.max(...samples.slice(0,560))>3000);assert.ok(Math.max(...samples.slice(720,1920))>3000);
});
