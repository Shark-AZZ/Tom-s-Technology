import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),root=path.dirname(require.resolve('stockfish/package.json')),out=new URL('../public/engine/',import.meta.url);
fs.mkdirSync(out,{recursive:true});
for(const file of ['stockfish-19-lite-single.js','stockfish-19-lite-single.wasm'])fs.copyFileSync(path.join(root,'bin',file),new URL(file,out));
fs.copyFileSync(path.join(root,'Copying.txt'),new URL('Copying.txt',out));
fs.copyFileSync(new URL('../THIRD_PARTY_NOTICES.md',import.meta.url),new URL('SOURCE.md',out));
