import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {createWarmEngine} from '../src/warm-engine.js';
import {analyzeUci} from '../server/stockfish-uci.js';
import fs from 'node:fs';
import {swapPlayers} from '../server/swap.js';

test('warm engine keeps its search cache between turns, skips repeated Hash resizing and destroys cancelled transports',async()=>{
 let created=0,closed=0,commands=[],handlers=[];const warm=createWarmEngine((line)=>{created++;handlers.push(line);return {send:command=>{commands.push(command);queueMicrotask(()=>{if(command==='uci')line('uciok');if(command==='isready')line('readyok');if(command.startsWith('go '))line('info depth 24 score cp 12 pv e2e4 e7e5\nbestmove e2e4');});},close:()=>closed++};});
 await analyzeUci(warm,new Chess().fen(),'maximum');await analyzeUci(warm,new Chess().fen(),'maximum');assert.equal(created,1);assert.equal(closed,0);assert.equal(commands.filter(c=>c==='setoption name Hash value 64').length,1);assert.equal(commands.filter(c=>c==='go movetime 2400').length,2);
 const lease=warm(()=>{},()=>{});lease.close(Error('cancelled'));assert.equal(closed,1);let received=0;warm(()=>received++,()=>{});handlers[0]('bestmove e2e4');assert.equal(received,0);assert.equal(created,2);
});
test('selected F sound is a short unclipped mono PCM WAV compatible with mobile audio decoders',()=>{const buffer=fs.readFileSync(new URL('../src/assets/sounds/wood-F.wav',import.meta.url));assert.equal(buffer.toString('ascii',0,4),'RIFF');assert.equal(buffer.toString('ascii',8,12),'WAVE');assert.equal(buffer.readUInt16LE(20),1);assert.equal(buffer.readUInt16LE(22),1);assert.equal(buffer.readUInt32LE(24),16000);assert.equal(buffer.readUInt16LE(34),16);assert.ok(buffer.length>4000&&buffer.length<16000);let peak=0;for(let i=44;i<buffer.length;i+=2)peak=Math.max(peak,Math.abs(buffer.readInt16LE(i)));assert.ok(peak>25000&&peak<32767);});

test('swapping always restarts the game clock while preserving identities and readiness and clearing moves and hint time',()=>{const room={chess:new Chess(),players:[{token:'a',color:'w',ready:true},{token:'b',color:'b',ready:true}],started:true,createdAt:1000,clock:{turnMs:5000},hints:{w:{}},pending:{kind:'swap'}};assert.equal(swapPlayers(room,2000),false);assert.equal(room.createdAt,2000);assert.equal(room.clock,null);assert.equal(room.players[0].token,'a');assert.equal(room.players[0].color,'b');assert.equal(room.started,true);room.chess.move('e4');room.chess.move('e5');room.clock={turnMs:10000};room.hints={w:{used:1}};assert.equal(swapPlayers(room,4000),true);assert.equal(room.chess.history().length,0);assert.equal(room.createdAt,4000);assert.equal(room.clock,null);assert.equal(room.hints,null);assert.equal(room.players[0].color,'w');});
