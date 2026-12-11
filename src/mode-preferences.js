import {settingsForMode} from '../shared/games/catalog.js';
export function createModePreferences(storage){
 let saved={};try{saved=JSON.parse(storage.getItem('night-mode-variants'))||{};}catch{}
 return {get(mode,kind){const value=saved[mode+':'+kind];return settingsForMode(value||{kind},mode,{defaults:!value});},set(mode,options){const next=settingsForMode(options,mode);saved[mode+':'+next.kind]=next;storage.setItem('night-mode-variants',JSON.stringify(saved));return next;}};
}
