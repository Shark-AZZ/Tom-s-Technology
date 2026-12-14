import {createTunnel} from './tunnel.js';
export function createChannels(options,create=createTunnel){
 const primary=create(options),backup=create(options);let provider='cloudflare';
 function start(value='cloudflare'){provider=value;primary.start(value);}
 function stop(){primary.stop();backup.stop();}
 function tick(enabled){const current=primary.status();if(enabled&&provider==='cloudflare'&&current.wanted&&/限流/.test(current.error)&&backup.status().state==='stopped')backup.start('localhost');}
 function status(){const current=primary.status(),alternate=backup.status();return !current.connected&&alternate.connected?{...alternate,text:'免账号备用通道 · 已连接',error:''}:current;}
 function startOne(value){if(value==='cloudflare'){provider=value;primary.start(value);}else if(value==='localhost')backup.start(value);else throw Error('通道无效');}
 function stopOne(value){if(value==='cloudflare')primary.stop();else if(value==='localhost')backup.stop();}
 return {start,stop,tick,status,startOne,stopOne,list:()=>[{provider:'cloudflare',...primary.status()},{provider:'localhost',...backup.status()}]};
}
