import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,webcrypto} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createDiscoveryPublisher} from '../admin/discovery.js';
import {readDiscovery,createDiscoveryReader} from '../src/discovery.js';
import {discoveryPayload,validDiscovery,discoveryLifetime} from '../shared/discovery.js';
import {connectionCandidates} from '../src/connections.js';
import {verifyPublicServer} from '../admin/public-health.js';

function fixture(t){const root=fs.mkdtempSync(path.join(os.tmpdir(),'night-discovery-sign-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});const settings={relay:'https://relay.example',topic:'night-test-12345678',publicKey:publicKey.export({format:'jwk'})};fs.mkdirSync(path.join(root,'shared'));fs.mkdirSync(path.join(root,'data'));fs.writeFileSync(path.join(root,'shared/discovery-config.json'),JSON.stringify(settings));fs.writeFileSync(path.join(root,'data/discovery-key.json'),JSON.stringify({...settings,privateKey:privateKey.export({format:'jwk'})}));return {root,settings,privateKey};}
function message(payload,key){const text=JSON.stringify(payload),signature=sign('sha256',Buffer.from(text),{key,dsaEncoding:'ieee-p1363'}).toString('base64');return JSON.stringify({event:'message',message:JSON.stringify({payload:text,signature})});}

test('refresh reads the newest signed endpoint and ignores tampering, expired and future records',async t=>{
 const {settings,privateKey}=fixture(t),now=Date.now(),a=discoveryPayload('https://old.example',now-10000),b=discoveryPayload('https://new.example',now-1000);
 const forged=JSON.parse(message(b,privateKey)),body=JSON.parse(forged.message);body.payload=body.payload.replace('new.example','attacker.example');forged.message=JSON.stringify(body);
 const text=[message(a,privateKey),message(b,privateKey),JSON.stringify(forged),message(discoveryPayload('https://expired.example',now-discoveryLifetime-1),privateKey),message(discoveryPayload('https://future.example',now+600000),privateKey),'bad-json'].join('\n');
 const latest=await readDiscovery({settings,now,cryptoApi:webcrypto,fetcher:async(url,options)=>{assert.match(url,/poll=1&since=2h/);assert.equal(options.cache,'no-store');return {ok:true,text:async()=>text};}});assert.equal(latest.server,'https://new.example');
 assert.equal(validDiscovery({...b,server:'http://insecure.example'},now),false);assert.equal(validDiscovery({...b,server:'https://user:secret@example.com'},now),false);
 assert.deepEqual(connectionCandidates({discovered:latest.server,shared:a.server,current:'https://shark-azz.github.io',cached:a.server,secure:true}),[b.server,a.server]);
});

test('discovery failure does not prevent share-link fallback; page readers refresh after fifteen seconds',async()=>{
 assert.equal(await readDiscovery({fetcher:async()=>{throw Error('offline');}}),null);
 let count=0,now=100;const read=createDiscoveryReader(async()=>({server:String(++count)}),()=>now);assert.equal((await read()).server,'1');assert.equal((await read()).server,'1');now+=16000;assert.equal((await read()).server,'2');assert.equal((await read(true)).server,'3');
});

test('panel publishes rotated endpoints immediately, signs them, and renews stable endpoints every thirty minutes',async t=>{
 const {root,settings}=fixture(t);let now=Date.now(),posts=[];const publisher=createDiscoveryPublisher({root,verify:async()=>true,now:()=>now,fetcher:async(url,options)=>{posts.push({url,options});return {ok:true};}});
 await publisher.update('https://old.example');assert.equal(publisher.status().ready,true);assert.equal(posts.length,1);assert.equal(posts[0].url,settings.relay+'/'+settings.topic);
 const body=posts[0].options.body;const result=await readDiscovery({settings,now,cryptoApi:webcrypto,fetcher:async()=>({ok:true,text:async()=>JSON.stringify({event:'message',message:body})})});assert.equal(result.server,'https://old.example');
 await publisher.update('https://old.example');await publisher.update('');assert.equal(posts.length,1);now+=1000;await publisher.update('https://new.example');assert.equal(posts.length,2);now+=30*60*1000;await publisher.update('https://new.example');assert.equal(posts.length,3);
 assert.ok(!posts[0].options.body.includes('privateKey'));assert.ok(!JSON.stringify(publisher.status()).includes('privateKey'));
});

test('publisher retries failures with a cooldown and refuses a mismatched signing identity',async t=>{
 const {root}=fixture(t);let count=0,now=Date.now();const publisher=createDiscoveryPublisher({root,verify:async()=>true,now:()=>now,fetcher:async()=>{count++;return {ok:count>1,status:429};}});
 await publisher.update('https://live.example');assert.equal(publisher.status().ready,false);await publisher.update('https://live.example');assert.equal(count,1);now+=60000;await publisher.update('https://live.example');assert.equal(publisher.status().ready,true);
 const file=path.join(root,'shared/discovery-config.json'),config=JSON.parse(fs.readFileSync(file,'utf8'));config.publicKey.x='different';fs.writeFileSync(file,JSON.stringify(config));const invalid=createDiscoveryPublisher({root,fetcher:async()=>{throw Error('must not post');}});assert.equal(invalid.status().configured,false);await invalid.update('https://live.example');assert.equal(invalid.status().ready,false);
});

test('unreachable, invalid-certificate and unrelated public endpoints are never published',async t=>{
 assert.equal(await verifyPublicServer('https://invalid.example',{fetcher:async()=>{throw Error('self-signed certificate');}}),false);
 assert.equal(await verifyPublicServer('https://wrong.example',{fetcher:async()=>({ok:true,json:async()=>({ok:true})})}),false);
 assert.equal(await verifyPublicServer('https://right.example',{fetcher:async()=>({ok:true,json:async()=>({ok:true,service:'night-chess',version:1})})}),true);
 const {root}=fixture(t);let posted=false;const publisher=createDiscoveryPublisher({root,verify:async()=>false,fetcher:async()=>{posted=true;return {ok:true};}});await publisher.update('https://invalid.example');assert.equal(posted,false);assert.equal(publisher.status().ready,false);assert.match(publisher.status().text,/验证失败/);
});
