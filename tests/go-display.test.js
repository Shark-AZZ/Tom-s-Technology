import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {createGame} from '../shared/games/index.js';
import {locate} from '../shared/games/common.js';
import {positionKey,score} from '../shared/games/go.js';
import {goPositionInfo,goScoreLabel} from '../src/multi/go-position.js';
import {renderBoard} from '../src/multi/board.js';
import {hintTextLayout,createPlayerHintLayout} from '../src/player-hint-layout.js';

function sparse(rows){const g=createGame({kind:'go'});for(const [sq,color] of rows)g.grid[locate(g,sq)]={color,type:'s',revealed:true};g.go.seen=[positionKey(g)];g.initial=g.raw();return g;}
test('Go placement marks suicide and ko on empty intersections, can be hidden and stay off occupied pieces',()=>{
 const g=sparse([['a2','b'],['b1','b'],['c2','b'],['b3','b']]),view=g.view('w');const doc=new JSDOM(renderBoard(view)).window.document;
 assert.ok(doc.querySelector('[data-sq="b2"] .go-forbidden'));assert.match(doc.querySelector('[data-sq="b2"]').getAttribute('aria-label'),/不可落子/);
 assert.equal(doc.querySelector('[data-sq="a2"] .go-forbidden'),null);
 assert.equal(new JSDOM(renderBoard(view,{goHints:false})).window.document.querySelector('.go-forbidden'),null);
 assert.equal(new JSDOM(renderBoard(view,{review:true})).window.document.querySelector('.go-forbidden'),null);
 const ko=sparse([['b2','b'],['a2','w'],['c2','w'],['b1','w'],['a3','b'],['c3','b'],['b4','b']]);ko.move({kind:'place',to:'b3'});assert.ok(goPositionInfo(ko.view('b')).blocked.has('b2'));doc.defaultView.close();
});
test('live Go score includes komi, updates captures and undo, avoids awarding the empty board at move one',()=>{
 const g=createGame({kind:'go'});const empty=goPositionInfo(g.view('w'));assert.deepEqual(empty.points,{w:0,b:7.5});g.move({kind:'place',to:'d4'});const first=goPositionInfo(g.view('w'));assert.ok(first.points.w>0&&first.points.w<50);assert.equal(first.stones.w,1);
 const capture=sparse([['a1','b'],['b1','w']]);capture.move({kind:'place',to:'a2'});const info=goPositionInfo(capture.view('w'));assert.equal(info.captures.w,1);assert.match(goScoreLabel(info,'w'),/提1/);assert.equal(goPositionInfo(capture.view('w')),info);
 capture.undo();assert.equal(goPositionInfo(capture.view('w')).captures.w,0);
 g.move({kind:'pass',to:'pass'});g.move({kind:'pass',to:'pass'});const final=goPositionInfo(g.view('w'));assert.equal(final.final,true);assert.deepEqual(final.points,score(g));assert.match(goScoreLabel(final,'b'),/^数 /);
});
const measure=(text,size)=>[...text].reduce((n,c)=>n+(c.charCodeAt(0)>255?size:size*.52),0);
test('hint layout prefers a readable single line, then small two-line text without scrolling',()=>{
 assert.equal(hintTextLayout('轮到本方，请落子。',180,measure).lines,1);
 const small=hintTextLayout('轮到本方，请落子。',85,measure);assert.equal(small.lines,1);assert.ok(small.size>=9&&small.size<=11);
 const long=hintTextLayout('建议 棋子（d4）。检查气与断点，兼顾提子、连接和围空。',150,measure);assert.equal(long.lines,2);assert.ok(long.size>=8.5&&long.size<=10.5);
});
test('actual requested hints use fitting rather than bypassing layout',()=>{
 const dom=new JSDOM('<section class="game"><div class="player has-hint"><div class="player-info"><span class="player-hint"><span data-player-hint-base>建议 棋子（d4）。检查气与断点，兼顾提子、连接和围空。</span></span></div></div></section>'),win=dom.window,doc=win.document;
 Object.defineProperty(doc.querySelector('.player-info'),'clientWidth',{value:150});Object.defineProperty(doc.querySelector('.player-hint'),'clientHeight',{value:22});
 win.HTMLCanvasElement.prototype.getContext=()=>({font:'',measureText(text){return {width:measure(text,parseFloat(this.font.match(/([\d.]+)px/)?.[1]||11))};}});win.requestAnimationFrame=fn=>fn();
 const fit=createPlayerHintLayout(doc,win);fit();assert.ok(doc.querySelector('.player').classList.contains('hint-two-lines'));assert.ok(parseFloat(doc.querySelector('[data-player-hint-base]').style.fontSize)>=8.5);
 doc.querySelector('[data-player-hint-base]').textContent='轮到你落子。';fit();assert.ok(doc.querySelector('.hint-single-line'));assert.equal(doc.querySelector('.player').classList.contains('hint-two-lines'),false);dom.window.close();
});
