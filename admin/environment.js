import fs from 'node:fs';
import path from 'node:path';
export function inspectEnvironment(root){
 const items=[{label:'运行环境',ok:Number(process.versions.node.split('.')[0])>=22,detail:'Node.js '+process.versions.node}];
 for(const file of ['server/index.js','shared/session-store.js','dist/index.html','runtime.env'])items.push({label:'程序文件',ok:fs.existsSync(path.join(root,file)),detail:file});
 try{const dir=path.join(root,'data');fs.mkdirSync(dir,{recursive:true});const file=path.join(dir,'.panel-write-check-'+process.pid);fs.writeFileSync(file,'ok',{flag:'wx'});fs.unlinkSync(file);items.push({label:'存档目录',ok:true,detail:'可读写'});}catch{items.push({label:'存档目录',ok:false,detail:'无法写入，请检查目录权限'});}
 return items;
}
