import {sideName} from '../../shared/games/catalog.js';
export const setupSide=view=>view.setupReady?.w?'b':'w';
export function setupControls(view,{side=setupSide(view),activeSide=setupSide(view),opposite=false}={}){
 if(view.phase!=='setup')return '';
 const ready=!!view.setupReady?.[side],disabled=ready||side!==activeSide;
 const shuffle='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h2c4 0 5 10 9 10h3m-3-3 3 3-3 3M3 15h2c1.5 0 2.5-1.5 3.5-3.5M11.5 8.5C12.5 6.5 13.5 5 15 5h2m-3-3 3 3-3 3"/></svg>';
 const check='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 4 8-8"/></svg>';
 return `<div class="setup-tools army-setup ${opposite?'setup-top':''}" data-setup-side="${side}" data-dom-key="setup-${side}"><strong>${sideName('army',side)}<small>${ready?'已确认':side===activeSide?'布阵中':'等待布阵'}</small></strong><div class="setup-actions"><button class="setup-random" data-action="random-setup" data-side="${side}" ${disabled?'disabled':''}>${shuffle}<span>随机布阵</span></button><button class="setup-confirm primary" data-action="confirm-setup" data-side="${side}" ${disabled?'disabled':''}>${check}<span>${ready?'已确认':'确认布阵'}</span></button></div></div>`;
}
