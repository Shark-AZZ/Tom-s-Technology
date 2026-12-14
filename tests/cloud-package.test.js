import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {cloudFiles} from '../admin/cloud.js';
test('an isolated cloud archive includes every server dependency and can serve health',async()=>{
 const root=path.resolve('.'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'night-package-')),archive=path.join(tmp,'release.tgz'),release=path.join(tmp,'release');fs.mkdirSync(release);
 let app;
 try{
  execFileSync('tar',['-czf',archive,...cloudFiles],{cwd:root});execFileSync('tar',['-xzf',archive,'-C',release]);
  assert.ok(!fs.existsSync(path.join(release,'data')));assert.ok(!fs.existsSync(path.join(release,'admin')));
  fs.symlinkSync(path.join(root,'node_modules'),path.join(release,'node_modules'),process.platform==='win32'?'junction':'dir');
  const {createApp}=await import(pathToFileURL(path.join(release,'server/index.js')));app=createApp({dataDir:path.join(tmp,'data')});
  await new Promise(resolve=>app.http.listen(0,'127.0.0.1',resolve));
  const response=await fetch('http://127.0.0.1:'+app.http.address().port+'/health');
  assert.equal(response.status,200);assert.equal((await response.json()).service,'night-chess');
 }finally{await app?.close();fs.rmSync(tmp,{recursive:true,force:true});}
});
