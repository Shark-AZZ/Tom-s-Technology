const colors=['w','b'];
export function swapHintSides(hints){if(!hints)return hints;return Object.fromEntries(colors.map(color=>{const value=hints[color==='w'?'b':'w'];return [color,value?{...value,request:value.request?{...value.request,from:color}:null}:value];}));}
export function hintState(room){
 room.hints??={w:{limit:null,used:0,locked:false,rejected:0,request:null},b:{limit:null,used:0,locked:false,rejected:0,request:null}};
 for(const color of colors)if(room.chess?.history({verbose:true}).some(m=>m.color===color))room.hints[color].locked=true;
 return room.hints;
}
export function requestHints(room,color,id){
 const h=hintState(room)[color];if(room.result)throw Error('本局已结束');if(h.locked)throw Error('首次落子后不能申请提示额度');if(h.limit!==null)throw Error('本局提示额度已确定');
 if((h.rejected||0)>=2)throw Error('对方已拒绝提示申请');
 if(!h.request)h.request={id,from:color};return h.request;
}
export function grantHints(room,approver,target,id,count){
 const h=hintState(room)[target];if(!h||target===approver||!h.request||h.request.id!==id)throw Error('提示额度申请已失效');
 if(room.result||h.locked)throw Error('申请者已经落子，无法设置额度');if(!Number.isInteger(count)||count<0||count>999)throw Error('请输入 0～999 的整数');
 h.limit=count;h.request=null;return h;
}
export function rejectHints(room,approver,target,id){
 const h=hintState(room)[target];if(!h||target===approver||!h.request||h.request.id!==id)throw Error('提示额度申请已失效');h.rejected=(h.rejected||0)+1;h.request=null;return h;
}
export function lockHints(room,color){const h=hintState(room)[color];h.locked=true;h.request=null;}
export function canUseHint(room,color){const h=hintState(room)[color];if(room.result)throw Error('本局已结束');if(h.limit===null)throw Error('请先向对方申请提示额度');if(h.used>=h.limit)throw Error('本局提示次数已用完');return h;}
export function spendHint(room,color){const h=canUseHint(room,color);h.used++;return h;}
