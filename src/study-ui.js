import {builtinMove,analyzeBrowser,cancelBuiltinAi} from './stockfish-client.js';
import {chooseAi} from '../server/ai-engine.js';
import {boardArrows} from './board-arrows.js';
import {moveFromUci} from '../server/ai-profiles.js';
import {explainHint,pieceNames} from '../server/commentary.js';
import {hintState,requestHints,grantHints,lockHints,canUseHint,spendHint} from '../server/hints.js';
const defaults=()=>({kind:'builtin',baseUrl:'https://ark.cn-beijing.volces.com/api/v3',model:'doubao-seed-2-1-lite-260915',apiKey:''});
const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
export function createStudy(h){
 const $=s=>document.querySelector(s),side=c=>c==='w'?'白方':'黑方',esc=h.esc;
 let battle=false,running=false,started=false,assist=true,arrowHints=false,inlineHint=null,picked=null,busy=false,error='',generation=0,timer=null,notes=[],sides={w:defaults(),b:defaults()},localHints=null,hintBusy=false;
 try{const saved=JSON.parse(localStorage.getItem('night-local-clock-v2')||'null');if(saved?.fen===h.game().fen()&&saved.study){const s=saved.study;battle=!!s.battle;started=!!s.started||h.game().history().length>0;assist=s.assist!==false;arrowHints=s.arrowHints===true;notes=Array.isArray(s.notes)?s.notes:[];localHints=s.hints||null;for(const c of ['w','b'])sides[c]={...defaults(),...s.sides?.[c],apiKey:''};}}catch{}
 const room=()=>({chess:h.game(),result:h.data().result,hints:localHints});
 function localRoom(){const r=room();hintState(r);localHints=r.hints;return r;}
 function cancel(){generation++;clearTimeout(timer);timer=null;busy=false;picked=null;cancelBuiltinAi();}
 function pause(){running=false;cancel();h.pauseClock();h.persist();h.render();}
 function reset(){cancel();notes=[];localHints=null;inlineHint=null;error='';running=false;started=false;}
 function serialize(){return {battle,started,assist,arrowHints,notes,hints:localHints,sides:Object.fromEntries(['w','b'].map(c=>[c,{kind:sides[c].kind,baseUrl:sides[c].baseUrl,model:sides[c].model}]))};}
 function controls(){return battle?`<div class="battle-instructions"><small>点击双方头像设置 AI · 箭头${arrowHints?'开':'关'} · 辅助${assist?'开':'关'}</small>${error?`<p class="red-text">${esc(error)}</p>`:''}</div>`:'';}
 function centerButton(){return battle&&!started&&!h.data().result?'<button class="battle-start" data-action="battle-toggle">开始</button>':'';}
 function hintFor(color,d){return inlineHint&&inlineHint.color===color&&inlineHint.fen===d.fen&&inlineHint.epoch===h.epoch()&&inlineHint.context===h.mode()&&inlineHint.code===d.code&&inlineHint.createdAt===d.createdAt&&!d.result?inlineHint:null;}
 function overlay(d,reverse,ply){if(h.cursor()!==null&&!battle)return '';const arrows=[];if(battle){if(!arrowHints)return '';for(const color of ['w','b']){const n=notes.filter(n=>n.color===color&&n.ply<=ply).slice(-1)[0],move=n&&(n.move||h.game().history({verbose:true})[n.ply-1]);if(move)arrows.push({...move,kind:color});}return boardArrows(arrows,reverse);}for(const color of ['w','b']){const hint=hintFor(color,d);if(hint?.move)arrows.push({...hint.move,kind:'hint'});}return boardArrows(arrows,reverse);}
 function analysisHtml(color,ply){if(!battle)return '';const note=notes.filter(n=>n.color===color&&n.ply<=ply).slice(-1)[0];return `<div class="battle-analysis">${(note?.lines?.map(line=>line.replace(/^本步：[a-zA-Z0-9+#=O-]+(?=（)/,'本步：'+(pieceNames[h.game().history({verbose:true})[note.ply-1]?.piece]||'棋子')))||['我方：等待本方落子。','对方可能：暂未分析。','本步：—']).map(line=>`<small title="${esc(line)}">${esc(line)}</small>`).join('')}</div>`;}
 function config(color){
  const resume=running;pause();const s=sides[color];h.modal(side(color)+' AI 类型','<div class="ai-fields"><label class="checkbox"><input id="battle-external" type="checkbox">外置 AI（不勾选使用内置 AI）</label><label for="battle-url">API URL</label><input id="battle-url" type="url"><label for="battle-model">模型名称</label><input id="battle-model"><label for="battle-key">API Key</label><input id="battle-key" type="password" autocomplete="off"><p>Key 只保留在本页内存。外置 AI 直接请求所填接口，需要允许浏览器跨域；比拼只校验走法合法性，不替模型纠错。</p></div>',[{text:'取消'},{text:'保存',fn:()=>{try{const external=$('#battle-external').checked,url=new URL($('#battle-url').value.trim()||defaults().baseUrl),model=$('#battle-model').value.trim(),apiKey=$('#battle-key').value.trim();if(external&&(url.protocol!=='https:'||url.username||url.password||!model||!apiKey))throw Error('请填写 HTTPS URL、模型和 Key');sides[color]={kind:external?'api':'builtin',baseUrl:url.href.replace(/\/$/,''),model,apiKey};error='';running=resume;if(running)h.resumeClock();h.persist();h.render();}catch(e){h.notify(e.message);config(color);}}}]);
  $('#battle-external').checked=s.kind==='api';$('#battle-url').value=s.baseUrl;$('#battle-model').value=s.model;$('#battle-key').value=s.apiKey;
 }
 async function step(){
  if(!battle||busy||h.mode()!=='local'||h.data().result||h.cursor()!==null)return;clearTimeout(timer);timer=null;
  const token=generation,fen=h.game().fen(),color=h.game().turn(),settings={...sides[color]};busy=true;error='';h.resumeClock();h.render();
  try{const started=Date.now();if(settings.kind==='api'&&!settings.apiKey)throw Error(side(color)+'请重新填写 API Key');const result=settings.kind==='api'?await chooseAi(fen,{...settings,enabled:true,battle:true,commentary:true,difficulty:'hard'}):await builtinMove(fen,'hard');await new Promise(r=>setTimeout(r,Math.max(0,800+Math.random()*500-(Date.now()-started))));if(token!==generation||!battle||h.game().fen()!==fen)return;
   picked={fen,from:result.move.from};h.render();await new Promise(r=>setTimeout(r,700));if(token!==generation||!battle||h.game().fen()!==fen)return;
   picked=null;busy=false;notes.push({color,ply:h.game().history().length+1,move:result.move,lines:result.commentary});h.play(result.move);if(!running)h.pauseClock();h.persist();}
  catch(e){if(token!==generation)return;picked=null;busy=false;running=false;error=e.message;h.pauseClock();h.render();}
 }
 function tick(){if(battle&&running&&!busy&&!timer&&h.mode()==='local'&&!h.data().result&&h.cursor()===null)timer=setTimeout(step,200);}
 const hints=d=>h.mode()==='online'?(d.hints||{}):localRoom().hints;
 function hintButton(color,d){if(battle||(h.ai()&&h.mode()==='local'&&color==='b'))return '';const mine=h.mode()==='online'?color===h.color():h.ai()?color==='w':color===d.turn,unlimited=h.ai()&&h.mode()==='local',q=hints(d)[color],remaining=unlimited?'∞':q?.limit==null?'?':Math.max(0,q.limit-q.used);return `<button class="hint-bulb" data-action="hint" data-side="${color}" aria-label="${side(color)}提示，剩余 ${remaining} 次" title="${q?.limit==null&&!unlimited?'首次落子前向对方申请提示额度':'内置 AI 提示'}" ${!mine||hintBusy||d.result||!d.started||d.pending?'disabled':''}>💡<small>${remaining}</small></button>`;}
 function command(event,payload){const socket=h.socket();if(!socket?.connected)return Promise.reject(Error('连接中断，请恢复连接后重试'));return new Promise((resolve,reject)=>{h.afterPaint(()=>socket.timeout(20000).emit(event,payload,(err,reply)=>err?reject(Error('请求超时，请检查连接')):reply?.ok?resolve(reply):reject(Error(reply?.message||'请求失败'))));});}
 function quotaDialog(){
  const d=h.data(),q=hints(d),my=h.mode()==='online'?h.color():h.game().turn(),other=my==='w'?'b':'w',target=h.mode()==='online'?(q[other]?.request?other:q[my]?.request?my:null):['w','b'].find(c=>q[c]?.request);if(!target)return false;
  const request=q[target].request,mine=h.mode()==='online'&&target===my;
  h.modal(mine?'提示额度申请已发送':side(target)+'申请提示额度',mine?'等待对方填写本局允许的提示次数。':'请由另一方填写允许 '+side(target)+' 使用的提示次数。0 表示不允许。<input id="hint-quota" type="number" inputmode="numeric" min="0" max="999" step="1" value="3" aria-label="允许的提示次数">',mine?[{text:'取消申请',fn:()=>command('hint-cancel',{}).catch(e=>h.notify(e.message))}]:[{text:'暂不处理'},{text:'确认额度',fn:async()=>{const raw=$('#hint-quota').value,count=Number(raw);try{if(!/^\d{1,3}$/.test(raw))throw Error('请输入 0～999 的整数');if(h.mode()==='online')await command('hint-grant',{target,id:request.id,count});else{grantHints(localRoom(),target==='w'?'b':'w',target,request.id,count);h.persist();}h.render();}catch(e){h.notify(e.message);quotaDialog();}}}]);
  $('#dialog').dataset.context='quota';return true;
 }
 async function hint(color){
  const d=h.data();if(battle||hintBusy||d.result||d.pending)return;const online=h.mode()==='online',unlimited=h.ai()&&!online;if(online&&color!==h.color())return;if(!online&&color!==(h.ai()?'w':d.turn))return;
  const q=hints(d)[color];if(!unlimited&&q?.limit==null){try{if(online){if(q?.locked)throw Error('首次落子后不能申请提示额度');h.notify('正在申请提示额度');await command('hint-request',{});h.render();}else{requestHints(localRoom(),color,id());h.persist();quotaDialog();}}catch(e){h.notify(e.message);}return;}
  if(color!==d.turn||!d.started){h.notify('请在自己的回合请求提示');return;}
  const fen=d.fen,context=h.mode(),game=d.code,epoch=h.epoch(),createdAt=d.createdAt;hintBusy=true;h.render();h.notify('内置 AI 正在分析…');
  try{let text,move;if(online){const reply=await command('hint-use',{id:id(),expectedFen:fen});text=reply.text;move=reply.move;}else{if(!unlimited)canUseHint(localRoom(),color);const analysis=await analyzeBrowser(fen,'hard');if(h.epoch()!==epoch||h.game().fen()!==fen||h.data().result)throw Error('局面已变化，本次不扣次数');text=explainHint(fen,analysis);move=moveFromUci(analysis.best);if(!unlimited)spendHint(localRoom(),color);h.persist();}
   if(h.epoch()!==epoch||h.mode()!==context||h.data().code!==game||h.data().createdAt!==createdAt||h.data().fen!==fen)return;inlineHint={color,text,move,fen,epoch,context,code:game,createdAt};
  }catch(e){if(h.mode()===context&&h.data().fen===fen)h.notify(e.message);}finally{hintBusy=false;h.render();}
 }
 return {get battle(){return battle;},get busy(){return busy;},get running(){return running;},get started(){return started;},get assist(){return assist;},get arrowHints(){return arrowHints;},pickedSquare:fen=>battle&&h.cursor()===null&&picked?.fen===fen?picked.from:null,toggleArrows:()=>{arrowHints=!arrowHints;h.persist();h.render();},hintText:(color,d)=>hintFor(color,d)?.text,overlay,centerButton,toggleAssist:()=>{assist=!assist;h.persist();h.render();},end:()=>{pause();h.endBattle();},name:c=>(sides[c].kind==='api'?'外置 AI':'内置 AI')+' · '+side(c),status:()=>!started?'配置双方 AI 后点击棋盘中央开始':error?'AI 比拼出错 · 可修改配置重试':busy?side(h.game().turn())+' AI 正在分析…':running?'AI 比拼进行中':'AI 比拼已暂停',setBattle:value=>{cancel();battle=value;running=false;started=false;inlineHint=null;},reset,serialize,controls,analysisHtml,config,tick,quotaDialog,hintButton,hint,lock:color=>lockHints(localRoom(),color),toggle:()=>{if(running)pause();else{error='';started=true;running=true;h.resumeClock();h.persist();h.render();}},pause,cancel};
}
