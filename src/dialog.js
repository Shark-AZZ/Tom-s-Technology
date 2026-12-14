import {openUiMotion,closeUiMotion} from './ui-motion.js';
// A persistent dialog and scroll lock avoid Safari restoring focus to an input
// below the board when its virtual keyboard closes.
let savedScroll=null,restoreUntil=0;
export function resetDialogScrollRestore(){restoreUntil=0;savedScroll=null;}
function restoreScroll(){if(Date.now()<restoreUntil&&savedScroll&&!document.querySelector('#dialog')?.hasAttribute('open'))window.scrollTo(savedScroll.x,savedScroll.y);}
window.visualViewport?.addEventListener('resize',restoreScroll);
function updateDialogViewport(){const viewport=window.visualViewport;document.documentElement.style.setProperty('--dialog-viewport-height',`${viewport?.height||window.innerHeight}px`);document.documentElement.style.setProperty('--dialog-viewport-top',`${viewport?.offsetTop||0}px`);}
window.visualViewport?.addEventListener('resize',updateDialogViewport);
window.visualViewport?.addEventListener('scroll',updateDialogViewport);
window.addEventListener('resize',updateDialogViewport);
// Keyboard closing may restore the saved position; a new user gesture takes priority.
function stopRestoring(){if(!document.querySelector('#dialog')?.hasAttribute('open'))restoreUntil=0;}
document.addEventListener('pointerdown',stopRestoring,{capture:true,passive:true});
document.addEventListener('touchmove',stopRestoring,{capture:true,passive:true});
document.addEventListener('wheel',stopRestoring,{capture:true,passive:true});
function lockScroll(){if(document.body.classList.contains('dialog-locked'))return;savedScroll={x:window.scrollX,y:window.scrollY};document.body.style.top=`-${savedScroll.y}px`;document.body.classList.add('dialog-locked');}
export function closeDialog(){
 const dlg=document.querySelector('#dialog');if(!dlg?.hasAttribute('open'))return;
 closeUiMotion(dlg);
 if(dlg.contains(document.activeElement))document.activeElement.blur();
 document.querySelector('.game-heading')?.focus({preventScroll:true});
 if(typeof dlg.close==='function')dlg.close();else{dlg.removeAttribute('open');dlg.dispatchEvent(new Event('close'));}unlockScroll();
}
function unlockScroll(){if(!document.body.classList.contains('dialog-locked'))return;document.body.classList.remove('dialog-locked');document.body.style.top='';restoreUntil=Date.now()+700;restoreScroll();requestAnimationFrame(restoreScroll);setTimeout(restoreScroll,300);}
export function renderModal(title,body,buttons){
 let dlg=document.querySelector('#dialog');if(!dlg){dlg=document.createElement('dialog');dlg.id='dialog';document.body.append(dlg);}
 if(!dlg.querySelector('.dialog-title')){dlg.innerHTML='<div class="dialog-icon">✦</div><h2 class="dialog-title"></h2><div class="dialog-body"></div><div class="dialog-actions"></div>';dlg.addEventListener('close',()=>{if(!dlg.hasAttribute('open'))unlockScroll();});dlg.addEventListener('cancel',event=>{if(!event.defaultPrevented)queueMicrotask(()=>{if(!event.defaultPrevented)unlockScroll();});});}
 dlg.querySelector('.dialog-title').innerHTML=title;
 const content=dlg.querySelector('.dialog-body');if(content.dataset.markup!==body){content.innerHTML=body;content.dataset.markup=body;}
 dlg.classList.toggle('settings-dialog',!!content.querySelector('.ai-fields,.online-game-choice'));updateDialogViewport();
 const actions=dlg.querySelector('.dialog-actions');while(actions.children.length>buttons.length)actions.lastElementChild.remove();
 actions.classList.toggle('promotion-actions',buttons.length===4&&buttons.every(button=>button.className==='promotion-choice'));
 buttons.forEach((button,index)=>{let el=actions.children[index];if(!el){el=document.createElement('button');el.type='button';actions.append(el);}el.dataset.modal=index;el.className=button.className||(index===buttons.length-1?'primary':'secondary');el.innerHTML=button.text;el.disabled=!!button.disabled;el.onclick=()=>{closeDialog();button.fn?.();};});
 dlg.oncancel=null;
 if(!dlg.hasAttribute('open')){lockScroll();try{if(typeof dlg.showModal==='function')dlg.showModal();else{dlg.setAttribute('open','');dlg.setAttribute('role','dialog');dlg.setAttribute('aria-modal','true');}}catch(e){unlockScroll();throw e;}openUiMotion(dlg);dlg.querySelector('.dialog-title').setAttribute('tabindex','-1');dlg.querySelector('.dialog-title').focus({preventScroll:true});}
}
