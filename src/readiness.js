export function withReadyIntent(state,color,intent){
 if(!intent||state.started)return state;
 return {...state,players:state.players.map(p=>p.color===color?{...p,ready:intent.ready,help:intent.help}:p)};
}
