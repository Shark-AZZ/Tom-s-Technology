import {fitTurnReminder} from './reminder-layout.js';
export function hintTextLayout(text,width,measure,{base=11,min=8.5}={}){
 const measured=measure(text,base),single=base*width/Math.max(1,measured);
 if(single>=9||measured<=width)return {lines:1,size:Math.min(base,single)};
 const rows=size=>{let count=1,used=0;for(const char of text){const n=measure(char,size);if(used+n>width&&used){count++;used=0;}used+=n;}return count;};
 let size=Math.min(base,10.5);while(size>min&&rows(size)>2)size=Math.max(min,size-.25);return {lines:2,size};
}
export function createPlayerHintLayout(doc=document,win=window){
 const canvas=doc.createElement('canvas'),context=canvas.getContext('2d'),fittedFaces=new WeakMap();let queued=false;
 const observer=win.ResizeObserver?new win.ResizeObserver(()=>schedule()):null,watched=new Set();
 function update(){queued=false;if(!context)return;
  for(const element of watched)if(!element.isConnected){observer?.unobserve(element);watched.delete(element);}
  for(const player of doc.querySelectorAll('.game>.player:not(.battle-player)')){
   const info=player.querySelector('.player-info'),line=player.querySelector('[data-player-hint-base]');if(!info||!line)continue;
   if(!watched.has(info)){observer?.observe(info);watched.add(info);}
   player.classList.remove('hint-two-lines');line.style.fontSize='';line.style.lineHeight='';line.classList.remove('hint-single-line');
   if(player.classList.contains('formation-thinking'))continue;
   const style=win.getComputedStyle(line),size=parseFloat(style.fontSize)||11,width=info.clientWidth;if(!width)continue;
   const fit=hintTextLayout(line.textContent,width,(text,fontSize)=>{context.font=`${style.fontWeight||400} ${fontSize}px ${style.fontFamily||'sans-serif'}`;return context.measureText(text).width;},{base:Math.min(size,11)});
   line.style.fontSize=fit.size+'px';
   if(fit.lines===1)line.classList.add('hint-single-line');
   else{player.classList.add('hint-two-lines');const available=player.querySelector('.player-hint')?.clientHeight||22;line.style.lineHeight=Math.min(11,available/2)+'px';}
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
