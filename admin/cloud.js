import {Client} from 'ssh2';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
export const cloudFiles=['dist','server','shared','package.json','package-lock.json'];

export function cloudTarget(input){
 const host=String(input.host||'').trim(),port=Number(input.port??22),user=String(input.user||'root');
 if(!/^[a-zA-Z0-9.:_-]{1,253}$/.test(host)||host.startsWith('-')||!Number.isInteger(port)||port<1||port>65535||!/^\w[\w-]{0,31}$/.test(user))throw Error('服务器信息无效');
 return {host,port,username:user};
}
export function createCloudDeploy({root,connect=()=>new Client()}={}){
 let state={running:false,text:'尚未部署',url:'',fingerprint:''};
 const profileFile=path.join(root,'data','cloud-profile.json');
 try{state.profile=JSON.parse(fs.readFileSync(profileFile,'utf8'));state.url=state.profile.url||'';}catch{}
 const status=()=>({...state});
 function session(input,inspect=false){return new Promise((resolve,reject)=>{
  const target=cloudTarget(input),client=connect();let seen='';
  client.once('error',()=>{client.end();if(inspect&&seen)resolve({fingerprint:seen});else reject(Error(seen&&seen!==input.fingerprint?'服务器指纹不匹配，请重新核对':'SSH 连接失败，请检查地址、端口与登录信息'));});
  client.once('ready',()=>resolve({client}));
  client.connect({...target,password:String(input.password||''),readyTimeout:20000,hostVerifier:key=>{
   seen='SHA256:'+createHash('sha256').update(key).digest('base64').replace(/=+$/,'');
   return !inspect&&seen===input.fingerprint;
  }});
 });}
 async function inspect(input){if(state.running)throw Error('正在部署');const result=await session(input,true);state.fingerprint=result.fingerprint;return result;}
 const exec=(client,command)=>new Promise((resolve,reject)=>client.exec(command,(error,stream)=>{
  if(error)return reject(Error('远程命令启动失败'));let output='';stream.on('data',b=>{output=(output+b).slice(-12000);});stream.stderr.on('data',b=>{output=(output+b).slice(-12000);});stream.on('close',code=>code===0?resolve(output):reject(Error('远程部署失败：'+output.slice(-1200))));
 }));
 async function deploy(input){
  if(state.running)throw Error('正在部署');cloudTarget(input);if(!/^SHA256:[A-Za-z0-9+/]{43}$/.test(input.fingerprint||''))throw Error('请先获取并核对服务器指纹');
  state={...state,running:true,text:'正在连接服务器',error:''};
  // Credentials stay in this request closure; neither status nor disk includes them.
  void (async()=>{let client,archive;try{
   ({client}=await session(input));state.text='正在打包当前版本';
   archive=path.join(root,'logs','cloud-release-'+Date.now()+'.tar.gz');
   await new Promise((resolve,reject)=>{const c=spawn('tar',['-czf',archive,...cloudFiles],{cwd:root,windowsHide:true,stdio:'ignore'});c.once('error',reject);c.once('exit',n=>n===0?resolve():reject(Error('打包失败')));});
   const release=String(Date.now());
   await exec(client,'test "$(id -u)" = 0 && command -v systemctl >/dev/null && mkdir -p /opt/night-chess/releases/'+release+' /opt/night-chess/data');
   state.text='正在上传版本';
   await new Promise((resolve,reject)=>client.sftp((err,sftp)=>{if(err)return reject(Error('上传通道失败'));sftp.fastPut(archive,'/opt/night-chess/releases/'+release+'/release.tar.gz',e=>{sftp.end();e?reject(Error('上传失败')):resolve();});}));
   state.text='正在安装并启动服务';
   const script=fs.readFileSync(path.join(root,'deploy','cloud-install.sh'),'utf8').replaceAll('\r\n','\n').replaceAll('__RELEASE__',release);
   await exec(client,"bash -s <<'NIGHT_DEPLOY_SCRIPT'\n"+script+'\nNIGHT_DEPLOY_SCRIPT');
   const target=cloudTarget(input),host=target.host.includes(':')?'['+target.host+']':target.host;
   state.profile={host:target.host,port:target.port,user:target.username,fingerprint:input.fingerprint,url:'http://'+host+':42880/'};
   fs.mkdirSync(path.dirname(profileFile),{recursive:true});fs.writeFileSync(profileFile,JSON.stringify(state.profile));
   state.url='http://'+host+':42880/';state.text='部署完成';
  }catch(e){state.error=String(e.message).replaceAll(String(input.password||'\0'),'[已隐藏]');state.text='部署失败';}
  finally{input.password='';client?.end();if(archive)try{fs.unlinkSync(archive);}catch{}state.running=false;}})();
  return status();
 }
 return {status,inspect,deploy};
}
