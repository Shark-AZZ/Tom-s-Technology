// Chat is separate from board snapshots and localStorage. Storage failures never
// block a move or a send; the current conversation remains in page memory.
export function createChatHistory(indexedDB=globalThis.indexedDB){
 const rooms=new Map();let db;
 const open=()=>db??=new Promise(resolve=>{try{const r=indexedDB.open('night-chat',1);r.onupgradeneeded=()=>r.result.createObjectStore('messages',{keyPath:['room','id']});r.onsuccess=()=>resolve(r.result);r.onerror=()=>resolve(null);}catch{resolve(null);}});
 function merge(room,messages=[]){let rows=rooms.get(room);if(!rows){rows=new Map();rooms.set(room,rows);}for(const m of messages)rows.set(m.id,m);return [...rows.values()].sort((a,b)=>a.at-b.at);}
 async function load(room){const d=await open();if(!d)return merge(room);return new Promise(resolve=>{try{const r=d.transaction('messages').objectStore('messages').getAll(IDBKeyRange.bound([room,''],[room,'\uffff']));r.onsuccess=()=>resolve(merge(room,r.result.map(({room,...m})=>m)));r.onerror=()=>resolve(merge(room));}catch{resolve(merge(room));}});}
 async function store(room,messages){merge(room,messages);const d=await open();if(!d)return;try{const tx=d.transaction('messages','readwrite'),s=tx.objectStore('messages');for(const m of messages)s.put({...m,room,savedAt:Date.now()});tx.onabort=()=>{};}catch{}}
 async function clean(){const d=await open();if(!d)return;try{const tx=d.transaction('messages','readwrite'),s=tx.objectStore('messages'),r=s.openCursor();r.onsuccess=()=>{const c=r.result;if(!c)return;if(c.value.savedAt<Date.now()-7*86400000)c.delete();c.continue();};}catch{}}
 const view=(room,messages=[])=>[...new Map([...(rooms.get(room)||new Map()),...messages.map(m=>[m.id,m])]).values()].sort((a,b)=>a.at-b.at);
 void clean();return {merge,store,load,view};
}
