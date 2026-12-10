import config from '../shared/discovery-config.json' with {type:'json'};
import {validDiscovery} from '../shared/discovery.js';

export async function readDiscovery({fetcher=fetch,settings=config,cryptoApi=globalThis.crypto,now=Date.now(),timeout=6000}={}){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{
  const response=await fetcher(settings.relay+'/'+settings.topic+'/json?poll=1&since=2h',{cache:'no-store',signal:controller.signal});if(!response.ok)return null;
  const text=await response.text();if(text.length>262144)return null;
  const key=await cryptoApi.subtle.importKey('jwk',settings.publicKey,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);let latest=null;
  for(const line of text.split('\n').slice(-1000)){try{const message=JSON.parse(line);if(message.event!=='message'||typeof message.message!=='string')continue;const envelope=JSON.parse(message.message);if(typeof envelope.payload!=='string'||envelope.payload.length>1000||typeof envelope.signature!=='string')continue;const payload=JSON.parse(envelope.payload);if(!validDiscovery(payload,now))continue;const bytes=Uint8Array.from(atob(envelope.signature),c=>c.charCodeAt(0));if(await cryptoApi.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,bytes,new TextEncoder().encode(envelope.payload))&&(!latest||payload.issuedAt>latest.issuedAt))latest=payload;}catch{}}
  return latest;
 }catch{return null;}finally{clearTimeout(timer);}
}

export function createDiscoveryReader(read=readDiscovery,now=Date.now){
 let pending,checked=0;
 return (refresh=false)=>{if(!pending||refresh||now()-checked>15000){checked=now();pending=Promise.resolve().then(()=>read()).catch(()=>null);}return pending;};
}
