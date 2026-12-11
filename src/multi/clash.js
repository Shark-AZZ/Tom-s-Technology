import {pieceName} from '../../shared/games/catalog.js';
export function clashOverlay(clash,{now=Date.now(),opposite=false,dual=false}={}){
 if(!clash||clash.expiresAt<=now)return '';
 const content=`<span>PK</span><div>${clash.pieces.map(p=>`<b class="clash-piece ${p.color}">${pieceName('army',p.type,p.color)}</b>`).join('<i>×</i>')}</div>`;
 return dual?`<div class="clash-overlay dual-clash" data-dom-key="clash" role="status" aria-label="双方PK亮棋"><section class="clash-card clash-top" aria-label="上方PK展示">${content}</section><section class="clash-card clash-bottom" aria-label="下方PK展示">${content}</section></div>`:`<div class="clash-overlay ${opposite?'opposite':''}" data-dom-key="clash" role="status" aria-label="PK亮棋">${content}</div>`;
}
