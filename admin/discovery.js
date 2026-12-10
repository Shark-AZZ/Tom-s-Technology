import {createPrivateKey,createPublicKey,sign} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {discoveryPayload} from '../shared/discovery.js';
import {verifyPublicServer} from './public-health.js';

export function createDiscoveryPublisher({root,fetcher=fetch,verify=verifyPublicServer,now=Date.now}){
 let settings,key,error='',busy=false,lastServer=null,publishedAt=0,retryAt=0;
 try{settings=JSON.parse(fs.readFileSync(path.join(root,'data','discovery-key.json'),'utf8'));const config=JSON.parse(fs.readFileSync(path.join(root,'shared','discovery-config.json'),'utf8'));key=createPrivateKey({key:settings.privateKey,format:'jwk'});const actual=createPublicKey(key).export({format:'jwk'});if(settings.relay!==config.relay||settings.topic!==config.topic||actual.x!==config.publicKey.x||actual.y!==config.publicKey.y)throw Error('签名配置不匹配');if(new URL(settings.relay).protocol!=='https:'||!/^[a-zA-Z0-9_-]{16,100}$/.test(settings.topic))throw Error('无效配置');}catch{key=null;error='自动连接未配置';}
 async function update(server){
  if(!key||busy||now()<retryAt||(lastServer===server&&now()-publishedAt<30*60*1000))return;
  // A rotating tunnel briefly has no address. Keep the last signed endpoint until
  // its replacement is ready; clients still verify that endpoint before joining.
  if(!server)return;
  busy=true;
  try{if(!await verify(server))throw Error('公网连接验证失败');const payload=JSON.stringify(discoveryPayload(server,now())),signature=sign('sha256',Buffer.from(payload),{key,dsaEncoding:'ieee-p1363'}).toString('base64');const response=await fetcher(settings.relay+'/'+settings.topic,{method:'POST',headers:{'Content-Type':'text/plain; charset=utf-8','X-Firebase':'no'},body:JSON.stringify({payload,signature}),signal:AbortSignal.timeout(12000)});if(!response.ok)throw Error('发布失败 '+response.status);lastServer=server;publishedAt=now();error='';retryAt=0;}catch(e){error=e.message==='公网连接验证失败'?'公网连接验证失败，正在重试':'地址同步暂不可用，正在重试';retryAt=now()+60000;}finally{busy=false;}
 }
 return {update,status:()=>({ready:!!publishedAt,server:lastServer,configured:!!key,text:error||(busy?'正在同步连接地址':publishedAt?'自动连接已同步':'等待公网连接')})};
}
