export const discoveryLifetime=90*60*1000;
export function discoveryPayload(server,now=Date.now()){
 if(server){const url=new URL(server);if(url.protocol!=='https:'||url.username||url.password)throw Error('无效的公网地址');server=url.origin;}
 return {version:1,server,issuedAt:now,expiresAt:now+discoveryLifetime};
}
export function validDiscovery(payload,now=Date.now()){
 if(payload?.version!==1||!Number.isSafeInteger(payload.issuedAt)||!Number.isSafeInteger(payload.expiresAt)||payload.issuedAt>now+300000||payload.expiresAt<=now||payload.expiresAt<=payload.issuedAt||payload.expiresAt-payload.issuedAt>discoveryLifetime)return false;
 if(payload.server==='')return true;
 try{const url=new URL(payload.server);return url.protocol==='https:'&&!url.username&&!url.password&&url.origin===payload.server;}catch{return false;}
}
