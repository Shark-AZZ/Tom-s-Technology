export function initClock(room) {
 room.clock ??= {totals:{w:0,b:0},turnMs:0,moveTimes:Array(room.chess.history().length).fill(null),runningSince:null,activeColor:room.chess.turn()};
 return room.clock;
}
export function advanceClock(room,now=Date.now()) {
 const c=initClock(room);
 if(c.runningSince!==null){const dt=Math.max(0,now-c.runningSince);c.totals[c.activeColor]+=dt;c.turnMs+=dt;c.runningSince=now;}
 return c;
}
export function syncClock(room,now=Date.now()) {
 const c=advanceClock(room,now);
 c.runningSince=room.started&&room.chess.history().length>0&&!room.result&&!room.pending&&room.players.length===2&&room.players.every(p=>p.sid)?now:null;
 c.activeColor=room.chess.turn();return c;
}
export function recordTime(room,now=Date.now()) {const c=advanceClock(room,now);c.moveTimes.push(c.turnMs);c.turnMs=0;}
export function rewindClock(room) {
 const c=initClock(room),h=room.chess.history({verbose:true});c.moveTimes=c.moveTimes.slice(0,h.length);c.totals={w:0,b:0};
 for(let i=0;i<h.length;i++)c.totals[h[i].color]+=c.moveTimes[i]||0;
 c.turnMs=0;c.runningSince=null;c.activeColor=room.chess.turn();
}
