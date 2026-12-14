import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../shared/games/index.js';
import {searchArmyFormation} from '../shared/games/army-formation.js';
import {inventory,validSetup} from '../shared/games/army.js';
test('maximum deployment searches actual opening replies and returns a legal private formation within its work budget',()=>{
 for(const side of ['w','b']){
  const progress=[],began=Date.now(),result=searchArmyFormation(side,{maxMs:1600,onProgress:p=>progress.push(p)});
  assert.ok(Date.now()-began<3500);
  assert.equal(result.formation.length,25);assert.ok(result.nodes>0);
  assert.ok(result.completed>0);assert.equal(result.source,'内置 AI · 满级');
  assert.ok(progress.some(p=>p.completed>0&&Number.isFinite(p.etaMs)&&p.etaMs>=0));
  const g=createGame({kind:'army'}),enemy=JSON.stringify(g.grid.filter(p=>p?.color!==side));
  g.setSetupFormation(side,result.formation);assert.ok(validSetup(g,side));
  const counts={};for(const row of result.formation)counts[row.type]=(counts[row.type]||0)+1;
  assert.deepEqual(counts,inventory);
  assert.equal(JSON.stringify(g.grid.filter(p=>p?.color!==side)),enemy);
  assert.equal(g.setupReady[side],false);
 }
});
