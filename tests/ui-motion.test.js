import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {renderApp} from '../src/render.js';
import {createKindPicker} from '../src/kind-picker.js';
import {kindList} from '../shared/games/catalog.js';
import {openUiMotion,closeUiMotion} from '../src/ui-motion.js';
function fixture(){const dom=new JSDOM('<div id="app"></div>'),win=dom.window,calls=[];win.matchMedia=()=>({matches:false});win.Element.prototype.getBoundingClientRect=()=>({left:10,top:15,width:140,height:200});win.Element.prototype.animate=function(frames,options){let finish;const finished=new Promise(r=>finish=r);calls.push({node:this,frames,options,finish});return {finished};};return {doc:win.document,win,root:win.document.querySelector('#app'),calls};}
test('menus enter once, close without blocking clicks and dispose of inert exit copies',async()=>{
 const f=fixture(),closed='<nav data-control-side="w"></nav>',open='<nav data-control-side="w"><div class="dropdown"><button>规则教学</button></div></nav>';
 renderApp(f.root,closed);renderApp(f.root,open);assert.equal(f.calls.length,1);assert.equal(f.calls[0].options.easing,'linear');renderApp(f.root,open);assert.equal(f.calls.length,1);
 renderApp(f.root,closed);assert.equal(f.root.querySelector('.dropdown'),null);const ghost=f.doc.querySelector('[data-transient-ui]');assert.ok(ghost);assert.equal(ghost.getAttribute('aria-hidden'),'true');assert.equal(ghost.inert,true);f.calls[1].finish();await Promise.resolve();assert.equal(f.doc.querySelector('[data-transient-ui]'),null);
});
test('dialogs animate with constant timing; reduced motion avoids temporary UI copies',()=>{
 const f=fixture(),dialog=f.doc.createElement('dialog');f.doc.body.append(dialog);openUiMotion(dialog);closeUiMotion(dialog);assert.ok(f.calls.every(c=>c.options.easing==='linear'));f.win.matchMedia=()=>({matches:true});const count=f.calls.length;openUiMotion(dialog);closeUiMotion(dialog);assert.equal(f.calls.length,count);
});
test('kind dropdown keeps its place, closes outside and supports keyboard navigation without changing kind accidentally',async()=>{
 const f=fixture();let kind='chess',picked=[];const picker=createKindPicker({doc:f.doc,online:()=>false,current:()=>kind,choose:value=>{kind=value;picked.push(value);render();},render});function render(){renderApp(f.root,picker.html());}render();const button=f.doc.querySelector('#game-kind');button.click();assert.equal(button.getAttribute('aria-expanded'),'true');assert.equal(f.root.querySelectorAll('[role=option]').length,kindList.length);
 button.focus();button.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));assert.equal(f.doc.activeElement.dataset.kindChoice,'chess');f.doc.activeElement.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));assert.equal(f.doc.activeElement.dataset.kindChoice,'xiangqi');f.doc.activeElement.click();assert.deepEqual(picked,['xiangqi']);assert.equal(button,f.root.querySelector('#game-kind'));assert.equal(button.getAttribute('aria-expanded'),'false');
 button.click();button.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(button.getAttribute('aria-expanded'),'false');assert.equal(f.doc.activeElement,button);assert.deepEqual(picked,['xiangqi']);button.click();f.doc.body.click();assert.equal(button.getAttribute('aria-expanded'),'false');await Promise.resolve();
});
test('focus moving from the picker button to an option cannot close it before the click',async()=>{
 const f=fixture();let picked=null;const picker=createKindPicker({doc:f.doc,online:()=>false,current:()=> 'chess',choose:kind=>picked=kind,render:()=>renderApp(f.root,picker.html())});renderApp(f.root,picker.html());const button=f.doc.querySelector('#game-kind');button.click();const option=f.doc.querySelector('[data-kind-choice=xiangqi]');button.dispatchEvent(new f.win.FocusEvent('focusout',{bubbles:true,relatedTarget:option}));await Promise.resolve();assert.equal(f.root.querySelector('[data-kind-choice=xiangqi]'),option);option.click();assert.equal(picked,'xiangqi');
});
