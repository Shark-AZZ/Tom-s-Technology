import {probeConnection} from '../shared/service-probe.js';
export {probeConnection} from '../shared/service-probe.js';

export function connectionOrigin(value,secure=false){
 try{const url=new URL(value);return !url.username&&!url.password&&(url.protocol==='https:'||(!secure&&url.protocol==='http:'))?url.origin:null;}catch{return null;}
}
export function connectionCandidates({discovered,shared,preferred,current,cached,fallback,secure=false}){
 const origin=connectionOrigin(current,secure),host=origin&&new URL(origin).hostname,own=host&&host!=='github.io'&&!host.endsWith('.github.io')?origin:null;
 return [...new Set([own,discovered,shared,preferred,cached,fallback].map(value=>connectionOrigin(value,secure)).filter(Boolean))];
}
export async function availableConnection(options,{probe=probeConnection,remember=()=>{}}={}){
 for(const origin of connectionCandidates(options)){try{if(await probe(origin)){remember(origin);return origin;}}catch{}}
 throw Error('联机暂不可用，请稍后再试');
}
