import test from 'node:test';import assert from 'node:assert/strict';import {JSDOM} from 'jsdom';
import {createGame} from '../shared/games/index.js';import {setupControls} from '../src/multi/setup.js';
import {clashOverlay} from '../src/multi/clash.js';

test('same-screen deployment has separate opposing controls and only the current side can change or confirm formation',()=>{
 const g=createGame({kind:'army'}),view=()=>g.view(g.setupReady.w?'b':'w');
 const render=()=>new JSDOM('<div class="player duel-top">'+setupControls(view(),{side:'b'})+'</div><div class="board"></div><div class="player">'+setupControls(view(),{side:'w'})+'</div>').window.document;
 let doc=render();assert.equal(doc.querySelectorAll('.army-setup button').length,4);assert.ok(doc.querySelector('[data-setup-side=b]').closest('.player').classList.contains('duel-top'));
 assert.ok([...doc.querySelectorAll('[data-setup-side=b] button')].every(b=>b.disabled));assert.ok([...doc.querySelectorAll('[data-setup-side=w] button')].every(b=>!b.disabled));
 g.confirmSetup('w');doc=render();assert.ok([...doc.querySelectorAll('[data-setup-side=w] button')].every(b=>b.disabled));assert.match(doc.querySelector('[data-setup-side=w] .setup-confirm').textContent,/已确认/);assert.ok([...doc.querySelectorAll('[data-setup-side=b] button')].every(b=>!b.disabled));
 g.confirmSetup('b');assert.equal(setupControls(view()),'');
});

test('online deployment controls remain independent and dual PK shows identical ranks in opposite directions',()=>{
 const g=createGame({kind:'army'}),v=g.view('b');let doc=new JSDOM(setupControls(v,{side:'b',activeSide:'b'})).window.document;
 assert.ok([...doc.querySelectorAll('button')].every(b=>!b.disabled));assert.ok([...doc.querySelectorAll('button')].every(b=>b.dataset.side==='b'));
 const clash={expiresAt:3000,pieces:[{color:'w',type:'k'},{color:'b',type:'g'}]};
 doc=new JSDOM(clashOverlay(clash,{now:1000,dual:true})).window.document;assert.equal(doc.querySelectorAll('.clash-card').length,2);assert.equal(doc.querySelector('.clash-top').textContent,doc.querySelector('.clash-bottom').textContent);assert.equal(doc.querySelectorAll('.clash-piece').length,4);
 assert.equal(clashOverlay(clash,{now:3000,dual:true}),'');
});
