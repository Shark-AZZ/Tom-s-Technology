import {spawn as spawnProcess} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export function createTunnel({root,base,spawn=spawnProcess,schedule=setTimeout,unschedule=clearTimeout,now=Date.now}){
 let child=null,timer=null,wanted=false,url='',registered=false,state='stopped',error='',attempts=0,retryAt=null,epoch=0,provider='cloudflare';
 const logFile=path.join(root,'logs','tunnel-panel.log');
 function stop(){wanted=false;epoch++;unschedule(timer);timer=null;retryAt=null;url='';registered=false;state='stopped';error='';const old=child;child=null;old?.kill();}
 function launch(){
  if(!wanted)return;const token=++epoch;state='starting';url='';registered=false;retryAt=null;error='';let output='',buffer='';
  try{
   const fallback=provider==='localhost',hostFile=path.join(root,'admin','localhost-run-known-hosts').split(path.sep).join('/');
   const file=fallback?(process.platform==='win32'?path.join(process.env.WINDIR||'C:/Windows','System32','OpenSSH','ssh.exe'):'ssh'):path.join(root,'tools','cloudflared.exe');
   const args=fallback?['-T','-F',process.platform==='win32'?'NUL':'/dev/null','-o','BatchMode=yes','-o','IdentityFile=none','-o','IdentitiesOnly=yes','-o','PreferredAuthentications=none','-o','StrictHostKeyChecking=yes','-o','HostKeyAlgorithms=ssh-ed25519','-o','UserKnownHostsFile='+hostFile,'-o','ExitOnForwardFailure=yes','-o','ConnectTimeout=15','-o','ServerAliveInterval=30','-o','ServerAliveCountMax=3','-R','80:127.0.0.1:'+new URL(base).port,'nokey@localhost.run','--','--output','json']:['tunnel','--url',base,'--protocol','http2','--no-autoupdate'];
   child=spawn(file,args,{cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe']});
   const current=child;
   function read(chunk){if(token!==epoch)return;const text=String(chunk);fs.appendFileSync(logFile,text);output=(output+text).slice(-10000);buffer+=text;const lines=buffer.split(/\r?\n/);buffer=lines.pop();for(const line of lines){if(provider==='localhost'){try{const event=JSON.parse(line);if(event.type==='run.localhost.tunnel.registered'&&/^[a-z0-9.-]+\.lhr\.life$/.test(event.data?.address)){url='https://'+event.data.address;registered=true;}}catch{}continue;}const match=line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);if(match)url=match[0];if(/Unregistered tunnel connection|Connection terminated|Retrying connection|failed to dial|connection with edge closed/i.test(line)){registered=false;state='starting';}if(/Registered tunnel connection/.test(line))registered=true;}if(url&&registered){state='connected';error='';attempts=0;}}
   current.stdout.on('data',read);current.stderr.on('data',read);
   current.once('error',e=>finish(e.message));current.once('exit',code=>finish(code?output:'通道连接已关闭'));
   let finished=false;
   function finish(message){if(finished||token!==epoch)return;finished=true;child=null;url='';registered=false;if(!wanted)return;
    const limited=/status\s+429|Too Many Requests/.test(message);error=limited?'通道服务暂时限流，正在等待重试':'公网通道连接失败';
    if(++attempts>3){wanted=false;state='failed';error=limited?'通道服务持续限流，请稍后再试或使用固定通道':'公网通道连接失败，请稍后重试';return;}
    const delay=limited?[60000,120000,300000][attempts-1]:[15000,30000,60000][attempts-1];state='waiting';retryAt=now()+delay;timer=schedule(()=>{timer=null;launch();},delay);timer?.unref?.();
   }
  }catch(e){child=null;wanted=false;state='failed';url='';error='通道程序无法启动：'+e.message;}
 }
 function start(value='cloudflare'){if(wanted)return;provider=value;wanted=true;attempts=0;launch();}
 function status(){const remaining=retryAt?Math.max(0,Math.ceil((retryAt-now())/1000)):0;return {running:!!child,wanted,connected:state==='connected',state,url:state==='connected'?url:'',error,retryAt,text:state==='connected'?'已连接':state==='starting'?'正在连接':state==='waiting'?`等待重试 · ${remaining} 秒`:state==='failed'?'连接失败':'未启动'};}
 return {start,stop,status};
}
