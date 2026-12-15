import {fitTurnReminder} from './reminder-layout.js';
export function createPlayerHintLayout(doc=document,win=window){
 const canvas=doc.createElement('canvas'),context=canvas.getContext('2d'),fittedFaces=new WeakMap();let queued=false;
 const observer=win.ResizeObserver?new win.ResizeObserver(()=>schedule()):null,watched=new Set();
 function update(){queued=false;if(!context)return;
  for(const element of watched)if(!element.isConnected){observer?.unobserve(element);watched.delete(element);}
  for(const player of doc.querySelectorAll('.game>.player:not(.battle-player)')){
   const info=player.querySelector('.player-info'),line=player.querySelector('[data-player-hint-base]');if(!info||!line)continue;
   if(!watched.has(info)){observer?.observe(info);watched.add(info);}
   player.classList.remove('hint-two-lines');line.style.fontSize='';line.style.lineHeight='';line.classList.remove('hint-single-line');
   if(player.classList.contains('has-hint')||player.classList.contains('formation-thinking'))continue;
   const style=win.getComputedStyle(line),size=parseFloat(style.fontSize)||11,width=info.clientWidth;if(!width)continue;
   context.font=style.font;const measured=context.measureText(line.textContent).width;
   const fit=player.classList.contains('game-ended')?Math.min(size,size*width/Math.max(1,measured)):size;
   if(measured<=width||fit>=9&&fit<size){line.classList.add('hint-single-line');if(fit<size)line.style.fontSize=fit+'px';}
   else{player.classList.add('hint-two-lines');line.style.fontSize=Math.max(9,size-1)+'px';}
  }
  const board=doc.querySelector('.multi-board');if(board&&!watched.has(board)){observer?.observe(board);watched.add(board);}
  for(const popup of doc.querySelectorAll('.turn-line-reminder:not([hidden])'))fitTurnReminder(doc,popup);
  for(const face of doc.querySelectorAll('.multi-board .token,.multi-board .covered-token,.multi-board .animal-token small')){
   const signature=[face.textContent,face.clientWidth,face.clientHeight,face.className].join('|');
   if(fittedFaces.get(face)===signature)continue;
   face.style.fontSize='';const style=win.getComputedStyle(face),size=parseFloat(style.fontSize);if(!size||!face.clientWidth)continue;
   context.font=style.font;const text=face.textContent||'',spacing=(parseFloat(style.letterSpacing)||0)*Math.max(0,text.length-1),width=context.measureText(text).width+spacing;
   const availableWidth=Math.max(1,face.clientWidth-parseFloat(style.paddingLeft||0)-parseFloat(style.paddingRight||0)-2),availableHeight=Math.max(1,face.clientHeight-2);
   const scale=Math.min(1,availableWidth/Math.max(1,width),availableHeight/size);
   if(scale<1)face.style.fontSize=Math.floor(size*scale*100)/100+'px';
   fittedFaces.set(face,[face.textContent,face.clientWidth,face.clientHeight,face.className].join('|'));
  }
 }
 function schedule(){if(queued)return;queued=true;win.requestAnimationFrame(update);}
 win.addEventListener('resize',schedule,{passive:true});return schedule;
}
