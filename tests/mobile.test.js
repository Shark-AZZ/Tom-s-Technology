import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {piece} from '../src/pieces.js';
import {withReadyIntent} from '../src/readiness.js';
import {playerHint} from '../src/player-hint.js';

test('first-move greeting changes with turn, capture, check and game result',()=>{
 const d={started:true,players:[{online:true},{online:true}],history:[],turn:'w'};
 assert.equal(playerHint(d,'w'),'准备好，走出你的第一步。');
 d.history=[{color:'w',san:'e4'}];d.turn='b';
 assert.match(playerHint(d,'w'),/等待对方回应/);assert.match(playerHint(d,'b'),/思考/);
 d.history[0].captured='p';assert.match(playerHint(d,'w'),/吃子/);
 d.check=true;assert.match(playerHint(d,'b'),/必须先解将/);assert.match(playerHint(d,'w'),/已将军/);
 d.result={text:'白方获胜 · 将死'};assert.match(playerHint(d,'w'),/白方获胜/);
});
test('all twelve pieces have distinct valid PNGs with fixed dimensions',()=>{const hashes=new Set();for(const color of 'wb')for(const type of 'pnbrqk'){const png=fs.readFileSync(new URL(`../src/assets/pieces/${color}${type}.png`,import.meta.url));assert.equal(png.subarray(1,4).toString(),'PNG');assert.equal(png.readUInt32BE(16),192);assert.equal(png.readUInt32BE(20),192);hashes.add(createHash('sha256').update(png).digest('hex'));assert.match(piece(type,color),/<img /);assert.ok(!piece(type,color).includes('<svg'));}assert.equal(hashes.size,12);});
test('opponent update cannot cancel a local ready intent before acknowledgement',()=>{const server={started:false,players:[{color:'w',ready:false,help:true},{color:'b',ready:true,help:true}]};const intent={ready:true,help:false};const view=withReadyIntent(server,'w',intent);assert.equal(view.players[0].ready,true);assert.equal(view.players[0].help,false);assert.equal(server.players[0].ready,false);assert.equal(withReadyIntent({...server,started:true},'w',intent).players[0].ready,false);});
