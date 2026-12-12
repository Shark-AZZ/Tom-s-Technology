const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
// A match-local estimate, never a user rating. Compare the expected position
// after our selected move with the position after the player's actual reply.
export function createAdaptiveOpponent(){
 let strength=.25,expected=null,lastPly=-1;
 return {
  profile:()=>({strength}),
  reset(){strength=.25;expected=null;lastPly=-1;},
  observe({ply,reference,selected,kind='chess',hidden=false}){
   if(ply<=lastPly){if(ply<lastPly)this.reset();else return;}
   if(!hidden&&Number.isFinite(reference)&&Number.isFinite(expected)&&Math.abs(reference)<5000&&Math.abs(expected)<5000){
    const loss=Math.max(0,reference-expected),scale=kind==='gomoku'?1200:180;
    const target=clamp(.65-loss/scale-reference/(kind==='gomoku'?12000:1800),0,.85);
    strength=clamp(strength+clamp((target-strength)*.25,-.10,.06),0,.85);
   }
   expected=Number.isFinite(selected)?selected:null;lastPly=ply;
  }
 };
}
export function adaptiveSearch(strength=.25){
 const s=clamp(Number.isFinite(strength)?strength:.25,0,.85);
 return {depth:s>.6?3:2,ms:180+Math.round(s*200),qDepth:s>.65?1:0,noise:Math.round(340-s*240),bestChance:.18+s*.38};
}
