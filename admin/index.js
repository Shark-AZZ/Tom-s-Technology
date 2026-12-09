import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const port=31881,gamePort=31880,base=`http://127.0.0.1:${gamePort}`,logs=path.join(root,'logs');
fs.mkdirSync(logs,{recursive:true});
const children={server:null,tunnel:null};let lastError='',pagesCache={checked:0,available:false};
function launch(kind){if(children[kind]&&!children[kind].killed)return;const output=fs.openSync(path.join(logs,`${kind}-panel.log`),'a');const file=kind==='server'?process.execPath:path.join(root,'tools','cloudflared.exe');if(!fs.existsSync(file))throw Error('未找到 '+file);const args=kind==='server'?['--env-file='+path.join(root,'runtime.env'),path.join(root,'server','index.js')]:['tunnel','--url',base,'--protocol','http2','--no-autoupdate','--logfile',path.join(logs,'tunnel.log')];const child=spawn(file,args,{cwd:root,windowsHide:true,stdio:['ignore',output,output]});fs.closeSync(output);children[kind]=child;child.once('error',e=>{lastError=e.message;children[kind]=null;});child.once('exit',(code)=>{if(code)lastError=`${kind} 已退出，代码 ${code}，请查看日志`;if(children[kind]===child)children[kind]=null;});}
function stop(kind){const child=children[kind];if(child){child.kill();children[kind]=null;}}
function tail(file){try{return fs.readFileSync(path.join(logs,file),'utf8').slice(-10000);}catch{return '';}}
async function status(){let healthy=false,gameHealth={};try{const r=await fetch(base+'/health',{signal:AbortSignal.timeout(1200)});healthy=r.ok;gameHealth=await r.json();}catch{}const text=tail('tunnel.log')+'\n'+tail('tunnel-panel.log');const urls=[...text.matchAll(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/g)];const publicUrl=urls.at(-1)?.[0]||(fs.existsSync(path.join(root,'public-url.txt'))?fs.readFileSync(path.join(root,'public-url.txt'),'utf8').trim():'');let roomCount=0;try{roomCount=JSON.parse(fs.readFileSync(path.join(root,'data','rooms.json'),'utf8')).length;}catch{}if(Date.now()-pagesCache.checked>30000){pagesCache.checked=Date.now();try{pagesCache.available=(await fetch('https://shark-azz.github.io/Tom-s-Technology/',{signal:AbortSignal.timeout(3000)})).ok;}catch{pagesCache.available=false;}}return {clients:[{name:'本机客户端',url:base,available:healthy},{name:'GitHub 客户端',url:'https://shark-azz.github.io/Tom-s-Technology/',available:pagesCache.available}],connections:gameHealth.connections||0,onlinePlayers:gameHealth.onlinePlayers||0,healthy,serverOwned:!!children.server,tunnelRunning:!!children.tunnel,localUrl:base,publicUrl,pagesUrl:'https://shark-azz.github.io/Tom-s-Technology/',roomCount,lastError,logs:tail('server-panel.log')+'\n'+tail('tunnel-panel.log')};}
function json(res,code,obj){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj));}
const server=http.createServer(async(req,res)=>{try{
 const allowedHosts=new Set([`127.0.0.1:${port}`,`localhost:${port}`]);if(!allowedHosts.has(req.headers.host))return json(res,403,{error:'仅限本机面板'});
 if(req.method==='GET'&&req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'"});return res.end(fs.readFileSync(path.join(root,'admin','panel.html')));}
 if(req.method==='GET'&&req.url==='/api/status')return json(res,200,await status());
 if(req.method!=='POST'||!['http://127.0.0.1:'+port,'http://localhost:'+port].includes(req.headers.origin)||req.headers['content-type']!=='application/json')return json(res,403,{error:'请求来源无效'});
 let body='';for await(const chunk of req){body+=chunk;if(body.length>1024)return json(res,413,{error:'请求过大'});}const {action}=JSON.parse(body||'{}');
 if(action==='start-server'){const current=await status();if(!current.healthy)launch('server');}
 else if(action==='stop-server'){if(!children.server)return json(res,409,{error:'此服务由其他进程启动，请先在原窗口停止'});stop('server');}
 else if(action==='start-tunnel'){if(!(await status()).healthy)return json(res,409,{error:'请先启动棋局服务'});launch('tunnel');}
 else if(action==='stop-tunnel')stop('tunnel');else return json(res,400,{error:'未知操作'});
 json(res,200,await status());
 }catch(e){lastError=e.message;json(res,500,{error:e.message});}});
server.listen(port,'127.0.0.1',()=>{console.log(`夜棋管理面板 http://127.0.0.1:${port}`);if(process.env.NIGHT_AUTO_START==='1')launch('server');if(process.platform==='win32'&&process.argv.includes('--open')){const opener=spawn('explorer.exe',[`http://127.0.0.1:${port}`],{windowsHide:true,stdio:'ignore'});opener.on('error',()=>{});}});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{stop('tunnel');stop('server');server.close(()=>process.exit());});
