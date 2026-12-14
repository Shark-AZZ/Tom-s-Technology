import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {fitTurnReminder} from '../src/reminder-layout.js';
import {paintTurnReminder,turnAvatarOrbit} from '../src/turn-reminder.js';
test('narrow reminders fit two lines inside a fixed player slot and clear their layout afterward',()=>{
 const dom=new JSDOM('<div class="multi-board"></div><div class="player"><div class="player-info"><span class="player-hint"><span data-player-hint-base>等待你落子。</span><span class="turn-line-reminder" data-turn-reminder data-reminder-side="b" hidden></span></span></div></div>'),doc=dom.window.document,info=doc.querySelector('.player-info'),popup=doc.querySelector('.turn-line-reminder');
 Object.defineProperty(info,'clientWidth',{value:90});Object.defineProperty(popup.parentElement,'clientHeight',{value:24});
 dom.window.HTMLCanvasElement.prototype.getContext=()=>({font:'',measureText(text){const size=parseFloat(this.font.match(/([\d.]+)px/)?.[1]||10);return {width:[...text].reduce((n,c)=>n+(c.charCodeAt(0)>255?size:size*.55),0)};}});
 paintTurnReminder(doc,{side:'w',visible:true,channel:'line',text:'轮到你了，已思考 12 分 35 秒'});assert.ok(popup.closest('.player').classList.contains('reminder-two-lines'));assert.ok(parseFloat(popup.style.fontSize)>=8);assert.ok(parseFloat(popup.style.lineHeight)*2<=22);
 paintTurnReminder(doc,{side:'w',visible:false,text:''});assert.equal(popup.closest('.player').classList.contains('reminder-two-lines'),false);assert.equal(popup.style.fontSize,'');assert.equal(doc.querySelector('[data-player-hint-base]').hidden,false);
});
test('avatar uses a persistent CSS stroke path instead of restarting SVG time intervals',()=>{
 const doc=new JSDOM(turnAvatarOrbit('w')).window.document;assert.equal(doc.querySelector('animateTransform'),null);assert.equal(doc.querySelector('.turn-orbit-sweep').getAttribute('pathLength'),'100');
});
