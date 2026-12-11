import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
const root=process.cwd(),rows=[];
function add(relative){const full=path.join(root,relative),data=fs.readFileSync(full);rows.push({path:relative.replaceAll('\\','/'),sha:createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex'),size:data.length});}
function walk(relative){for(const d of fs.readdirSync(path.join(root,relative),{withFileTypes:true})){const rel=path.join(relative,d.name);if(d.isDirectory())walk(rel);else if(!/\.(exe|log)$/i.test(d.name))add(rel);}}
for(const dir of ['.github','admin','deploy','desktop','scripts','server','shared','src','tests'])walk(dir);
for(const file of ['.env.production','.gitignore','AGENTS.md','README.md','DEPLOYMENT.md','THIRD_PARTY_NOTICES.md','index.html','package.json','package-lock.json','vite.config.js'])add(file);
console.log(JSON.stringify(rows));
