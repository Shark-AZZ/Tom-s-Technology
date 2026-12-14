export function createPlayerHintLayout(doc=document,win=window){
 const canvas=doc.createElement('canvas'),context=canvas.getContext('2d');let queued=false;
 const observer=win.ResizeObserver?new win.ResizeObserver(()=>schedule()):null,watched=new WeakSet();
 function update(){queued=false;if(!context)return;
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
 }
 function schedule(){if(queued)return;queued=true;win.requestAnimationFrame(update);}
 win.addEventListener('resize',schedule,{passive:true});return schedule;
}
