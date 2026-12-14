import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {createBoardFullscreen} from '../src/board-fullscreen.js';

function fixture(){
 const dom=new JSDOM('<main><section class="game"><button data-sq="e2">兵</button></section></main>');
 const doc=dom.window.document,scroll=[];
 const win={scrollX:0,scrollY:280,requestAnimationFrame:fn=>fn(),scrollTo:(...p)=>scroll.push(p)};
 let updates=0;const full=createBoardFullscreen({doc,win,onChange:()=>updates++});
 return {doc,win,scroll,full,get updates(){return updates;}};
}
test('fullscreen works without a native API, preserves the board, and restores scroll',async()=>{
 const f=fixture(),board=f.doc.querySelector('[data-sq]');await f.full.enter();
 assert.equal(f.full.active,true);assert.ok(f.doc.documentElement.classList.contains('board-fullscreen'));
 assert.equal(f.doc.querySelector('[data-sq]'),board);
 await f.full.exit();assert.equal(f.full.active,false);assert.deepEqual(f.scroll,[[0,280]]);assert.equal(f.updates,2);
});

test('desktop defaults to page fullscreen without requesting browser fullscreen',async()=>{
 const f=fixture();f.win.matchMedia=()=>({matches:true});let requests=0;
 f.doc.documentElement.requestFullscreen=async()=>{requests++;};
 await f.full.enter();assert.equal(f.full.active,true);assert.equal(requests,0);
 await f.full.exit();assert.equal(f.full.active,false);assert.deepEqual(f.scroll,[[0,280]]);
 await f.full.enter({native:true});assert.equal(requests,1);
});
test('a denied native request retains usable viewport fullscreen',async()=>{
 const f=fixture();f.doc.documentElement.requestFullscreen=async()=>{throw Error('denied');};
 await f.full.enter();assert.equal(f.full.active,true);await f.full.toggle();assert.equal(f.full.active,false);
});
test('native fullscreen exit synchronizes the page layout',async()=>{
 const f=fixture();f.doc.documentElement.requestFullscreen=async()=>{f.doc.fullscreenElement=f.doc.documentElement;f.doc.dispatchEvent(new f.doc.defaultView.Event('fullscreenchange'));};
 await f.full.enter();f.doc.fullscreenElement=null;f.doc.dispatchEvent(new f.doc.defaultView.Event('fullscreenchange'));
 assert.equal(f.full.active,false);assert.equal(f.doc.documentElement.classList.contains('board-fullscreen'),false);
});
test('closing while a native enter request is pending leaves neither fullscreen state behind',async()=>{
 const f=fixture();let finish;f.doc.documentElement.requestFullscreen=()=>new Promise(resolve=>{finish=()=>{f.doc.fullscreenElement=f.doc.documentElement;resolve();};});
 f.doc.exitFullscreen=async()=>{f.doc.fullscreenElement=null;};
 const pending=f.full.enter();await f.full.exit();finish();await pending;
 assert.equal(f.full.active,false);assert.equal(f.doc.fullscreenElement,null);
});
test('Escape closes viewport fullscreen but allows an open dialog to handle Escape first',async()=>{
 const f=fixture();await f.full.enter();const dialog=f.doc.createElement('dialog');dialog.setAttribute('open','');f.doc.body.append(dialog);
 f.doc.dispatchEvent(new f.doc.defaultView.KeyboardEvent('keydown',{key:'Escape',cancelable:true}));assert.equal(f.full.active,true);
 dialog.remove();f.doc.dispatchEvent(new f.doc.defaultView.KeyboardEvent('keydown',{key:'Escape',cancelable:true}));assert.equal(f.full.active,false);
});
