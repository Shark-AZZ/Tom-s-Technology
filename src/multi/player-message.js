import {sideName} from '../../shared/games/catalog.js';
export function playerTurnMessage({mode,side,turn,self,kind,check=false,waiting=false,ended=false}){
 if(ended)return '本局已结束，可查看棋盘。';
 if(waiting)return mode==='online'?'双方准备后开始。':'点击棋盘中央开始。';
 if(mode==='practice'||mode==='duel'){
  if(side!==turn)return '等待'+sideName(kind,turn)+'落子。';
  return check?'被将军，请先解将。':'轮到本方，请落子。';
 }
 if(side===turn)return side===self?(check?'我方被将军，请先解将。':'轮到你，请落子。'):'对方正在思考。';
 return side===self?'等待对方落子。':'等待你落子。';
}
