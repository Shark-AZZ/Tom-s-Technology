import test from 'node:test';import assert from 'node:assert/strict';
import {createGame} from '../shared/games/index.js';
import {freshShuffle,arrangementKey} from '../shared/games/random.js';
import {validSetup} from '../shared/games/army.js';

test('fresh shuffle samples unseen candidates and prefers fewer same-position identities',()=>{
 const items=['a','b','c'].map(type=>({color:'w',type})),used=new Set(['@last:test:'+JSON.stringify(['w:a','w:b','w:c'])]);
 const choices=[2,1,0,0];let i=0;const result=freshShuffle(items,{used,key:a=>'test:'+a.map(p=>p.type).join(''),random:n=>choices[i++%choices.length]%n});
 assert.deepEqual(result.map(p=>p.type),['b','c','a']);assert.equal(used.size,2);
});

test('all random variants retain inventory and never repeat whole layouts after ledger reload',()=>{
 let used=new Set();const variants=['chess','xiangqi','army','jungle'].flatMap(kind=>[{kind,hidden:true},{kind,kids:true}]);variants.push({kind:'army'});
 for(const o of variants){let previous=null;const seen=new Set();let matches=0,total=0;
  for(let n=0;n<14;n++){
   const g=createGame({...o,used}),signature=arrangementKey(g.grid);assert.ok(!seen.has(signature));seen.add(signature);
   if(o.kind==='army'&&!o.hidden&&!o.kids)assert.ok(validSetup(g,'w')&&validSetup(g,'b'));
   if(previous)for(let i=0;i<g.grid.length;i++)if(g.grid[i]){total++;if(previous[i]===g.grid[i].color+':'+g.grid[i].type)matches++;}
   previous=g.grid.map(p=>p?p.color+':'+p.type:null);used=new Set(JSON.parse(JSON.stringify([...used])));
  }
  assert.ok(matches/total<.35,JSON.stringify(o)+' matches '+matches+'/'+total);
 }
});
test('maximum formation search keeps legal inventory, hidden opponents and fresh deployments',()=>{
 const g=createGame({kind:'army'}),opponent=JSON.stringify(g.grid.filter(p=>p?.color==='b'));
 const inventory=()=>g.grid.filter(p=>p?.color==='w').map(p=>p.type).sort().join(',');
 const original=inventory(),seen=new Set();
 for(let i=0;i<10;i++){
  g.confirmSetup('w',true);
  assert.ok(validSetup(g,'w'));assert.equal(inventory(),original);
  assert.equal(JSON.stringify(g.grid.filter(p=>p?.color==='b')),opponent);
  assert.equal(g.setupReady.w,false);
  const signature=arrangementKey(g.grid);assert.equal(seen.has(signature),false);seen.add(signature);
  assert.equal(g.view('w').grid.filter(p=>p?.type==='?').length,25);
 }
});
