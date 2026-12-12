import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {analyzeUci} from '../server/stockfish-uci.js';
import {builtinMove} from '../src/stockfish-client.js';
import {createGame} from '../shared/games/index.js';
import {locate,piece} from '../shared/games/common.js';
import {searchPosition,pickGameCandidate} from '../shared/games/search.js';

test('built-in levels command different native skill and depth; hints keep unrestricted analysis',async()=>{
 for(const [level,skill,depth] of [['easy',0,1],['normal',2,3],['hard',10,12],['maximum',20,null]]){
  const commands=[];await analyzeUci(line=>({close(){},send(c){commands.push(c);queueMicrotask(()=>{if(c==='uci')line('uciok');else if(c==='isready')line('readyok');else if(c.startsWith('go'))line('info depth 3 score cp 10 pv e2e4\nbestmove e2e4');});}}),new Chess().fen(),level,{builtin:true});
  assert.ok(commands.includes('setoption name Skill Level value '+skill));assert.ok(commands.includes('setoption name MultiPV value '+(level==='easy'?8:level==='normal'?6:1)));
  assert.equal(commands.some(c=>c.startsWith('go depth '+depth+' ')),depth!==null);
  assert.equal(commands.includes('ucinewgame'),level!=='maximum');
 }
});
test('the browser respects a weakened engines bestmove instead of replacing it with its strongest scored variation',async()=>{
 const names=['Worker','document'],saved=names.map(k=>Object.getOwnPropertyDescriptor(globalThis,k));
 Object.defineProperty(globalThis,'document',{configurable:true,value:{baseURI:'http://localhost/'}});
 Object.defineProperty(globalThis,'Worker',{configurable:true,value:class{postMessage(c){queueMicrotask(()=>{const text=c==='uci'?'uciok':c==='isready'?'readyok':c.startsWith('go')?'info depth 3 score cp 30 pv e2e4\nbestmove a2a3':null;if(text)this.onmessage({data:text});});}terminate(){}}});
 try{assert.deepEqual((await builtinMove(new Chess().fen(),'easy',{rng:()=>.99})).move,{from:'a2',to:'a3'});}finally{names.forEach((k,i)=>saved[i]?Object.defineProperty(globalThis,k,saved[i]):delete globalThis[k]);}
});
test('custom-game beginner plays short-sightedly while normal spots a direct recapture',()=>{
 const g=createGame({kind:'xiangqi'});g.grid.fill(null);
 for(const [sq,color,type] of [['e1','w','k'],['e10','b','k'],['e5','w','p'],['a3','w','r'],['a5','b','p'],['b5','b','r']])g.grid[locate(g,sq)]=piece(color,type);
 g.side='w';g.phase='play';g.initial=g.raw();
 const easy=searchPosition(g,'easy',{budget:800,rng:()=>0});assert.equal(easy.depth,1);assert.deepEqual([easy.move.from,easy.move.to],['a3','a5']);
 const normal=searchPosition(g,'normal',{budget:800,rng:()=>0});assert.ok(normal.depth>=2);assert.ok(!(normal.move.from==='a3'&&normal.move.to==='a5'));
});
test('beginner tolerates a small loss, normal restricts errors, hard and maximum never randomize',()=>{
 const rows=[{a:'best',value:100},{a:'slightly-weaker',value:50},{a:'careless',value:-300},{a:'losing',value:-900}];
 assert.equal(pickGameCandidate(rows,'easy',()=>.99).a,'careless');assert.equal(pickGameCandidate(rows,'normal',()=>.99).a,'slightly-weaker');
 for(const level of ['hard','maximum'])assert.equal(pickGameCandidate(rows,level,()=>{throw Error('must not weaken');}).a,'best');
 assert.equal(pickGameCandidate([{a:'mate',value:9999999},{a:'miss',value:9999900}],'easy',()=>.99).a,'mate');
});
