export async function verifyPublicServer(server,{fetcher=fetch}={}){
 try{const response=await fetcher(server+'/health',{cache:'no-store',signal:AbortSignal.timeout(6000)});if(!response.ok)return false;const value=await response.json();return value.ok===true&&value.service==='night-chess'&&value.version===1;}catch{return false;}
}
