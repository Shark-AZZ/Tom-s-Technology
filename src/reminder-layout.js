const contexts=new WeakMap();
export function fitTurnReminder(doc,popup){
 const player=popup.closest('.player'),info=player?.querySelector('.player-info');if(!player||!info?.clientWidth)return;
 player.classList.remove('reminder-two-lines');popup.style.fontSize='';popup.style.lineHeight='';
 const win=doc.defaultView,style=win.getComputedStyle(popup),base=parseFloat(style.fontSize)||10.5,width=Math.max(1,info.clientWidth-12);
 let ctx=contexts.get(doc);if(!ctx){ctx=doc.createElement('canvas').getContext('2d');if(ctx)contexts.set(doc,ctx);}if(!ctx)return;
 const measure=size=>{ctx.font=`${style.fontWeight||400} ${size}px ${style.fontFamily||'sans-serif'}`;return ctx.measureText(popup.textContent).width;};
 const measured=measure(base),single=base*width/Math.max(1,measured);if(single>=9){if(single<base)popup.style.fontSize=single+'px';return;}
 player.classList.add('reminder-two-lines');const height=Math.max(1,popup.parentElement.clientHeight-2);let size=Math.min(10,height/2);
 const rows=size=>{ctx.font=`${style.fontWeight||400} ${size}px ${style.fontFamily||'sans-serif'}`;let lines=1,used=0;for(const char of popup.textContent){const w=ctx.measureText(char).width;if(used+w>width){lines++;used=0;}used+=w;}return lines;};
 while(size>8&&rows(size)>2)size-=.25;popup.style.fontSize=size+'px';popup.style.lineHeight=Math.min(height/2,size+1)+'px';
}
