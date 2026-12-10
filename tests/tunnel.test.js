import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createTunnel} from '../admin/tunnel.js';

function harness(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'night-tunnel-'));fs.mkdirSync(path.join(root,'logs'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));const children=[],timers=[];
 const tunnel=createTunnel({root,base:'http://127.0.0.1:31880',now:()=>1000,spawn:()=>{const child=new EventEmitter();child.stdout=new EventEmitter();child.stderr=new EventEmitter();child.kill=()=>{child.killed=true;};children.push(child);return child;},schedule:(fn,delay)=>{const timer={fn,delay};timers.push(timer);return timer;},unschedule:timer=>{if(timer)timer.cancelled=true;}});
 return {tunnel,children,timers};
}
test('tunnel publishes only the currently registered address and clears it on exit or stop',t=>{
 const {tunnel,children,timers}=harness(t);tunnel.start();const child=children[0];child.stdout.emit('data','https://fresh-room.trycloudflare.com\n');assert.equal(tunnel.status().url,'');assert.equal(tunnel.status().state,'starting');
 child.stderr.emit('data','Registered tunnel connection connIndex=0\n');assert.equal(tunnel.status().url,'https://fresh-room.trycloudflare.com');assert.equal(tunnel.status().connected,true);
 child.stderr.emit('data','Unregistered tunnel connection connIndex=0\n');assert.equal(tunnel.status().url,'');child.stderr.emit('data','Registered tunnel connection connIndex=0\n');assert.equal(tunnel.status().connected,true);
 child.emit('exit',1);assert.equal(tunnel.status().url,'');assert.equal(tunnel.status().state,'waiting');assert.equal(timers[0].delay,15000);tunnel.stop();assert.equal(timers[0].cancelled,true);timers[0].fn();assert.equal(children.length,1);assert.equal(tunnel.status().state,'stopped');
});
test('429 uses increasing cooldowns, duplicate starts do not bypass them, and retries are bounded',t=>{
 const {tunnel,children,timers}=harness(t);tunnel.start();
 for(let i=0;i<4;i++){const child=children[i];child.stderr.emit('data','quick tunnel provisioning failed with status 429\n');child.emit('exit',1);assert.equal(tunnel.status().url,'');if(i<3){assert.equal(timers[i].delay,[60000,120000,300000][i]);assert.equal(tunnel.status().retryAt,1000+timers[i].delay);tunnel.start();assert.equal(children.length,i+1);timers[i].fn();}}
 assert.equal(tunnel.status().state,'failed');assert.equal(tunnel.status().wanted,false);assert.match(tunnel.status().error,/持续限流/);
});
test('stopped tunnel ignores late events from its old process',t=>{
 const {tunnel,children,timers}=harness(t);tunnel.start();const old=children[0];tunnel.stop();tunnel.start();old.stdout.emit('data','https://expired-room.trycloudflare.com\nRegistered tunnel connection\n');old.emit('exit',1);assert.equal(tunnel.status().state,'starting');assert.equal(tunnel.status().url,'');assert.equal(timers.length,0);tunnel.stop();
});
test('anonymous backup publishes its registered HTTPS domain and clears it when the SSH session ends',t=>{
 const {tunnel,children}=harness(t);tunnel.start('localhost');const child=children[0];child.stdout.emit('data','Welcome https://admin.localhost.run/\n');assert.equal(tunnel.status().url,'');
 child.stdout.emit('data',JSON.stringify({type:'run.localhost.tunnel.registered',data:{address:'demo.app.lhr.life'}})+'\n');assert.equal(tunnel.status().connected,true);assert.equal(tunnel.status().url,'https://demo.app.lhr.life');child.emit('exit',0);assert.equal(tunnel.status().url,'');tunnel.stop();
});
