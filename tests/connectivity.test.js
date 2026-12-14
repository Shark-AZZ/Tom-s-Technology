import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectCloudAccess} from '../admin/connectivity.js';
test('cloud service deployed does not mean the public port is accessible',async()=>{
 const result=await inspectCloudAccess('http://203.0.113.1:42880/',{tcp:async()=>false,fetcher:()=>{throw Error('must not request');}});
 assert.equal(result.available,false);assert.match(result.summary,/公网入口不可达/);assert.match(result.items[0].detail,/42880/);
});
test('public readiness requires both game HTML and the right service identity',async()=>{
 const check=async(identity,html)=>inspectCloudAccess('http://203.0.113.1:42880/',{tcp:async()=>true,fetcher:async url=>({ok:true,json:async()=>({service:identity}),text:async()=>html})});
 assert.equal((await check('other','<div id="app"></div>')).available,false);
 assert.equal((await check('night-chess','error page')).available,false);
 assert.equal((await check('night-chess','<div id="app"></div>')).available,true);
});
