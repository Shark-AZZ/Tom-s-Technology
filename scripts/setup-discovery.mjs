import {generateKeyPairSync,randomBytes} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..'),data=path.resolve(process.argv[2]||path.join(root,'data'));
fs.mkdirSync(data,{recursive:true});const file=path.join(data,'discovery-key.json');
let saved;
if(fs.existsSync(file))saved=JSON.parse(fs.readFileSync(file,'utf8'));
else{const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});saved={relay:'https://ntfy.sh',topic:'night-chess-'+randomBytes(16).toString('hex'),publicKey:publicKey.export({format:'jwk'}),privateKey:privateKey.export({format:'jwk'})};fs.writeFileSync(file,JSON.stringify(saved),{mode:0o600});}
fs.mkdirSync(path.join(root,'shared'),{recursive:true});fs.writeFileSync(path.join(root,'shared','discovery-config.json'),JSON.stringify({relay:saved.relay,topic:saved.topic,publicKey:saved.publicKey},null,2)+'\n');
console.log('已初始化自动连接；签名私钥保留在本地 data 目录。');
