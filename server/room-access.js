import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
export function normalizeRoomPassphrase(value){const text=String(value??'').trim().normalize('NFC');if(!/^[\p{Script=Han}]{2,12}$/u.test(text))throw Error('请输入 2～12 个汉字作为入房口令');return text;}
export const allRoomPlayersClosed=room=>room.players.every(p=>p.closed||p.departed);
export function createRoomAccess(dataDir){
 const file=path.join(dataDir,'room-access.key');let key;try{key=fs.readFileSync(file);}catch(error){if(error.code!=='ENOENT')throw error;key=randomBytes(32);fs.writeFileSync(file,key,{flag:'wx',mode:0o600});}
 if(key.length!==32)throw Error('房间访问密钥无效');
 return {
  key(code,passphrase){return passphrase===undefined?code:'private:'+createHmac('sha256',key).update(code+'\0'+normalizeRoomPassphrase(passphrase)).digest('hex');},
  initialize(room,roomKey){room.roomKey??=roomKey||room.code;room.roomId??=randomBytes(16).toString('hex');room.invite??=randomBytes(24).toString('hex');return room;},
  invitation(rooms,token){if(typeof token!=='string'||! /^[a-f0-9]{48}$/.test(token))return null;const value=Buffer.from(token,'hex');return [...rooms.values()].find(r=>r.invite&&timingSafeEqual(Buffer.from(r.invite,'hex'),value))||null;},
  identity(rooms,id){return typeof id==='string'?[...rooms.values()].find(r=>r.roomId===id)||null:null;}
 };
}
