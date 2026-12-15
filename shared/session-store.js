const obsolete=['night-local','night-local-times','night-local-clock-v2'];
export function safeStorage(resolve){
 const memory=new Map();let disk,cleaned=false;try{disk=typeof resolve==='function'?resolve():resolve;}catch{}
 function clean(force=false){if(cleaned&&!force)return;cleaned=true;for(const key of obsolete)try{disk?.removeItem(key);}catch{}}
 return {
  getItem(key){if(memory.has(key))return memory.get(key);try{return disk?.getItem(key)??null;}catch{return null;}},
  setItem(key,value){value=String(value);if(!disk&&memory.get(key)===value)return;memory.set(key,value);try{if(disk){disk.setItem(key,value);memory.delete(key);return;}}catch{}clean(true);try{if(disk){disk.setItem(key,value);memory.delete(key);}}catch{/* Gameplay continues with this page's memory copy. */}},
  removeItem(key){memory.set(key,null);try{if(disk){disk.removeItem(key);memory.delete(key);}}catch{}},clean
 };
}

function layoutKey(value){
 value=String(value);if(value.startsWith('@')||/^#[a-f0-9]{16}$/.test(value))return value;
 let a=2166136261,b=3339675911;for(let i=0;i<value.length;i++){const c=value.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,2246822519);}
 return '#'+(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');
}
export class CompactLayoutLedger extends Set {
 add(value){const result=super.add(layoutKey(value));if(this.size>4096)for(const entry of this){if(!entry.startsWith('@'))super.delete(entry);if(this.size<=4096)break;}return result;}
 has(value){return super.has(layoutKey(value));}
 delete(value){return super.delete(layoutKey(value));}
}

// A shared piece dictionary, grid deltas and one move list replace repeated frames.
export function compactGame(game){
 if(!game.raw)return game.serialize();
 const current=game.raw(),pieces=[null],known=new Map([['null',0]]);let previous=[];
 const encode=frame=>{
  const {grid,log,...data}=frame,changes=[];
  if(data.kind==='go'&&data.go?.seen){data.go={...data.go,seenCount:data.go.seen.length};delete data.go.seen;}
  const refs=grid.map((piece,index)=>{const key=JSON.stringify(piece);let ref=known.get(key);if(ref===undefined){ref=pieces.length;known.set(key,ref);pieces.push(piece);}if(previous[index]!==ref)changes.push([index,ref]);return ref;});previous=refs;
  return {data,ply:log.length,changes};
 };
 const initial=encode(game.initial),frames=game.frames.map(encode),last=encode(current);
 return {format:'grid-delta-v1',pieces,log:current.log,initial,frames,current:last,...(current.kind==='go'?{goPositions:current.go.seen}:{})};
}
export function restoreGame(saved){
 if(saved?.format!=='grid-delta-v1')return saved;
 let refs=[];
 const decode=frame=>{for(const [index,ref] of frame.changes)refs[index]=ref;const data={...frame.data};if(data.kind==='go'&&saved.goPositions){const {seenCount,...go}=data.go;data.go={...go,seen:saved.goPositions.slice(0,seenCount)};}return {...data,grid:refs.map(ref=>saved.pieces[ref]?{...saved.pieces[ref]}:null),log:saved.log.slice(0,frame.ply).map(move=>({...move}))};};
 const initial=decode(saved.initial),frames=saved.frames.map(decode),current=decode(saved.current);
 return {initial,frames,current};
}
