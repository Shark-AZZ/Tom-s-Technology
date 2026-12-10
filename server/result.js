const opposite=color=>color==='w'?'b':'w';
const side=color=>color==='w'?'白方':'黑方';
export function concessionResult(actor,reason='resign'){
 const winner=opposite(actor),action=reason==='leave'?'离开':'认输';
 return {winner,reason,actor,text:`${side(winner)}获胜 · ${side(actor)}${action}`};
}
export function resultText(result,viewer=null){
 if(!result)return '';
 // Old saved games contain only a winner and a fixed "opponent" message.
 const reason=result.reason||(/认输/.test(result.text)?'resign':/离开/.test(result.text)?'leave':null);
 if(!['resign','leave'].includes(reason)||!['w','b'].includes(result.winner))return result.text;
 const actor=result.actor||opposite(result.winner),who=viewer?(actor===viewer?'我方':'对方'):side(actor);
 return `${side(result.winner)}获胜 · ${who}${reason==='leave'?'离开':'认输'}`;
}
