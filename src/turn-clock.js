// Keep the opponent's last move time visible; reset the active player's clock
// when a new turn begins. Cumulative totals remain available for persistence.
export function thinkingTimes(data,liveTotals){
 const last={w:0,b:0},recorded={w:0,b:0},clock=data.clock||{};
 (data.history||[]).forEach((move,i)=>{const color=move.color||(i%2?'b':'w'),ms=Math.max(0,clock.moveTimes?.[i]||0);last[color]=ms;recorded[color]+=ms;});
 if(!data.result){const color=data.turn,delta=Math.max(0,(liveTotals[color]||0)-(clock.totals?.[color]||0));last[color]=Math.max(0,Number.isFinite(clock.turnMs)?clock.turnMs+delta:(liveTotals[color]||0)-recorded[color]);}
 return last;
}
