import {kinds,kindList,settingsForMode} from '../../shared/games/catalog.js';
export function createOnlineGameChoice(current,initial=current){
 let selected=settingsForMode(initial.kind===current.kind?initial:{kind:initial.kind},'online');
 return {
  get value(){return {...selected};},
  chooseKind(kind){if(kind!==selected.kind)selected=settingsForMode({kind},'online');},
  choosePlay(play){selected=settingsForMode({kind:selected.kind,hidden:play==='hidden',kids:play==='kids'},'online');},
  render(){const play=selected.kids?'kids':selected.hidden?'hidden':'plain',choices=[['plain',selected.kind==='army'?'布阵暗棋':'普通玩法'],...(kinds[selected.kind].hiddenName?[['hidden',kinds[selected.kind].hiddenName]]:[]),...(['gomoku','go'].includes(selected.kind)?[]:[['kids','儿童翻翻棋']])];
   const row=(group,value,label,checked)=>`<label class="online-choice-row"><input type="checkbox" data-online-${group}="${value}" ${checked?'checked':''}><span>${label}</span></label>`;
   return `<div class="online-game-choice"><section><h3>棋种</h3>${kindList.map(kind=>row('kind',kind,kinds[kind].name,selected.kind===kind)).join('')}</section><section><h3>玩法</h3>${choices.map(([value,label])=>row('play',value,label,play===value)).join('')}</section></div>`;
  }
 };
}
