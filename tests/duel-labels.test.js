import test from 'node:test';import assert from 'node:assert/strict';import {JSDOM} from 'jsdom';import {createGame} from '../shared/games/index.js';import {renderBoard} from '../src/multi/board.js';
import {readFileSync} from 'node:fs';

test('opposing player and control rows rotate exactly once in normal and fullscreen play',()=>{
 const css=['style.css','board-fullscreen.css','setup.css'].map(file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8')).join('\n');
 for(const fullscreen of [false,true])for(const duel of [false,true]){
  const dom=new JSDOM(`<html class="${fullscreen?'board-fullscreen':''}"><head><style>${css}</style></head><body><section class="game ${duel?'duel-mode':''}"><nav class="game-controls duel-top"></nav><div class="player duel-top"><div class="army-setup"><button>确认布阵</button></div></div><div class="board-shell"></div><div class="player"></div><nav class="game-controls"></nav></section></body></html>`);
  for(const row of dom.window.document.querySelectorAll('.player,.game-controls')){
   const style=dom.window.getComputedStyle(row),top=duel&&row.classList.contains('duel-top');
   assert.equal(style.transform,top?'rotate(180deg)':'');assert.ok(!style.rotate||style.rotate==='none','must not add a second rotation');
  }
  dom.window.close();
 }
});
test('same-screen opposing board rotates upper terrain, coordinates and river label only for the opponent',()=>{for(const kind of ['xiangqi','army','jungle','chess','gomoku']){const v=createGame({kind}).view('w'),doc=new JSDOM(renderBoard(v,{dual:true})).window.document;assert.equal(doc.querySelectorAll('.file.top-file.opposite-label').length,v.width);assert.ok(doc.querySelector('.rank.opposite-label'));for(const square of doc.querySelectorAll('[data-sq]')){const y=v.height-Number(square.dataset.sq.slice(1)),label=square.querySelector('.terrain-label');if(label)assert.equal(label.classList.contains('opposite-label'),y<v.height/2);}if(kind==='xiangqi')assert.equal([...doc.querySelectorAll('.board-lines text')].find(n=>n.textContent==='汉 界').getAttribute('transform'),'rotate(180 67 50.8)');const regular=new JSDOM(renderBoard(v)).window.document;assert.equal(regular.querySelectorAll('.opposite-label').length,0);}});
