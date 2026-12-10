import {io} from 'socket.io-client';

export function connectionOrigin(value,secure=false){
 try{const url=new URL(value);return !url.username&&!url.password&&(url.protocol==='https:'||(!secure&&url.protocol==='http:'))?url.origin:null;}catch{return null;}
}
export function connectionCandidates({discovered,shared,preferred,current,cached,fallback,secure=false}){
 const origin=connectionOrigin(current,secure),host=origin&&new URL(origin).hostname,own=host&&host!=='github.io'&&!host.endsWith('.github.io')?origin:null;
 return [...new Set([own,discovered,shared,preferred,cached,fallback].map(value=>connectionOrigin(value,secure)).filter(Boolean))];
}
export function probeConnection(origin,{makeSocket=io,timeout=8000}={}){
 return new Promise(resolve=>{
  const socket=makeSocket(origin,{autoConnect:false,transports:['websocket','polling'],tryAllTransports:true,reconnection:false,timeout});let done=false;
  const finish=value=>{if(done)return;done=true;clearTimeout(timer);socket.disconnect();resolve(value);};
  const timer=setTimeout(()=>finish(false),timeout);
  socket.on('server-info',info=>finish(info?.service==='night-chess'&&info.version===1));socket.on('connect_error',()=>finish(false));socket.connect();
 });
}
export async function availableConnection(options,{probe=probeConnection,remember=()=>{}}={}){
 for(const origin of connectionCandidates(options)){try{if(await probe(origin)){remember(origin);return origin;}}catch{}}
 throw Error('联机暂不可用，请稍后再试');
}
