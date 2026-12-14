export function roomInvitation(page,{server,code,invite}){const url=new URL(page);url.search='';url.hash='';url.searchParams.set('server',server);url.searchParams.set('room',code);url.searchParams.set('invite',invite);return url.href;}
export function invitationFromPage(page){const p=new URL(page).searchParams,code=p.get('room'),invite=p.get('invite');return /^\d{4}$/.test(code||'')&&/^[a-f0-9]{48}$/.test(invite||'')?{code,invite}:null;}
export function validRoomPassphrase(value){return /^[\p{Script=Han}]{2,12}$/u.test(String(value||'').trim().normalize('NFC'));}
