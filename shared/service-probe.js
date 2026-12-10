import {io} from 'socket.io-client';
export function probeConnection(origin,{makeSocket=io,timeout=8000}={}){
 return new Promise(resolve=>{
  const socket=makeSocket(origin,{autoConnect:false,transports:['websocket','polling'],tryAllTransports:true,reconnection:false,timeout});let done=false;
  const finish=value=>{if(done)return;done=true;clearTimeout(timer);socket.disconnect();resolve(value);};
  const timer=setTimeout(()=>finish(false),timeout);
  socket.on('server-info',info=>finish(info?.service==='night-chess'&&info.version===1));socket.on('connect_error',()=>finish(false));socket.connect();
 });
}
