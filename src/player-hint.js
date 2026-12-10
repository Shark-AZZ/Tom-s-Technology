export function playerHint(d,color){
 if(d.result)return d.result.text+'，可以再来一局。';
 if(d.players.some(p=>p.color===color&&!p.online))return '离线中，棋局已保留。';
 if(d.started&&d.players.some(p=>p.color!==color&&!p.online))return d.turn===color?'对方离线中，仍可正常落子。':'对方离线中，等待对方返回。';
 if(!d.started)return d.players.length<2?'等待棋友加入房间。':'等待双方确认准备。';
 if(d.pending)return d.pending.kind==='swap'?'换色申请处理中…':d.pending.kind==='undo'?'悔棋申请处理中…':d.pending.kind==='assist'?'关闭辅助申请处理中…':'求和申请处理中…';
 if(!d.history.length)return color==='w'?'准备好，走出你的第一步。':'等待白方开启棋局。';
 if(d.turn===color)return d.check?'王被将军，必须先解将。':'正在思考下一步…';
 const last=d.history[d.history.length-1];
 if(d.check)return '已将军，等待对方解将。';
 if(last.color===color&&last.promotion)return '兵已升变，等待对方回应。';
 if(last.color===color&&last.captured)return '刚刚吃子，等待对方回应。';
 if(last.color===color&&/O-O/.test(last.san||''))return '王车易位完成，等待对方回应。';
 return '已落子，等待对方回应。';
}
