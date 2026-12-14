export const presenceLabels={online:'在线',away:'暂时离线',offline:'已掉线'};
export function avatarPresence({mode,side,self,players=[],connected=true,lostAt,permanent=false,now=Date.now(),failedAi=false,aiState}){
 if(mode!=='online')return aiState||(failedAi?'offline':'online');
 if(side===self){if(permanent)return 'offline';if(connected)return 'online';return lostAt&&now-lostAt>=15000?'offline':'away';}
 if(!connected)return lostAt&&now-lostAt>=15000?'offline':'away';
 const player=players.find(p=>p.color===side);if(!player)return 'offline';if(player.departed)return 'offline';if(player.online)return player.away?'away':'online';
 return player.offlineSince&&now-player.offlineSince>=15000?'offline':'away';
}
