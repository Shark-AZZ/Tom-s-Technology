import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {createWarmEngine} from '../src/warm-engine.js';
import {analyzeUci} from '../server/stockfish-uci.js';
import {woodenSamples} from '../src/sound.js';
import {swapPlayers} from '../server/swap.js';

test('warm engine keeps its search cache between turns, skips repeated Hash resizing and destroys cancelled transports',async()=>{
 let created=0,closed=0,commands=[],handlers=[];const warm=createWarmEngine((line)=>{created++;handlers.push(line);return {send:command=>{commands.push(command);queueMicrotask(()=>{if(command==='uci')line('uciok');if(command==='isready')line('readyok');if(command.startsWith('go '))line('info depth 24 score cp 12 pv e2e4 e7e5\nbestmove e2e4');});},close:()=>closed++};});
 await analyzeUci(warm,new Chess().fen(),'maximum');await analyzeUci(warm,new Chess().fen(),'maximum');assert.equal(created,1);assert.equal(closed,0);assert.equal(commands.filter(c=>c==='setoption name Hash value 64').length,1);assert.equal(commands.filter(c=>c==='go movetime 2200').length,2);
 const lease=warm(()=>{},()=>{});lease.close(Error('cancelled'));assert.equal(closed,1);let received=0;warm(()=>received++,()=>{});handlers[0]('bestmove e2e4');assert.equal(received,0);assert.equal(created,2);
});
test('wooden collision sound has a short, normalized impact and quickly decays instead of sustaining an electronic tone',()=>{const samples=woodenSamples();assert.equal(samples.length,7056);assert.ok(samples.every(Number.isFinite));assert.ok(Math.max(...samples.map(Math.abs))<=.901);const energy=(a,b)=>samples.slice(a,b).reduce((n,x)=>n+x*x,0)/(b-a);assert.ok(energy(0,900)>energy(4000,5000)*100);});
test('swapping preserves identities and game readiness, while restarting a played board clears moves, hints and thinking time',()=>{const room={chess:new Chess(),players:[{token:'a',color:'w',ready:true},{token:'b',color:'b',ready:true}],started:true,createdAt:1000,clock:{turnMs:5000},hints:{w:{}},pending:{kind:'swap'}};assert.equal(swapPlayers(room,2000),false);assert.equal(room.createdAt,1000);assert.equal(room.players[0].token,'a');assert.equal(room.players[0].color,'b');assert.equal(room.started,true);room.chess.move('e4');room.chess.move('e5');room.clock={turnMs:10000};room.hints={w:{used:1}};assert.equal(swapPlayers(room,4000),true);assert.equal(room.chess.history().length,0);assert.equal(room.createdAt,4000);assert.equal(room.clock,null);assert.equal(room.hints,null);assert.equal(room.players[0].color,'w');});
