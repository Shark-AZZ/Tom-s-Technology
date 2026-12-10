import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import path from 'node:path';
const execute=promisify(execFile);
export async function inspectPorts(root,{release=false,gameOnly=true,run=execute}={}){
 if(process.platform!=='win32'&&run===execute)return {ports:[],released:[],blocked:[]};
 const binary=path.join(process.env.WINDIR||'C:/Windows','System32/WindowsPowerShell/v1.0/powershell.exe');
 const args=['-NoProfile','-File',path.join(root,'admin/ports.ps1'),'-Mode',release?'Release':'Inspect'];if(gameOnly)args.push('-GameOnly');
 const {stdout}=await run(binary,args,{windowsHide:true,timeout:15000,maxBuffer:65536});return JSON.parse(stdout.replace(/^\uFEFF/,''));
}
export function portLines(report){return (report.ports||[]).map(p=>`${p.port}：${p.state==='free'?'空闲':`${p.name||'未知程序'} · PID ${p.pid} · ${p.owned?'夜棋进程':'其他程序（保留）'}`}`);}
