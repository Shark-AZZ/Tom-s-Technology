export function readRoomSession(storage,session){
 try{const value=JSON.parse(storage.getItem('night-active-room-v2')||session?.getItem('night-active-room')||'null');return value&&/^\d{4}$/.test(value.code)&&typeof value.server==='string'?value:null;}catch{return null;}
}
export function saveRoomSession(storage,session,value){const text=JSON.stringify(value);storage.setItem('night-active-room-v2',text);session?.setItem('night-active-room',text);}
export function clearRoomSession(storage,session){storage.removeItem('night-active-room-v2');session?.removeItem('night-active-room');}
