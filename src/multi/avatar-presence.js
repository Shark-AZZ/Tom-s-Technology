export const presenceLabels={online:'在线',away:'暂时离线',offline:'已掉线'};
export function avatarPresence({mode,side,self,players=[],connected=true,lostAt,permanent=false,now=Date.now(),failedAi=false,aiState}){
 if(mode!=='online')return aiState||(failedAi?'offline':'online');
 if(side===self){if(permanent)return 'offline';if(connected)return 'online';return lostAt&&now-lostAt>=15000?'offline':'away';}
 if(!connected)return 'away';
 const player=players.find(p=>p.color===side);if(!player)return 'offline';if(player.departed||player.closed)return 'offline';if(player.online)return player.away?'away':'online';
 return 'away';
}
export function opponentPresenceText(player){return player?.departed?'对方已退出':player?.closed?'对方离线中':null;}
