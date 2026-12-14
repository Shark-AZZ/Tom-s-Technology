const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const fresh=()=>({strength:.25,samples:0,thinkMs:0,attack:.5,defense:.5});
// Only small numeric learning summaries persist. Move timing is deliberately a
// weak signal; expected replies, concrete tactical purpose and outcomes dominate.
export function createAdaptiveOpponent(saved={}){
 const ratings={};for(const [k,v] of Object.entries(saved.kinds||{}))if(Number.isFinite(v.strength))ratings[k]={strength:clamp(v.strength,0,.95),samples:clamp(v.samples||0,0,100000),thinkMs:clamp(v.thinkMs||0,0,300000),attack:clamp(v.attack??.5,0,1),defense:clamp(v.defense??.5,0,1),lastResult:v.lastResult};
 let kind='chess',strength=ratings.chess?.strength??.25,expected=null,lastPly=-1,lastMove=-1,moveEvidence=null;
 function commit(){ratings[kind]={...(ratings[kind]||fresh()),strength};}
 return {
  profile(level='normal'){const offset=level==='easy'?-.32:level==='hard'?.16:0,r=ratings[kind]||fresh();return {strength:clamp(strength+offset,0,level==='easy'?.65:.95),userSkill:strength,level,style:{attack:r.attack,defense:r.defense},samples:r.samples};},
  export(){commit();return {version:1,kinds:{...ratings}};},
  reset(next){if(next){commit();kind=next;strength=ratings[kind]?.strength??.25;}else strength=.25;expected=null;lastPly=-1;lastMove=-1;moveEvidence=null;},
  playerMove({ply,elapsed,purpose,attack,defense,technique=false,assisted=false}){
   if(ply===lastMove)return;lastMove=ply;moveEvidence=null;if(assisted)return;const r=ratings[kind]||fresh();
   for(const [key,value] of Object.entries({attack,defense}))if(Number.isFinite(value))r[key]=(r[key]??.5)*.85+clamp(value,0,1)*.15;
   r.thinkMs=r.thinkMs?r.thinkMs*.8+clamp(elapsed||0,0,300000)*.2:clamp(elapsed||0,0,300000);r.samples++;
   moveEvidence={purpose:Number.isFinite(purpose)?clamp(purpose,0,1):null,technique,fast:elapsed>150&&elapsed<3500};ratings[kind]=r;
  },
  result(won,id){if(id&&ratings[kind]?.lastResult===id)return false;strength=clamp(strength+(won===null?0:won ? .055 : -.12),0,.95);commit();if(id)ratings[kind].lastResult=id;return true;},
  observe({ply,reference,selected,kind:nextKind='chess',hidden=false}){
   if(nextKind!==kind){this.reset(nextKind);}if(ply<=lastPly){if(ply<lastPly){expected=null;lastPly=-1;}else return;}
   let evidence=null;
   if(!hidden&&Number.isFinite(reference)&&Number.isFinite(expected)){
    const scale=kind==='gomoku'?100000:kind==='jungle'?400:240;
    const current=Math.tanh(reference/scale),previous=Math.tanh(expected/scale);
    const swing=previous-current;
    // A stable evaluation says little about ability, especially in a quiet opening.
    if(Math.abs(swing)>.04)evidence=clamp(strength+swing*.8,0,.95);
   }
   if(!hidden&&moveEvidence?.purpose!=null)evidence=evidence==null?moveEvidence.purpose:evidence*.65+moveEvidence.purpose*.35;
   if(evidence!=null){
    if(!moveEvidence?.technique&&moveEvidence?.purpose!=null&&reference>=expected&&expected!=null)evidence=Math.min(strength,evidence);
    if(moveEvidence?.technique)evidence+=.06;if(moveEvidence?.fast&&evidence>.6)evidence+=.015;strength=clamp(strength+clamp((evidence-strength)*.22,-.08,.04),0,.95);}
   expected=Number.isFinite(selected)?selected:null;lastPly=ply;moveEvidence=null;commit();
  }
 };
}
export function adaptiveSearch(strength=.25,level='normal'){
 const s=clamp(Number.isFinite(strength)?strength:.25,0,.95);
 if(level==='easy')return {depth:1,ms:110,qDepth:0,noise:Math.round(190-s*60),bestChance:.08+s*.25,supportWin:true,target:0};
 if(level==='hard')return {depth:2+Math.round(s*3),ms:300+Math.round(s*650),qDepth:s>.65?3:1,noise:Math.round(80*(1-s)),bestChance:.65+s*.35};
 return {depth:s<.62?1:s<.85?2:3,ms:120+Math.round(s*280),qDepth:s>.72?1:0,noise:Math.round(150-s*75),bestChance:.12+s*.6};
}

export function opponentProfile(mode,level,opponent){
 if(level==='maximum')return undefined;
 if(mode==='ai')return opponent.profile(level);
 if(mode==='battle')return {level,strength:{easy:.12,normal:.45,hard:.8}[level]};
}
