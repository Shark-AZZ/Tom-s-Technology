import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {renderApp} from '../src/render.js';
import {renderBoard} from '../src/multi/board.js';
import {createGame} from '../shared/games/index.js';

function fixture(){const dom=new JSDOM('<div id="app"></div>'),{window}=dom,calls=[];window.matchMedia=()=>({matches:false});window.Element.prototype.getBoundingClientRect=function(){if(this.matches('.multi-cell'))return {x:parseFloat(this.style.left)*5,y:parseFloat(this.style.top)*5,width:40,height:40};return {x:0,y:0,width:40,height:40};};window.Element.prototype.animate=function(frames,options){let resolve;const finished=new Promise(r=>resolve=r),record={node:this,frames,options,finished,finish:resolve};calls.push(record);return record;};return {window,root:window.document.querySelector('#app'),calls};}
const html=(g,extra={})=>{const v=g.view('w');return renderBoard(v,{last:v.history.at(-1),motionContext:'test',...extra});};

test('every game and covered/kids variant slides live moves once with linear timing',()=>{
 for(const kind of ['chess','xiangqi','gomoku','army','jungle'])for(const variant of ['normal','hidden',...(kind==='gomoku'?[]:['kids'])]){
  const g=createGame({kind,hidden:variant==='hidden',kids:variant==='kids'});if(g.phase==='setup'){g.confirmSetup('w');g.confirmSetup('b');}
  const f=fixture();renderApp(f.root,html(g));const untouched=f.root.querySelectorAll('.multi-piece')[3];
  const move=g.moves({verbose:true}).find(m=>m.from)||g.moves({verbose:true})[0];g.move(move);renderApp(f.root,html(g));
  assert.ok(f.calls.length>0,kind+':'+variant);assert.ok(f.calls.every(c=>c.options.easing==='linear'));const count=f.calls.length;
  renderApp(f.root,html(g));assert.equal(f.calls.length,count,'ack/status must not replay movement');assert.equal(f.root.querySelectorAll('.multi-piece')[3],untouched,'other pieces stay mounted');
 }
});
test('both castling pieces travel, and capture moves also slide',()=>{
 for(const [fen,move,expected] of [['4k3/8/8/8/8/8/8/4K2R w K - 0 1',{from:'e1',to:'g1'},2],['4k3/8/8/8/8/8/p7/R3K3 w - - 0 1',{from:'a1',to:'a2'},1]]){
  const g=createGame(),f=fixture();g.load(fen);renderApp(f.root,html(g));g.move(move);renderApp(f.root,html(g));assert.equal(f.calls.filter(c=>c.node.matches('.multi-piece')).length,expected);
 }
});
test('army clash attacker reaches a surviving defender without moving the defender',async()=>{
 const g=createGame({kind:'army',open:true});g.phase='play';g.grid.fill(null);g.grid[25]={color:'w',type:'e',revealed:true};g.grid[30]={color:'b',type:'g',revealed:true};g.initial=g.raw();
 const f=fixture();renderApp(f.root,html(g));g.move({from:'a7',to:'a6'});renderApp(f.root,html(g));
 const ghost=f.root.querySelector('[data-transient-motion]');assert.ok(ghost);assert.equal(f.calls[0].node,ghost);assert.equal(f.root.querySelector('[data-sq="a6"] .token').textContent,'军长');
 renderApp(f.root,html(g));assert.equal(f.root.querySelector('[data-transient-motion]'),ghost);f.calls[0].finish();await Promise.resolve();assert.equal(f.root.querySelector('[data-transient-motion]'),null);
});
test('new games, rotation, restore and reduced motion do not animate a stale move',()=>{
 for(const change of ['context','rotation','reduced']){
  const g=createGame(),f=fixture();renderApp(f.root,html(g));g.move('e4');if(change==='reduced')f.window.matchMedia=()=>({matches:true});
  renderApp(f.root,html(g,change==='context'?{motionContext:'new'}:change==='rotation'?{rev:true}:change==='review'?{review:true}:{}));assert.equal(f.calls.length,0,change);
 }
 const g=createGame(),f=fixture();g.move('e4');renderApp(f.root,html(g));assert.equal(f.calls.length,0);
});
test('previous and next animate in opposite directions, including both castling pieces',()=>{
 const g=createGame(),f=fixture();g.load('4k3/8/8/8/8/8/8/4K2R w K - 0 1');const before=html(g);g.move({from:'e1',to:'g1'});const after=html(g);renderApp(f.root,after);
 renderApp(f.root,before);const back=f.calls.filter(c=>c.node.matches('.multi-piece'));assert.equal(back.length,2);assert.ok(back[0].frames[0].transform.includes('translate(125px'));
 renderApp(f.root,after);const forward=f.calls.filter(c=>c.node.matches('.multi-piece')).slice(2);assert.equal(forward.length,2);assert.ok(forward[0].frames[0].transform.includes('translate(-125px'));
});
test('reviewing a flip and placement fades the piece without inventing a travel square',()=>{
 for(const options of [{kind:'army',hidden:true},{kind:'gomoku'}]){
  const g=createGame(options),f=fixture(),before=html(g);g.move(g.moves({verbose:true})[0]);const after=html(g);renderApp(f.root,before);renderApp(f.root,after);assert.equal(f.calls[0].options.duration,180);
  const firstCount=f.calls.length;renderApp(f.root,before);assert.equal(f.calls.length,firstCount+1);const count=f.calls.length;renderApp(f.root,after);assert.equal(f.calls.length,count+1);
 }
});
test('an opponent hidden gomoku move does not reveal its coordinate through motion',()=>{
 const g=createGame({kind:'gomoku',hidden:true}),f=fixture();g.move(g.moves({verbose:true})[0]);renderApp(f.root,html(g));g.move(g.moves({verbose:true})[0]);renderApp(f.root,html(g));assert.equal(f.calls.length,0);
});
test('previous restores and slides back an attacker after both army pieces disappeared',()=>{
 const g=createGame({kind:'army',open:true});g.phase='play';g.grid.fill(null);g.grid[25]={color:'w',type:'z',revealed:true};g.grid[30]={color:'b',type:'g',revealed:true};g.initial=g.raw();
 const f=fixture(),before=html(g);g.move({from:'a7',to:'a6'});renderApp(f.root,html(g));renderApp(f.root,before);
 const moving=f.calls.filter(c=>c.node.matches('.multi-piece'));assert.equal(moving.length,1);assert.equal(moving[0].node.parentElement.dataset.sq,'a7');assert.equal(moving[0].options.easing,'linear');
});
