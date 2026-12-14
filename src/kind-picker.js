import {kindList,kinds} from '../shared/games/catalog.js';
export function createKindPicker({doc=document,online,current,choose,render}){
 let open=false;
 const focus=()=>doc.querySelector('#game-kind')?.focus({preventScroll:true});
 function close(restore=false){if(!open)return;open=false;render();if(restore)focus();}
 doc.addEventListener('click',event=>{
  const button=event.target.closest('[data-kind-picker]'),option=event.target.closest('[data-kind-choice]');
  if(button&&!online()){open=!open;render();return;}
  if(option&&!online()){const kind=option.dataset.kindChoice;close(true);if(kind!==current())choose(kind);return;}
  if(!event.target.closest('.kind-picker'))close();
 });
 doc.addEventListener('keydown',event=>{
  if(online()||!event.target.closest('.kind-picker'))return;
  if(event.key==='Escape'&&open){event.preventDefault();event.stopPropagation();close(true);return;}
  if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
   event.preventDefault();event.stopPropagation();const options=()=>[...doc.querySelectorAll('[data-kind-choice]')];
   if(!open){open=true;render();const selected=doc.querySelector('[data-kind-choice][aria-selected="true"]');selected?.focus({preventScroll:true});return;}
   const rows=options(),at=rows.indexOf(doc.activeElement),index=event.key==='Home'?0:event.key==='End'?rows.length-1:(at+(event.key==='ArrowDown'?1:-1)+rows.length)%rows.length;rows[index]?.focus({preventScroll:true});
  }
 },true);
 doc.addEventListener('focusout',event=>{if(!event.target.closest('.kind-picker')||event.relatedTarget?.closest('.kind-picker'))return;setTimeout(()=>{if(!doc.activeElement?.closest('.kind-picker'))close();},0);});
 return {html(){if(online())open=false;const kind=current();return `<div class="kind-picker" data-dom-key="kind-picker"><button id="game-kind" type="button" data-kind-picker aria-label="选择棋种" aria-haspopup="listbox" aria-expanded="${open}" aria-controls="kind-options">${kinds[kind].name}<span aria-hidden="true">⌄</span></button>${open?`<div id="kind-options" class="kind-options" role="listbox" aria-label="棋种">${kindList.map(value=>`<button type="button" role="option" data-kind-choice="${value}" aria-selected="${value===kind}">${kinds[value].name}</button>`).join('')}</div>`:''}</div>`;}};
}
