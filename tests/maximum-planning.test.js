import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {analyzeUci} from '../server/stockfish-uci.js';
import {searchPositionKeys} from '../shared/games/search-position-key.js';
import {createGame} from '../shared/games/index.js';
import {piece,locate,sameAction} from '../shared/games/common.js';
import {searchPosition} from '../shared/games/search.js';
import {maximumBudget} from '../shared/games/think-budget.js';

test('maximum native search extends an unsettled losing position beyond its initial work budget and remains cancellable',async t=>{
 t.mock.timers.enable({apis:['setTimeout','Date'],now:1000});const commands=[];
 const pending=analyzeUci(line=>({close(){},send(command){commands.push(command);if(command==='uci')line('uciok');else if(command==='isready')line('readyok');else if(command==='go infinite')line('info depth 4 score cp -350 pv e2e4 e7e5');else if(command==='stop')line('bestmove e2e4');}}),'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1','maximum',{time:100});
 t.mock.timers.tick(100);assert.ok(commands.includes('go infinite'));assert.equal(commands.includes('stop'),false);t.mock.timers.tick(200);await pending;assert.ok(commands.includes('stop'));
});
test('search identities retain cover, en-passant and quiet-rule state while ignoring physical IDs',()=>{
 const g=createGame({kind:'xiangqi'}),original=searchPositionKeys(g);g.grid=g.grid.map(p=>p?{...p,id:'other-id'}:p);assert.deepEqual(searchPositionKeys(g),original);
 g.quiet++;assert.equal(searchPositionKeys(g).repetition,original.repetition);assert.notEqual(searchPositionKeys(g).search,original.search);g.quiet--;
 g.ep='a3';assert.notEqual(searchPositionKeys(g).search,original.search);delete g.ep;
 g.grid.find(Boolean).cover='p';assert.notEqual(searchPositionKeys(g).repetition,original.repetition);
});
test('maximum keeps searching an inferior chess position rather than treating a stable loss as a reason to stop',async()=>{
 for(const cp of [-350,350]){let time=0;const commands=[];
  await analyzeUci(line=>({close(){},send(command){commands.push(command);queueMicrotask(()=>{if(command==='uci')line('uciok');else if(command==='isready')line('readyok');else if(command.startsWith('go')){for(let depth=16;depth<=27;depth++){time+=180;line(`info depth ${depth} score cp ${cp} pv e2e4 e7e5 g1f3`);}line('bestmove e2e4');}});}}),new Chess().fen(),'maximum',{now:()=>time});
  assert.equal(commands.includes('stop'),cp>0);
 }
});
test('maximum finds immediate objective wins in army and jungle without confusing them with an expiring quiet counter',()=>{
 const positions=[['army',[['a11','w','e'],['a12','b','f'],['b1','w','f'],['e6','b','l']],{from:'a11',to:'a12'}],['jungle',[['d8','w','c'],['g9','b','l']],{from:'d8',to:'d9'}]];
 for(const [kind,placements,expected] of positions){const g=createGame({kind});g.grid.fill(null);g.phase='play';g.setupReady={w:true,b:true};g.assigned=true;g.quiet=199;for(const [sq,color,type] of placements)g.grid[locate(g,sq)]=piece(color,type);g.initial=g.raw();const before=g.fen(),r=searchPosition(g,'maximum',{budget:150,depth:2});assert.ok(sameAction(r.move,expected),kind+JSON.stringify(r.move));assert.equal(g.fen(),before);assert.ok(r.score>9999000);}
});
test('maximum planning budgets reserve more work for goal threats and late hidden information',()=>{
 const jungle=createGame({kind:'jungle'}),opening=maximumBudget(jungle);jungle.grid.fill(null);jungle.grid[locate(jungle,'d8')]=piece('w','c');assert.ok(maximumBudget(jungle)>opening);
 const army=createGame({kind:'army',hidden:true}),view=army.view('w'),many=maximumBudget(view);view.grid=view.grid.map((p,i)=>p&&i>2?{...p,type:'l',revealed:true}:p);assert.ok(maximumBudget(view)>many);
});
