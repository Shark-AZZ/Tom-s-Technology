import {fitTurnReminder} from './reminder-layout.js';
// Ordinary UI renders keep the active turn's original start time.
export function createTurnReminder(){
 let activeKey=null,startedAt=0;
 return function update({key,side,enabled,elapsed=0,now=Date.now()}){
  if(!enabled){activeKey=null;return {side:null,edges:false,visible:false,text:''};}
  if(activeKey!==key){activeKey=key;startedAt=now-Math.max(0,elapsed);}
  const ms=Math.max(elapsed,now-startedAt),seconds=Math.floor(ms/1000);
  const progress=Math.min(1,ms/90000);
  const channel=ms<60000?null:ms<90000?'top':Math.floor((ms-90000)/5000)%2===0?'top':'line';
  return {side,edges:true,edgeOpacity:.025+.975*progress,edgeRate:1+1.5*progress*progress*(3-2*progress),
   gentle:ms>=30000&&ms<60000,visible:ms>=60000&&(ms-60000)%5000<2000,channel,
   text:'轮到你了，已思考 '+(seconds>=60?Math.floor(seconds/60)+' 分 '+seconds%60+' 秒':seconds+' 秒')};
 };
}
export function paintTurnReminder(doc,state,{opposite=false,towardBottom=false,duel=false,glowSide=state.side}={}){
 for(const avatar of doc.querySelectorAll('.player .avatar')){
  const active=avatar.dataset.side===glowSide;
  avatar.classList.toggle('turn-glow',active);
 }
 const board=doc.querySelector('.multi-board');
 if(!board)return;
 const edges=doc.querySelector('.board-edge-lights')||board;
 edges.classList.toggle('turn-edges',state.edges);
 const opacity=String(state.edges?(state.edgeOpacity??1):0);
 if(edges.style.getPropertyValue('--turn-edge-opacity')!==opacity)edges.style.setProperty('--turn-edge-opacity',opacity);
 edges.classList.toggle('turn-toward-bottom',state.edges&&towardBottom);
 // Adjust the running animation's rate so changing speed preserves its position.
 if(state.edges)for(const animation of edges.getAnimations?.({subtree:true})||[]){
  if(animation.animationName!=='turn-edge-flow')continue;
  const rate=state.edgeRate??1;
  if(animation.playbackRate===rate)continue;
  if(animation.updatePlaybackRate)animation.updatePlaybackRate(rate);
  else animation.playbackRate=rate;
 }
 for(const popup of doc.querySelectorAll('[data-turn-reminder]')){
  const side=popup.dataset.reminderSide,channel=side?'line':'top';
  const visible=state.visible&&(!state.channel||state.channel===channel)&&(!side||side!==state.side);
  popup.classList.toggle('opposite-reminder',side?duel:opposite);
  popup.hidden=!visible;
  if(!side){
   popup.parentElement.classList.toggle('turn-status-reminding',visible);
   popup.parentElement.classList.toggle('turn-status-gentle',!!state.gentle);
  }
  if(side)popup.parentElement.classList.toggle('showing-turn-reminder',visible);
  const original=popup.parentElement.querySelector('[data-player-hint-base]');
  if(original)original.hidden=visible;
  if(visible&&!popup.dataset.showing){popup.textContent=state.text;if(side)fitTurnReminder(doc,popup);}
  if(side&&!visible){popup.closest('.player')?.classList.remove('reminder-two-lines');popup.style.fontSize='';popup.style.lineHeight='';}
  if(visible)popup.dataset.showing='true';else delete popup.dataset.showing;
 }
}

export function turnAvatarOrbit(side){
 const gradient='turn-orbit-color-'+side;
 return '<svg data-dom-key="turn-orbit-'+side+'" class="turn-avatar-orbit" viewBox="0 0 48 48" preserveAspectRatio="none" aria-hidden="true"><defs><clipPath id="turn-orbit-clip-'+side+'"><rect x="2" y="2" width="44" height="44" rx="14"/></clipPath><linearGradient id="'+gradient+'" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="48" y2="48"><stop offset="0" stop-color="var(--orbit-head)"/><stop offset=".1" stop-color="var(--orbit-light)"/><stop offset=".3" stop-color="var(--orbit-light)" stop-opacity=".38"/><stop offset=".5" stop-color="var(--orbit-light)" stop-opacity=".22"/><stop offset=".7" stop-color="var(--orbit-light)" stop-opacity=".38"/><stop offset=".9" stop-color="var(--orbit-light)"/><stop offset="1" stop-color="var(--orbit-head)"/></linearGradient></defs><rect class="turn-orbit-track" x="2" y="2" width="44" height="44" rx="14"/><rect class="turn-orbit-glow" x="2" y="2" width="44" height="44" rx="14" style="stroke:url(#'+gradient+')"/><rect class="turn-orbit-bloom" clip-path="url(#turn-orbit-clip-'+side+')" pathLength="100" x="2" y="2" width="44" height="44" rx="14"/><rect class="turn-orbit-sweep" clip-path="url(#turn-orbit-clip-'+side+')" pathLength="100" x="2" y="2" width="44" height="44" rx="14"/></svg>';
}
