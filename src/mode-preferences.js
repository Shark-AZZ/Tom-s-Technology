import {settingsForMode} from '../shared/games/catalog.js';
const key='night-play-preference-v2',family=o=>o.kids?'kids':o.hidden?'hidden':'plain';
const same=(a,b)=>a?.kind===b?.kind&&!!a.hidden===!!b.hidden&&!!a.kids===!!b.kids;
export function basePlayOptions(mode,kind){return settingsForMode({kind,hidden:false,kids:false},mode);}
export function createModePreferences(storage){
 let data={},legacy={};try{data=JSON.parse(storage.getItem(key))||{};}catch{}try{legacy=JSON.parse(storage.getItem('night-mode-variants'))||{};}catch{}
 if(!data||typeof data!=='object'||Array.isArray(data))data={};if(!legacy||typeof legacy!=='object'||Array.isArray(legacy))legacy={};
 if(!['plain','hidden','kids'].includes(data.family))delete data.family;
 data.flags=Object.fromEntries(Object.entries(data.flags||{}).filter(([name,value])=>['assist','arrows','beginner','pkReveal','sound'].includes(name)&&typeof value==='boolean'));
 const save=()=>storage.setItem(key,JSON.stringify(data));
 function resolve(mode,kind){
  if(kind==='go'||data.family==='kids'&&kind==='gomoku')return settingsForMode({kind},mode,{defaults:true});
  if(data.family)return settingsForMode({kind,hidden:data.family!=='plain',kids:data.family==='kids'},mode);
  const old=legacy[mode+':'+kind];try{return settingsForMode(old||{kind},mode,{defaults:!old});}catch{return settingsForMode({kind},mode,{defaults:true});}
 }
 function set(mode,options){const next=settingsForMode(options,mode);data.family=family(next);data.pending=null;save();return next;}
 return {
  get:resolve,set,base:basePlayOptions,
  migrate(mode,current){if(!data.family&&Object.keys(legacy).length)set(mode,current);},
  flags:()=>({...data.flags}),setFlag(name,value){if(!['assist','arrows','beginner','pkReveal','sound'].includes(name))return;data.flags[name]=!!value;save();},
  stage(id,room,options){data.pending={id,code:room.code,epoch:room.createdAt,options:settingsForMode(options,'online'),seen:false};save();},
  cancelPending(id){if(data.pending&&(!id||id===data.pending.id)){data.pending=null;save();}},
  observeRoom(room){
   const p=data.pending;if(!p)return false;
   if(p.code!==room.code){data.pending=null;save();return false;}
   if(room.createdAt!==p.epoch&&same(room.gameOptions,p.options)){set('online',p.options);return true;}
   if(room.pending?.id===p.id){if(!p.seen){p.seen=true;save();}}
   else if(p.seen){data.pending=null;save();}
   return false;
  }
 };
}
