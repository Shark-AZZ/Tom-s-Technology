const watched=new WeakSet();
export function clearResultAtmosphere(dialog){dialog?.querySelector('.result-atmosphere')?.remove();}
export function showResultAtmosphere(dialog,outcome){
 clearResultAtmosphere(dialog);
 if(!dialog||!['win','loss'].includes(outcome)||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
 const layer=dialog.ownerDocument.createElement('div');layer.className='result-atmosphere result-'+(outcome==='win'?'fireworks':'rain');layer.setAttribute('aria-hidden','true');
 if(outcome==='win'){
  layer.innerHTML=Array.from({length:3},(_,burst)=>`<span class="result-burst burst-${burst}">${Array.from({length:12},(_,i)=>{const angle=i*Math.PI/6,distance=48+(i%3)*10;return `<i class="result-spark" style="--dx:${(Math.cos(angle)*distance).toFixed(1)}px;--dy:${(Math.sin(angle)*distance+12).toFixed(1)}px;--delay:${burst*.38}s"></i>`;}).join('')}</span>`).join('');
 }else{
  layer.innerHTML=Array.from({length:18},(_,i)=>`<i class="result-raindrop" style="left:${(i*41%97)+1}%;--delay:${(i%7)*.10}s;--fall:${1.05+i%4*.12}s"></i>`).join('');
 }
 layer.addEventListener('animationend',event=>{if(event.target===layer)layer.remove();});dialog.prepend(layer);
 if(!watched.has(dialog)){watched.add(dialog);dialog.addEventListener('close',()=>clearResultAtmosphere(dialog));dialog.addEventListener('cancel',event=>queueMicrotask(()=>{if(!event.defaultPrevented)clearResultAtmosphere(dialog);}));}
}
