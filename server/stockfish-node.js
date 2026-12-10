import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {analyzeUci} from './stockfish-uci.js';
const require=createRequire(import.meta.url);
export function analyzeNode(fen,level,options){return analyzeUci((line,error)=>{
 const child=spawn(process.execPath,[require('stockfish').findEngine('lite-single')],{windowsHide:true,stdio:['pipe','pipe','pipe']});let buffer='';
 child.stdout.on('data',chunk=>{buffer+=chunk;const lines=buffer.split(/\r?\n/);buffer=lines.pop();for(const text of lines)line(text);});
 child.on('error',error);child.on('exit',code=>{if(code)error(Error('棋力引擎退出：'+code));});child.stdin.on('error',error);
 return {send:s=>child.stdin.write(s+'\n'),close:()=>child.kill()};
},fen,level,options);}
