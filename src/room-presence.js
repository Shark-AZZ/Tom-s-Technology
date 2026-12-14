export function installRoomPresence({win=window,doc=document,context}){
 let notified=null;
 function closing(){const c=context();if(!c||!c.sid||notified===c.sid)return;const body=JSON.stringify({code:c.code,roomId:c.roomId,token:c.token,sid:c.sid}),blob=new win.Blob([body],{type:'text/plain'});let sent=false;try{sent=win.navigator.sendBeacon?.(c.server+'/presence-close',blob)===true;}catch{}
  notified=c.sid;if(!sent)try{void win.fetch(c.server+'/presence-close',{method:'POST',body:blob,keepalive:true}).catch(()=>{});}catch{}
 }
 win.addEventListener('beforeunload',closing);
 win.addEventListener('pagehide',event=>{if(!event.persisted)closing();});
 win.addEventListener('pageshow',event=>{notified=null;if(event.persisted)context()?.returned?.();});
}
