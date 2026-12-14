import http from 'node:http';
import {inspectEnvironment} from './environment.js';
import {createCloudDeploy} from './cloud.js';
import {createChannels} from './channels.js';
import {createDiscoveryPublisher} from './discovery.js';
import {inspectPorts,portLines} from './ports.js';
import {createMaintenance} from './maintenance.js';
import {verifyPublicServer} from './public-health.js';
import {probeConnection} from '../shared/service-probe.js';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {aiSettings,publicAiSettings,saveAiSettings,chooseAi} from '../server/ai.js';
const root=process.env.NIGHT_ROOT||path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const port=42881,gamePort=42880,base=`http://127.0.0.1:${gamePort}`,logs=path.join(root,'logs');
fs.mkdirSync(logs,{recursive:true});
const configFile=path.join(root,'panel-config.json');let publicMode='cloudflare',externalUrl='',autoReconnect=true;try{const config=JSON.parse(fs.readFileSync(configFile,'utf8'));publicMode=config.publicMode||publicMode;externalUrl=config.externalUrl||'';autoReconnect=config.autoReconnect!==false;}catch{}
const tunnel=createChannels({root,base});
const cloud=createCloudDeploy({root});
const endpointsFile=path.join(root,'data','endpoints.json');let endpoints=[];
try{endpoints=JSON.parse(fs.readFileSync(endpointsFile,'utf8'));}catch{}
const discovery=createDiscoveryPublisher({root});
const discoveryTimer=setInterval(()=>{tunnel.tick(autoReconnect);const url=publicMode==='external'?externalUrl:publicMode==='lan'?'':tunnel.status().url;if(url)void discovery.update(url);},2000);discoveryTimer.unref();
const children={server:null};let serviceWanted=process.env.NIGHT_AUTO_START==='1',repairAttempts=0,nextAutoRepair=0,autoChecking=false;let lastError='',pagesCache={checked:0,available:false};
function launch(kind){if(kind==='tunnel'){tunnel.start(publicMode);return;}if(children[kind]&&!children[kind].killed)return;lastError='';const output=fs.openSync(path.join(logs,`${kind}-panel.log`),'a');const file=kind==='server'?(process.env.NIGHT_NODE_EXEC||process.execPath):path.join(root,'tools','cloudflared.exe');if(!fs.existsSync(file))throw Error('未找到 '+file);const args=kind==='server'?['--env-file='+path.join(root,'runtime.env'),process.env.NIGHT_SERVER_ENTRY||path.join(root,'server','index.js')]:['tunnel','--url',base,'--protocol','http2','--no-autoupdate','--logfile',path.join(logs,'tunnel.log')];const child=spawn(file,args,{cwd:root,windowsHide:true,env:{...process.env,ELECTRON_RUN_AS_NODE:'1'},stdio:['ignore',output,output]});fs.closeSync(output);children[kind]=child;child.once('error',e=>{if(children[kind]!==child)return;lastError=e.message;children[kind]=null;});child.once('exit',(code)=>{if(children[kind]!==child)return;if(code)lastError=`${kind} 已退出，代码 ${code}，请查看日志`;if(children[kind]===child)children[kind]=null;});}
function stop(kind){if(kind==='tunnel'){tunnel.stop();return;}const child=children[kind];if(child){child.kill();children[kind]=null;}}
function tail(file){try{return fs.readFileSync(path.join(logs,file),'utf8').slice(-10000);}catch{return '';}}
async function status(){let healthy=false,gameHealth={};try{const r=await fetch(base+'/health',{signal:AbortSignal.timeout(1200)});gameHealth=await r.json();healthy=r.ok&&gameHealth.service==='night-chess'&&gameHealth.version===1;}catch{}if(healthy&&lastError.startsWith('server 已退出'))lastError='';const channel=tunnel.status(),sync=discovery.status(),publicUrl=publicMode==='external'?externalUrl:publicMode==='lan'?'':channel.url,pagesUrl='https://shark-azz.github.io/Tom-s-Technology/'+(publicUrl&&(!sync.ready||sync.server!==publicUrl)?'?server='+encodeURIComponent(publicUrl):'');let roomCount=0;try{roomCount=JSON.parse(fs.readFileSync(path.join(root,'data','rooms.json'),'utf8')).length;}catch{}if(Date.now()-pagesCache.checked>30000){pagesCache.checked=Date.now();try{pagesCache.available=(await fetch('https://shark-azz.github.io/Tom-s-Technology/',{signal:AbortSignal.timeout(3000)})).ok;}catch{pagesCache.available=false;}}return {cloud:cloud.status(),channels:tunnel.list(),endpoints,service:'night-chess-panel',version:1,managerPid:process.pid,autoReconnect,maintenance:maintenance.status(),discoveryStatusText:sync.text,discoveryReady:sync.ready,onlineAvailable:healthy&&!!publicUrl&&sync.ready&&sync.server===publicUrl,ai:publicAiSettings(path.join(root,'data')),githubAvailable:pagesCache.available,publicMode,externalUrl,clients:[{name:'本机客户端',url:base,available:healthy},{name:'GitHub 客户端',url:pagesUrl,available:pagesCache.available}],connections:gameHealth.connections||0,onlinePlayers:gameHealth.onlinePlayers||0,healthy,serverOwned:!!children.server,tunnelRunning:channel.running,tunnelWanted:channel.wanted,tunnelConnected:channel.connected,tunnelState:channel.state,tunnelStatusText:channel.text,tunnelRetryAt:channel.retryAt,localUrl:base,publicUrl,pagesUrl,roomCount,lastError:channel.error||lastError,logs:tail('server-panel.log')+'\n'+tail('tunnel-panel.log')};}
async function localHealthy(){try{const response=await fetch(base+'/health',{signal:AbortSignal.timeout(1200)});const value=await response.json();return response.ok&&value.service==='night-chess'&&value.version===1;}catch{return false;}}
const maintenance=createMaintenance({environment:()=>inspectEnvironment(root),cloud:()=>cloud.status().url?cloud.check():null,gamePort,ports:()=>inspectPorts(root),portLines,local:localHealthy,public:async url=>await verifyPublicServer(url)&&await probeConnection(url),publicUrl:()=>publicMode==='external'?externalUrl:publicMode==='lan'?'':tunnel.status().url,mode:()=>publicMode,channel:tunnel.status,stopService:async()=>{const child=children.server;stop('server');if(child&&child.exitCode===null)await new Promise(resolve=>{const timeout=setTimeout(resolve,2000);child.once('exit',()=>{clearTimeout(timeout);resolve();});});},release:()=>inspectPorts(root,{release:true,gameOnly:true}),startService:()=>launch('server'),stopTunnel:()=>stop('tunnel'),startTunnel:()=>launch('tunnel'),sync:url=>discovery.update(url),discovery:discovery.status,delay:ms=>new Promise(resolve=>setTimeout(resolve,ms))});
const recoveryTimer=setInterval(async()=>{if(!autoReconnect||!serviceWanted||autoChecking||maintenance.status().running||Date.now()<nextAutoRepair)return;autoChecking=true;try{if(await localHealthy()){repairAttempts=0;return;}if(repairAttempts>=3)return;if(maintenance.start(true)){repairAttempts++;nextAutoRepair=Date.now()+[30000,60000,120000][repairAttempts-1];}}finally{autoChecking=false;}},10000);recoveryTimer.unref();
function json(res,code,obj){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj));}
const server=http.createServer(async(req,res)=>{try{
 const allowedHosts=new Set([`127.0.0.1:${port}`,`localhost:${port}`]);if(!allowedHosts.has(req.headers.host))return json(res,403,{error:'仅限本机面板'});
 if(req.method==='GET'&&req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'"});return res.end(fs.readFileSync(path.join(root,'admin','panel.html')));}
 if(req.method==='GET'&&req.url==='/api/status')return json(res,200,await status());
 if(req.method!=='POST'||!['http://127.0.0.1:'+port,'http://localhost:'+port].includes(req.headers.origin)||req.headers['content-type']!=='application/json')return json(res,403,{error:'请求来源无效'});
 let body='';for await(const chunk of req){body+=chunk;if(body.length>4096)return json(res,413,{error:'请求过大'});}const input=JSON.parse(body||'{}'),{action}=input;
 if(action==='cloud-inspect')return json(res,200,await cloud.inspect(input));
 if(action==='cloud-check')return json(res,200,await cloud.check(input.url));
 if(action==='cloud-https')return json(res,200,await cloud.https(input));
 if(action==='cloud-diagnose')return json(res,200,await cloud.diagnose(input));
 if(action==='cloud-deploy')return json(res,200,await cloud.deploy(input));
 if(action==='channel-start'||action==='channel-stop'){if(action==='channel-start')tunnel.startOne(input.provider);else tunnel.stopOne(input.provider);return json(res,200,await status());}
 if(action==='save-endpoint'){const parsed=new URL(input.url);if(!['http:','https:'].includes(parsed.protocol)||parsed.username||parsed.password)throw Error('请输入有效访问地址');const url=parsed.origin;endpoints=endpoints.filter(e=>e.url!==url);endpoints.push({url,name:String(input.name||'自定义通道').slice(0,40)});endpoints=endpoints.slice(-12);fs.mkdirSync(path.dirname(endpointsFile),{recursive:true});fs.writeFileSync(endpointsFile,JSON.stringify(endpoints));return json(res,200,await status());}
 if(action==='check-endpoints'){endpoints=await Promise.all(endpoints.map(async e=>({...e,available:await verifyPublicServer(e.url),checked:Date.now()})));return json(res,200,{endpoints});}
 if(action==='configure-ai')return json(res,200,{ok:true,ai:saveAiSettings(path.join(root,'data'),input)});
 if(action==='test-ai'){const test=await chooseAi('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',aiSettings(path.join(root,'data')),true);return json(res,200,{ok:true,source:test.source});}
 if(action==='configure-public'){if(!['cloudflare','localhost','external','lan'].includes(input.publicMode))throw Error('公网方式无效');let url=String(input.externalUrl||'').trim();if(url){const parsed=new URL(url);if(parsed.protocol!=='https:')throw Error('外部公网地址需使用 HTTPS');url=parsed.origin;}publicMode=input.publicMode;externalUrl=url;fs.writeFileSync(configFile,JSON.stringify({publicMode,externalUrl,autoReconnect}));return json(res,200,await status());}
 if(action==='self-check'||action==='repair'){if(action==='repair')serviceWanted=true;maintenance.start(action==='repair');return json(res,200,await status());}
 if(action==='configure-recovery'){autoReconnect=input.enabled!==false;fs.writeFileSync(configFile,JSON.stringify({publicMode,externalUrl,autoReconnect}));return json(res,200,await status());}
 if(action==='start-server'){serviceWanted=true;repairAttempts=0;const current=await status();if(!current.healthy)launch('server');}
 else if(action==='stop-server'){serviceWanted=false;if(!children.server)return json(res,409,{error:'此服务由其他进程启动，请先在原窗口停止'});stop('server');}
 else if(action==='start-tunnel'){if(!['cloudflare','localhost'].includes(publicMode))return json(res,409,{error:'当前未选择内置临时公网通道'});if(!(await status()).healthy)return json(res,409,{error:'请先启动棋局服务'});launch('tunnel');}
 else if(action==='shutdown-panel'){json(res,200,{ok:true});stop('tunnel');stop('server');server.close(()=>process.exit());return;}
 else if(action==='stop-tunnel')stop('tunnel');else return json(res,400,{error:'未知操作'});
 json(res,200,await status());
 }catch(e){lastError=e.message;json(res,500,{error:e.message});}});
server.listen(port,'127.0.0.1',async()=>{console.log(`夜棋管理面板 http://127.0.0.1:${port}`);if(process.env.NIGHT_AUTO_START==='1'&&!await localHealthy())launch('server');if(process.env.NIGHT_AUTO_TUNNEL==='1'&&['cloudflare','localhost'].includes(publicMode)){let attempts=0;const retry=setInterval(async()=>{if(++attempts>20){clearInterval(retry);return;}if((await status()).healthy){clearInterval(retry);launch('tunnel');}},500);retry.unref();}if(process.platform==='win32'&&process.argv.includes('--open')){const opener=spawn('explorer.exe',[`http://127.0.0.1:${port}`],{windowsHide:true,stdio:'ignore'});opener.on('error',()=>{});}});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{stop('tunnel');stop('server');server.close(()=>process.exit());});

process.parentPort?.on('message',event=>{if(event.data?.type==='shutdown'){stop('tunnel');stop('server');server.close(()=>process.exit());}});
