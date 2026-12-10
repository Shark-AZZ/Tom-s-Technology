import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {Chess} from 'chess.js';
import {analyzeNode} from '../server/stockfish-node.js';
import {candidatePool,pickCandidate} from '../server/ai-profiles.js';
import {chooseAi} from '../server/ai.js';
function legalPosition(moves){const c=new Chess();for(const m of moves)c.move(m);return c;}
test('hard sees Legal mate in two, wins a hanging queen, and stops Scholars mate',async()=>{
 const c=legalPosition(['e4','e5','Nf3','Nc6','Bc4','d6','Nc3','Bg4','h3','Bh5','Nxe5','Bxd1']);
 const mate=await analyzeNode(c.fen(),'hard');assert.equal(mate.best,'c4f7');assert.equal(candidatePool(mate.rows,'hard')[0].mate,2);
 c.move('Bxf7+');c.move('Ke7');c.move('Nd5#');assert.ok(c.isCheckmate());
 const queen=await analyzeNode('4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1','hard');assert.equal(queen.best,'d1d5');
 const defense=legalPosition(['e4','e5','Qh5','Nc6','Bc4']);const reply=await analyzeNode(defense.fen(),'hard');defense.move({from:reply.best.slice(0,2),to:reply.best.slice(2,4)});
 const capture=defense.moves().find(m=>m.startsWith('Qxf7'));if(capture)defense.move(capture);assert.equal(defense.isCheckmate(),false);
});
test('difficulty policies allow varied beginner moves while hard preserves tactical strength',()=>{
 const rows=[{uci:'a2a4',cp:60},{uci:'b2b4',cp:0},{uci:'c2c4',cp:-180}];
 assert.equal(pickCandidate(rows,'easy',()=>.99).uci,'c2c4');assert.equal(pickCandidate(rows,'normal',()=>.99).uci,'b2b4');assert.equal(pickCandidate(rows,'hard',()=>.99).uci,'a2a4');
 assert.deepEqual(candidatePool([{uci:'a2a4',mate:2},{uci:'b2b4',cp:900},{uci:'c2c4',mate:5}],'hard').map(r=>r.uci),['a2a4']);
});
test('external hard receives analysis and cannot throw away a forced mate',async()=>{
 const c=legalPosition(['e4','e5','Nf3','Nc6','Bc4','d6','Nc3','Bg4','h3','Bh5','Nxe5','Bxd1']);let request;
 const server=http.createServer(async(req,res)=>{let body='';for await(const chunk of req)body+=chunk;request=JSON.parse(body);res.setHeader('Content-Type','application/json');res.end(JSON.stringify({choices:[{message:{content:'{"move":"a2a3"}'}}]}));});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{const result=await chooseAi(c.fen(),{enabled:true,apiKey:'test-only',baseUrl:'http://127.0.0.1:'+server.address().port,model:'mock',difficulty:'hard'});assert.deepEqual(result.move,{from:'c4',to:'f7'});assert.equal(result.corrected,true);const context=JSON.parse(request.messages[1].content);assert.deepEqual(context.legalMoves,['c4f7']);assert.equal(context.candidates[0].mateIn,2);assert.equal(request.temperature,.1);}finally{await new Promise(r=>server.close(r));}
});
test('obsolete analysis can be cancelled without leaving an engine process alive',async()=>{
 const controller=new AbortController(),request=analyzeNode(new Chess().fen(),'hard',{signal:controller.signal});controller.abort();await assert.rejects(request,{name:'AbortError'});
});
