import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {createGame} from '../shared/games/index.js';
import {renderBoard} from '../src/multi/board.js';
test('each game and covered variant has one centered start layer outside its cells',()=>{
 for(const kind of ['chess','xiangqi','gomoku','army','jungle'])for(const hidden of [false,true]){
  const game=createGame({kind,hidden}),html=renderBoard(game.view('w'),{start:true,startAction:'start-local',startLabel:'开始对战',startOpposite:true});
  const doc=new JSDOM(html).window.document,board=doc.querySelector('.multi-board'),start=doc.querySelector('.battle-start');
  assert.equal(start.parentElement.className,'board-start-overlay');assert.equal(start.parentElement.parentElement,board);
  assert.equal(doc.querySelectorAll('.battle-start').length,1);assert.equal(start.closest('.multi-cell'),null);
  assert.ok(start.classList.contains('start-opposite'));assert.equal(start.dataset.action,'start-local');
 }
});
