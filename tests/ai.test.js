import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {basicAi,chooseAi,saveAiSettings,publicAiSettings,aiSettings} from '../server/ai.js';
test('missing key uses basic AI even with API toggle enabled; test API explains missing key',async()=>{
 const config={enabled:true,baseUrl:'https://invalid.example',model:'example',apiKey:''};
 const response=await chooseAi(new Chess().fen(),config);assert.equal(response.source,'本地 AI');
 assert.doesNotThrow(()=>new Chess().move(response.move));
 await assert.rejects(()=>chooseAi(new Chess().fen(),config,true),/请先填写 API Key/);
});
test('basic AI always returns a legal move and handles promotion',()=>{for(const fen of [new Chess().fen(),'7k/P7/8/8/8/8/8/7K w - - 0 1']){const c=new Chess(fen);assert.doesNotThrow(()=>c.move(basicAi(fen)));}});
test('user key enables their API, remains private, and blank preserves it',()=>{const dir=fs.mkdtempSync(path.join(tmpdir(),'night-ai-'));try{const publicConfig=saveAiSettings(dir,{enabled:false,baseUrl:'https://example.com/v1',model:'my-model',apiKey:'test-user-key'});assert.equal(publicConfig.enabled,true);assert.equal(publicConfig.hasKey,true);assert.ok(!JSON.stringify(publicConfig).includes('test-user-key'));assert.equal(aiSettings(dir).apiKey,'test-user-key');saveAiSettings(dir,{enabled:false,baseUrl:'https://example.com/v1',model:'my-model',apiKey:''});assert.equal(aiSettings(dir).enabled,false);assert.equal(publicAiSettings(dir).hasKey,true);}finally{fs.rmSync(dir,{recursive:true,force:true});}});
test('API uses the supplied endpoint/model/key and validates returned moves',async()=>{let auth,model;const server=http.createServer(async(req,res)=>{auth=req.headers.authorization;let text='';for await(const chunk of req)text+=chunk;model=JSON.parse(text).model;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({choices:[{message:{content:'{"move":"e2e4"}'}}]}));});await new Promise(r=>server.listen(0,'127.0.0.1',r));try{const response=await chooseAi(new Chess().fen(),{enabled:true,baseUrl:'http://127.0.0.1:'+server.address().port,model:'user-model',apiKey:'user-secret'});assert.equal(auth,'Bearer user-secret');assert.equal(model,'user-model');assert.equal(response.move.from,'e2');assert.equal(response.move.to,'e4');}finally{await new Promise(r=>server.close(r));}});
