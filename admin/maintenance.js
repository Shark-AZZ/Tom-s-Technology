export function createMaintenance(h){
 let running=false,kind='',summary='尚未自检',items=[],finishedAt=null,lastRepair=0;
 const item=(label,ok,detail)=>items.push({label,ok,detail});
 async function perform(repair){
  try{
   if(h.environment)items.push(...await h.environment());
   let ports=await h.ports();for(const line of h.portLines(ports))item('端口',true,line);
   let healthy=await h.local();
   if(repair&&!healthy){await h.stopService();await h.release();ports=await h.ports();const occupied=ports.ports?.find(p=>p.port===(h.gamePort||31880)&&p.state==='listening');healthy=await h.local();if(occupied&&!healthy)throw Error(`${h.gamePort||31880} 被 ${occupied.name||'其他程序'} 占用，未强制关闭`);if(!healthy)h.startService();for(let i=0;i<30&&!healthy;i++){await h.delay(250);healthy=await h.local();}}
   if(repair&&healthy){const current=await h.ports();items=items.filter(x=>x.label!=='端口');for(const line of h.portLines(current))item('端口',true,line);}
   item('棋局服务',healthy,healthy?'本地服务正常':'本地服务不可用');if(!healthy)throw Error('请检查端口占用或启动棋局服务');
   const mode=h.mode();if(mode==='lan'){item('公网通道',true,'当前仅本机与局域网');summary='自检完成 · 本地服务正常';return;}
   let channel=h.channel(),url=h.publicUrl(),online=url?await h.public(url):false;
   if(repair&&!online&&['cloudflare','localhost'].includes(mode)){
    if(channel.state==='waiting'){item('公网通道',false,channel.text);summary='正在等待通道重试，保留供应商冷却时间';return;}
    if(channel.state!=='starting'){h.stopTunnel();h.startTunnel();}
    for(let i=0;i<40;i++){channel=h.channel();if(channel.connected||['waiting','failed'].includes(channel.state))break;await h.delay(500);}
    url=h.publicUrl();online=url?await h.public(url):false;
   }
   item('公网连接',online,online?'HTTPS 与夜棋服务身份验证通过':h.channel().text||'公网连接不可用');
   if(online){await h.sync(url);const state=h.discovery();item('地址同步',state.ready&&state.server===url,state.text);}
   summary=online?'自检完成 · 联机连接正常':'本地正常 · 公网连接仍需检查';
  }catch(e){summary=e.message;item('检查结果',false,e.message);}finally{
   if(h.cloud)try{const result=await h.cloud();if(result){for(const row of result.items)item('云端 · '+row.label,row.ok,row.detail);if(!result.available)summary+=' · 云端公网需处理';}}catch(e){item('云端检查',false,e.message);}
   running=false;finishedAt=Date.now();
  }
 }
 function start(repair=false){if(running)return false;if(repair&&Date.now()-lastRepair<30000){summary='请等待 30 秒后再次重连';return false;}if(repair)lastRepair=Date.now();running=true;kind=repair?'自检并重连':'自检';items=[];summary=kind+'进行中';void perform(repair);return true;}
 return {start,status:()=>({running,kind,summary,items:[...items],finishedAt,text:[summary,...items.map(x=>(x.ok?'✓ ':'! ')+x.detail)].join('\n')})};
}
