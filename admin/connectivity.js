import net from 'node:net';
export const tcpProbe=(host,port,ms=3500)=>new Promise(resolve=>{const socket=net.createConnection({host,port});let finished=false;const finish=value=>{if(finished)return;finished=true;socket.destroy();resolve(value);};socket.setTimeout(ms,()=>finish(false));socket.once('connect',()=>finish(true));socket.once('error',()=>finish(false));});
export async function inspectCloudAccess(url,{tcp=tcpProbe,fetcher=fetch}={}){
 const target=new URL(url);if(!['http:','https:'].includes(target.protocol)||target.username||target.password)throw Error('访问地址无效');
 const port=Number(target.port||(target.protocol==='https:'?443:80));const reachable=await tcp(target.hostname.replace(/^\[|\]$/g,''),port);
 const items=[{label:'公网端口',ok:reachable,detail:reachable?'TCP '+port+' 可达':'TCP '+port+' 不可达，请检查云安全组和系统防火墙'}];
 let health=false,page=false;
 if(reachable){await Promise.all([['/health','服务身份'],['/','游戏页面']].map(async([route,label])=>{try{const r=await fetcher(target.origin+route,{signal:AbortSignal.timeout(4500),cache:'no-store'});const ok=route==='/health'?r.ok&&(await r.json()).service==='night-chess':r.ok&&/id=["']app["']/.test(await r.text());if(route==='/health')health=ok;else page=ok;items.push({label,ok,detail:ok?'检查通过':'响应不符合夜棋服务'});}catch{items.push({label,ok:false,detail:'请求失败或超时'});}}));}
 return {checkedAt:Date.now(),available:reachable&&health&&page,url:target.origin+'/',items,summary:!reachable?'公网入口不可达':health&&page?'公网游戏可访问':'端口可达，服务或页面异常'};
}
