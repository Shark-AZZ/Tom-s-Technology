import {sideName} from '../../shared/games/catalog.js';
export const setupSide=view=>view.setupReady?.w?'b':'w';
export function setupControls(view,{side=setupSide(view),activeSide=setupSide(view),busy=false}={}){
 if(view.phase!=='setup')return '';
 const ready=!!view.setupReady?.[side],disabled=busy||ready||side!==activeSide;
 return `<div class="army-setup" role="group" aria-label="${sideName('army',side)}布阵" data-setup-side="${side}" data-dom-key="setup-${side}"><button class="setup-random" data-action="random-setup" data-side="${side}" aria-label="随机布阵" ${disabled?'disabled':''}><span>随机<br>布阵</span></button><button class="setup-confirm" data-action="confirm-setup" data-side="${side}" aria-label="${ready?'已确认':'确认布阵'}" ${disabled?'disabled':''}><span>${ready?'已<br>确认':'确认<br>布阵'}</span></button></div>`;
}
