import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {createGame} from '../shared/games/index.js';
import {settingsForMode,kindList} from '../shared/games/catalog.js';
import {createModePreferences} from '../src/mode-preferences.js';
import {renderBoard} from '../src/multi/board.js';
import {locate,piece} from '../shared/games/common.js';

test('army defaults are flip for practice and dark for every competitive mode; open is practice only',()=>{
 for(const mode of ['practice','duel','ai','battle','online'])for(const kind of kindList){
  const o=settingsForMode({kind},mode,{defaults:true});assert.equal(o.hidden,kind==='army'&&mode==='practice');
  if(kind==='army')assert.equal(!!settingsForMode({kind,open:true},mode).open,mode==='practice');
  else assert.equal(o.open,undefined);
 }
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 let prefs=createModePreferences(storage);prefs.set('practice',{kind:'army',hidden:false});prefs.set('duel',{kind:'army',kids:true});
 prefs=createModePreferences(storage);assert.equal(prefs.get('practice','army').open,true);assert.equal(prefs.get('duel','army').kids,true);
 assert.deepEqual(prefs.get('ai','army'),{kind:'army',hidden:false});assert.equal(prefs.get('practice','xiangqi').hidden,false);
});

test('practice keeps piece orientation while duel faces the current mover, including every children variant and reversed seats',()=>{
 for(const mode of ['practice','duel'])for(const kind of kindList)for(const variant of [{hidden:false},{hidden:true},...(kind==='gomoku'?[]:[{kids:true}])]){
  const g=createGame({kind,...variant});if(g.phase==='setup'){g.confirmSetup('w');g.confirmSetup('b');}
  if(g.kids||(['army','jungle'].includes(kind)&&g.hidden))for(let i=0;i<2;i++)g.move(g.moves({verbose:true}).find(m=>m.kind==='flip'));
  if(kind==='gomoku'){g.move({kind:'place',to:'h8'});g.move({kind:'place',to:'j8'});}
  for(const side of ['w','b'])for(const bottom of ['w','b'])for(const rev of [false,true]){
   const v={...g.view(side),side},doc=new JSDOM(renderBoard(v,{dual:mode==='duel',faceTurn:mode==='duel',bottomColor:bottom,rev})).window.document;
   const pieces=[...doc.querySelectorAll('.multi-piece')].filter(n=>n.textContent||n.children.length);
   assert.ok(pieces.length);assert.ok(pieces.every(n=>n.classList.contains('opposite')===(mode==='duel'&&side!==bottom)),[mode,kind,JSON.stringify(variant),side,bottom,rev].join('/'));doc.defaultView.close();
  }
 }
});

test('army open shows both ranks, dark reveals only own ranks, and all ended review frames reveal identities',()=>{
 const open=createGame(settingsForMode({kind:'army'},'practice'));assert.ok(open.view('w').grid.filter(Boolean).every(p=>p.type!=='?'));
 const dark=createGame(settingsForMode({kind:'army'},'duel'));assert.equal(dark.view('w').grid.filter(p=>p?.type==='?').length,25);
 for(const hidden of [false,true]){
  const g=createGame({kind:'army',hidden});if(g.phase==='setup'){g.confirmSetup('w');g.confirmSetup('b');}
  for(let n=0;n<2;n++)g.move(g.moves({verbose:true})[0]);
  assert.ok(g.view('w',0).grid.some(p=>p?.type==='?'));
  for(let ply=0;ply<=g.log.length;ply++)for(const viewer of ['w','b']){
   const v=g.view(viewer,ply,{reveal:true});assert.ok(v.grid.filter(Boolean).every(p=>p.type!=='?'&&p.revealed));
   assert.ok(v.history.every(m=>m.kind==='flip'||m.piece));
  }
 }
});

test('natural end reveals earlier hidden frames and secret captures are public only after end',()=>{
 const g=createGame({kind:'army'});g.phase='play';g.grid.fill(null);
 for(const [sq,color,type] of [['a6','w','e'],['a7','b','f'],['b1','w','f'],['e10','b','k']])g.grid[locate(g,sq)]=piece(color,type);
 g.initial=g.raw();g.move({from:'a6',to:'a7'});assert.equal(g.outcome().winner,'w');
 assert.ok(g.view('b',0).grid.filter(Boolean).every(p=>p.type!=='?'));
 assert.equal(g.view('b').history[0].captured,'f');
 const dark=createGame({kind:'gomoku',hidden:true});dark.move({kind:'place',to:'h8'});
 assert.equal(dark.view('b').history[0].to,undefined);assert.equal(dark.view('b',1,{reveal:true}).history[0].to,'h8');
});
