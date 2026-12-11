import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {analyzeUci} from '../server/stockfish-uci.js';
import {analyzeNode} from '../server/stockfish-node.js';
import {strongestLevel,pickCandidate} from '../server/ai-profiles.js';
import {builtinMove} from '../src/stockfish-client.js';
import {chooseAi} from '../server/ai-engine.js';

test('maximum analysis removes depth and strength caps and concentrates on one principal variation',async()=>{
 const commands=[];
 const result=await analyzeUci(line=>({close(){},send(command){commands.push(command);queueMicrotask(()=>{if(command==='uci')line('uciok');else if(command==='isready')line('readyok');else if(command.startsWith('go '))line('info depth 28 score cp 25 pv e2e4 e7e5\nbestmove e2e4');});}}),new Chess().fen(),strongestLevel);
 for(const command of ['setoption name Skill Level value 20','setoption name UCI_LimitStrength value false','setoption name MultiPV value 1','setoption name Hash value 64','go movetime 2400'])assert.ok(commands.includes(command),command);
 assert.equal(result.best,'e2e4');assert.ok(!commands.some(c=>c.startsWith('go depth ')));
 const best=pickCandidate([{uci:'e2e4',cp:30},{uci:'d2d4',cp:10}],strongestLevel,()=>{throw Error('Maximum must not randomize moves');});assert.equal(best.uci,'e2e4');
});

test('maximum browser AI follows final bestmove even if an earlier scored line differs',async()=>{
 const keys=['Worker','document'],saved=keys.map(k=>Object.getOwnPropertyDescriptor(globalThis,k));
 Object.defineProperty(globalThis,'document',{configurable:true,value:{baseURI:'http://localhost/'}});
 Object.defineProperty(globalThis,'Worker',{configurable:true,value:class {
  postMessage(command){queueMicrotask(()=>{const line=command==='uci'?'uciok':command==='isready'?'readyok':command.startsWith('go ')?'info depth 28 score cp 90 pv d2d4 d7d5\nbestmove e2e4':null;if(line)this.onmessage({data:line});});}
  terminate(){}
 }});
 try{assert.deepEqual((await builtinMove(new Chess().fen(),strongestLevel)).move,{from:'e2',to:'e4'});}finally{keys.forEach((k,i)=>saved[i]?Object.defineProperty(globalThis,k,saved[i]):delete globalThis[k]);}
});

test('maximum native engine retains a forced mate',async()=>{
 const c=new Chess();for(const m of ['e4','e5','Nf3','Nc6','Bc4','d6','Nc3','Bg4','h3','Bh5','Nxe5','Bxd1'])c.move(m);
 const result=await analyzeNode(c.fen(),strongestLevel);assert.equal(result.best,'c4f7');c.move({from:'c4',to:'f7'});assert.ok(c.isCheck());assert.ok(result.rows.find(r=>r.uci===result.best).mate>0);
});

test('Ark Seed battle enables full reasoning without changing ordinary AI request options',async()=>{
 const previous=globalThis.fetch,requests=[];
 globalThis.fetch=async(url,options)=>{requests.push(JSON.parse(options.body));return {ok:true,json:async()=>({choices:[{message:{content:'{"move":"e2e4"}'}}]})};};
 const settings={enabled:true,baseUrl:'https://ark.cn-beijing.volces.com/api/v3',model:'doubao-seed-2-1-lite-260915',apiKey:'test-only',difficulty:'maximum',battle:true};
 try{await chooseAi(new Chess().fen(),settings);const battle=requests[0];assert.equal(battle.thinking.type,'enabled');assert.equal(battle.reasoning_effort,'max');assert.equal(battle.max_completion_tokens,16384);assert.ok(!('max_tokens' in battle));assert.match(battle.messages[0].content,/full strength/);assert.equal(JSON.parse(battle.messages[1].content).difficulty,'maximum');
  await chooseAi(new Chess().fen(),{...settings,battle:false,difficulty:'easy'});const ordinary=requests[1];assert.equal(ordinary.thinking.type,'disabled');assert.equal(ordinary.temperature,.95);assert.ok(!('reasoning_effort' in ordinary));
  for(const [difficulty,effort] of [['normal','medium'],['hard','high'],['easy',null]]){await chooseAi(new Chess().fen(),{...settings,difficulty});const body=requests.at(-1);assert.equal(JSON.parse(body.messages[1].content).difficulty,difficulty);assert.equal(body.reasoning_effort,effort||undefined);assert.equal(body.thinking.type,effort?'enabled':'disabled');}
  await chooseAi(new Chess().fen(),{...settings,battle:false});assert.equal(requests.at(-1).reasoning_effort,'max');
 }finally{globalThis.fetch=previous;}
});
