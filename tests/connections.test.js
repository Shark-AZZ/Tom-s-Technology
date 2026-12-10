import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {availableConnection,connectionCandidates,connectionOrigin,probeConnection} from '../src/connections.js';
import {createApp} from '../server/index.js';

test('shared and saved connections are validated, deduplicated, and keep HTTPS pages secure',()=>{
 assert.deepEqual(connectionCandidates({shared:'https://live.example/path',preferred:'https://saved.example',current:'https://shark-azz.github.io',cached:'https://live.example',fallback:'http://old.example',secure:true}),['https://live.example','https://saved.example']);
 assert.equal(connectionOrigin('https://user:secret@example.com'),null);assert.equal(connectionOrigin('javascript:alert(1)'),null);assert.equal(connectionOrigin('http://localhost:31880',true),null);
 assert.deepEqual(connectionCandidates({current:'http://localhost:31880',cached:'https://saved.example'}),['http://localhost:31880','https://saved.example']);
});
test('automatic selection skips unavailable endpoints and only remembers a verified service',async()=>{
 const checked=[],saved=[];const result=await availableConnection({shared:'https://expired.example',cached:'https://live.example',fallback:'https://older.example'},{probe:async url=>{checked.push(url);return url==='https://live.example';},remember:url=>saved.push(url)});
 assert.equal(result,'https://live.example');assert.deepEqual(checked,['https://expired.example','https://live.example']);assert.deepEqual(saved,['https://live.example']);
 await assert.rejects(availableConnection({shared:'https://down.example'},{probe:async()=>{throw Error('offline');}}),/联机暂不可用/);
});
test('connection probes reject unrelated services and always close their socket',async()=>{
 let closed=0;const makeSocket=()=>{const s=new EventEmitter();s.disconnect=()=>closed++;s.connect=()=>queueMicrotask(()=>s.emit('server-info',{service:'another-app',version:1}));return s;};
 assert.equal(await probeConnection('https://wrong.example',{makeSocket}),false);assert.equal(closed,1);
 const silent=()=>{const s=new EventEmitter();s.connect=()=>{};s.disconnect=()=>closed++;return s;};assert.equal(await probeConnection('https://silent.example',{makeSocket:silent,timeout:10}),false);assert.equal(closed,2);
});
test('live discovery identifies Night Chess without creating a room or requesting hints',async()=>{
 const dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'night-discovery-')),app=createApp({dataDir});await new Promise(r=>app.http.listen(0,'127.0.0.1',r));
 try{assert.equal(await probeConnection('http://127.0.0.1:'+app.http.address().port,{timeout:3000}),true);assert.equal(app.rooms.size,0);}finally{await app.close();fs.rmSync(dataDir,{recursive:true,force:true});}
});
