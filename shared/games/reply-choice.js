export function moveId(move){
 return typeof move==='string'?move:(move.from||'')+move.to+(move.promotion||'');
}

// Search has already screened these candidates. Recency only breaks preferences inside this pool.
export function sampleReplies(rows,{score,id,window,recent=[],target,preference=()=>1,rng=Math.random}){
 const loss=row=>target==null?score(rows[0])-score(row):Math.abs(score(row)-target);
 const nearest=Math.min(...rows.map(loss));
 let pool=rows.filter(row=>loss(row)-nearest<=window);
 if(Array.isArray(recent)&&recent.length){
  const age=row=>recent.lastIndexOf(id(row));
  const oldest=Math.min(...pool.map(age));
  pool=pool.filter(row=>age(row)===oldest);
 }
 const weights=pool.map(row=>Math.exp(-1.5*(loss(row)-nearest)/Math.max(1,window))*preference(row));
 let roll=rng()*weights.reduce((sum,w)=>sum+w,0);
 for(let i=0;i<pool.length;i++){roll-=weights[i];if(roll<0)return pool[i];}
 return pool.at(-1);
}

export function replyPosition(view,level){
 const grid=view.grid.map(p=>p?[p.color,p.type,p.cover||''].join('/'):'').join(',');
 const key=[view.kind,!!view.hidden,!!view.kids,!!view.open,view.side,level,grid].join('|');
 let hash=2166136261;
 for(let i=0;i<key.length;i++)hash=Math.imul(hash^key.charCodeAt(i),16777619);
 return 'p'+(hash>>>0).toString(36);
}

export function rememberReply(entries,key,move){
 const updated={...entries};
 delete updated[key];
 updated[key]=[...(entries[key]||[]),moveId(move)].slice(-5);
 return Object.fromEntries(Object.entries(updated).slice(-192));
}
