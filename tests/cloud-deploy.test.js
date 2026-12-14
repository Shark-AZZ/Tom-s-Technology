import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {cloudTarget,createCloudDeploy,httpsAddress} from '../admin/cloud.js';
test('HTTPS setup requires an explicit IP and certificate agreement',()=>{assert.throws(()=>httpsAddress({publicIp:''}),/IPv4/);assert.throws(()=>httpsAddress({publicIp:'203.0.113.10',agree:false}),/条款/);assert.equal(httpsAddress({publicIp:'203.0.113.10',agree:true}),'203.0.113.10');assert.throws(()=>httpsAddress({publicIp:'1.2.3.4;id',agree:true}));});
test('cloud targets validate ports and identities without accepting shell syntax',()=>{
 assert.deepEqual(cloudTarget({host:'203.0.113.10'}),{host:'203.0.113.10',port:22,username:'root'});
 for(const input of [{host:'-oProxyCommand=bad'},{host:'host;whoami'},{host:'host',port:0},{host:'host',port:65536},{host:'host',user:'root;id'}])assert.throws(()=>cloudTarget(input));
});
test('cloud probing returns the server fingerprint before credentials are accepted',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'night-cloud-'));let authAccepted=false;
 const deploy=createCloudDeploy({root,connect:()=>{const c=new EventEmitter();c.end=()=>{};c.connect=options=>{queueMicrotask(()=>{authAccepted=options.hostVerifier(Buffer.from('test-server-key'));c.emit('error',Error('host rejected'));});};return c;}});
 const result=await deploy.inspect({host:'203.0.113.10'});assert.match(result.fingerprint,/^SHA256:/);assert.equal(authAccepted,false);
 await assert.rejects(deploy.deploy({host:'203.0.113.10',password:'secret'}),/指纹/);
 assert.ok(!JSON.stringify(deploy.status()).includes('secret'));fs.rmSync(root,{recursive:true});
});
