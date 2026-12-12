// Search identities exclude random piece IDs, but include every rule-relevant
// board attribute. Two independent 32-bit accumulators keep keys compact.
export function searchPositionKeys(g){
 let a=2166136261,b=2246822519;
 for(let i=0;i<g.grid.length;i++){
  const p=g.grid[i],code=p?((p.type?.charCodeAt(0)||0)|((p.cover?.charCodeAt(0)||0)<<7)|((p.color==='w'?1:p.color==='b'?2:0)<<14)|(p.revealed===false?1<<16:0)|(p.public?1<<17:0)):0;
  a=Math.imul(a^(code+i*131),16777619);b=Math.imul(b^(code+i*521),-2048144789);b=(b<<13)|(b>>>19);
 }
 const board=(a>>>0)+','+(b>>>0)+':'+g.side;
 return {repetition:board,search:board+':'+(g.ep||'-')+':'+(g.quiet||0)+':'+!!g.assigned};
}
