export function secureInt(limit,cryptoApi=globalThis.crypto){
 if(!Number.isSafeInteger(limit)||limit<1||limit>0x100000000)throw Error('随机范围无效');
 const max=Math.floor(0x100000000/limit)*limit,word=new Uint32Array(1);let n;
 do{cryptoApi.getRandomValues(word);n=word[0];}while(n>=max);return n%limit;
}
export function shuffle(items,random=secureInt){const result=items.slice();for(let i=result.length-1;i>0;i--){const j=random(i+1);[result[i],result[j]]=[result[j],result[i]];}return result;}
export const arrangementKey=grid=>grid.map(p=>p?p.color+':'+p.type:'-').join('|');
export function freshShuffle(items,{valid=()=>true,used=new Set(),random=secureInt,key=arrangementKey}={}){
 const group=key(items).slice(0,key(items).lastIndexOf(':')+1),marker='@last:'+group;let previous=null;for(const entry of used)if(entry.startsWith(marker))try{previous=JSON.parse(entry.slice(marker.length));}catch{}
 let best=null,bestScore=Infinity,samples=0;
 for(let tries=0;tries<65536;tries++){const result=shuffle(items,random),signature=key(result);if(!valid(result)||used.has(signature))continue;const score=previous?result.reduce((n,p,i)=>n+(previous[i]===(p?p.color+':'+p.type:null)?1:0),0):0;if(score<bestScore){best=result;bestScore=score;}if(!score||++samples>=32)break;}
 if(best){used.add(key(best));for(const entry of used)if(entry.startsWith(marker))used.delete(entry);used.add(marker+JSON.stringify(best.map(p=>p?p.color+':'+p.type:null)));return best;}
 throw Error('暂时无法生成新的合法随机布局，请重试');
}
export function createShuffleLedger({load=()=>[],save=()=>{}}={}){const used=new Set(load());return {used,flush:()=>save([...used])};}
