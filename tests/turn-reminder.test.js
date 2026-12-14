import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {createTurnReminder,paintTurnReminder} from '../src/turn-reminder.js';
test('immediate edge lights, 30s gentle status and 60/90s timed reminders',()=>{
 const update=createTurnReminder(),input={key:'game:0:w',side:'w',enabled:true,now:1000};
 const initial=update(input);assert.equal(initial.edges,true);assert.equal(initial.visible,false);assert.equal(initial.gentle,false);
 const at=ms=>update({...input,now:1000+ms});
 assert.equal(at(0).edges,true);assert.equal(at(30000).edges,true);
 assert.equal(at(0).edgeOpacity,.025);assert.ok(at(60000).edgeOpacity>at(30000).edgeOpacity);assert.equal(at(90000).edgeOpacity,1);
 assert.equal(at(0).edgeRate,1);assert.ok(at(60000).edgeRate>at(30000).edgeRate);assert.equal(at(90000).edgeRate,2.5);assert.equal(at(180000).edgeRate,2.5);
 assert.equal(at(30000).gentle,true);assert.equal(at(59999).gentle,true);assert.equal(at(59999).visible,false);assert.equal(at(60000).gentle,false);assert.equal(at(60000).visible,true);
 for(const start of [60000,65000,85000,90000,95000,100000]){
  assert.equal(at(start).visible,true);assert.equal(at(start+1999).visible,true);assert.equal(at(start+2000).visible,false);
 }
 for(const t of [60000,65000,85000,90000,100000])assert.equal(at(t).channel,'top');
 for(const t of [95000,105000])assert.equal(at(t).channel,'line');
 const next=update({...input,key:'game:1:b',side:'b',now:110000});assert.equal(next.edges,true);assert.equal(next.side,'b');
 assert.equal(update({...input,enabled:false}).side,null);
});
test('refresh honors turn time and painting preserves pieces, geometry and the opposing viewer orientation',()=>{
 const update=createTurnReminder(),r=update({key:'game:2:w',side:'w',enabled:true,elapsed:90000,now:100});
 assert.equal(r.visible,true);
 const dom=new JSDOM('<div class="player"><button class="avatar" data-side="w"></button></div><div class="player"><button class="avatar" data-side="b"></button></div><div class="multi-board"><button data-sq="a1">兵</button><div data-turn-reminder hidden></div></div>'),d=dom.window.document,piece=d.querySelector('[data-sq]');
 paintTurnReminder(d,r,{opposite:true,towardBottom:true});
 assert.ok(d.querySelector('.turn-toward-bottom'));
 assert.equal(d.querySelectorAll('.turn-glow').length,1);assert.ok(d.querySelector('.turn-edges'));
 assert.ok(d.querySelector('.opposite-reminder'));assert.equal(d.querySelector('[data-turn-reminder]').hidden,false);
 paintTurnReminder(d,r,{towardBottom:false});assert.equal(d.querySelector('.turn-toward-bottom'),null);
 paintTurnReminder(d,{side:null,edges:false,visible:false,text:''});
 assert.equal(d.querySelectorAll('.turn-glow,.turn-edges').length,0);assert.equal(d.querySelector('[data-sq]'),piece);
});

test('the timed reminder temporarily replaces the opposite player hint in its own slot',()=>{
 const dom=new JSDOM('<div class="multi-board"><button>棋子</button></div><div class="player-hint"><span data-player-hint-base>观察对方威胁，寻找更好的落点。</span><span data-turn-reminder data-reminder-side="w" hidden></span></div><div class="player-hint"><span data-player-hint-base>已落子，等待对方回应。</span><span data-turn-reminder data-reminder-side="b" hidden></span></div>');
 const doc=dom.window.document,originals=[...doc.querySelectorAll('[data-player-hint-base]')],reminders=[...doc.querySelectorAll('[data-turn-reminder]')];
 paintTurnReminder(doc,{side:'w',edges:true,visible:true,text:'轮到你了，已思考 15 秒'});
 assert.equal(originals[0].hidden,false);assert.equal(reminders[0].hidden,true);assert.equal(originals[1].hidden,true);assert.equal(reminders[1].hidden,false);assert.ok(reminders[1].parentElement.classList.contains('showing-turn-reminder'));
 paintTurnReminder(doc,{side:'w',edges:true,visible:false,text:''});
 assert.equal(originals[0].hidden,false);assert.equal(originals[0].textContent,'观察对方威胁，寻找更好的落点。');assert.equal(reminders[0].hidden,true);assert.equal(reminders[1].parentElement.classList.contains('showing-turn-reminder'),false);
});

test('top flashes and player-line reminders alternate with a quiet gap and restore the line text',()=>{
 const update=createTurnReminder(),dom=new JSDOM('<div class="multi-board"></div><div data-turn-reminder hidden></div><div><span data-player-hint-base>观察对方威胁，寻找更好的落点。</span><span data-turn-reminder data-reminder-side="b" hidden></span></div>');
 const doc=dom.window.document,[top,line]=doc.querySelectorAll('[data-turn-reminder]'),base=doc.querySelector('[data-player-hint-base]');
 for(const seconds of [90,95,100,105,110]){
  const state=update({key:'one',side:'w',enabled:true,elapsed:seconds*1000,now:seconds*1000});
  paintTurnReminder(doc,state);
  assert.equal(top.hidden,seconds%10===5);assert.equal(line.hidden,seconds%10!==5);
  assert.equal(base.hidden,seconds%10===5);assert.equal(doc.querySelectorAll('[data-turn-reminder]:not([hidden])').length,1);
  paintTurnReminder(doc,update({key:'one',side:'w',enabled:true,elapsed:(seconds+2)*1000,now:(seconds+2)*1000}));
  assert.equal(top.hidden,true);assert.equal(line.hidden,true);assert.equal(base.hidden,false);
 }
});

test('top flash hides the original status and restores it between reminder slots',()=>{
 const dom=new JSDOM('<div class="multi-board"></div><div class="status danger"><span class="status-orb"></span><span class="status-text">黑方回合 · 轮到你落子</span><span data-turn-reminder hidden></span></div>');
 const doc=dom.window.document,status=doc.querySelector('.status'),text=doc.querySelector('.status-text');
 paintTurnReminder(doc,{side:'w',edges:true,visible:true,channel:'top',text:'轮到你了，已思考 15 秒'});
 assert.ok(status.classList.contains('turn-status-reminding'));assert.equal(text.textContent,'黑方回合 · 轮到你落子');
 paintTurnReminder(doc,{side:'w',edges:true,visible:true,channel:'line',text:'轮到你了，已思考 20 秒'});
 assert.equal(status.classList.contains('turn-status-reminding'),false);assert.ok(status.classList.contains('danger'));assert.equal(text.textContent,'黑方回合 · 轮到你落子');
});
test('player messages clearly identify the mover across local and network play',async()=>{
 const {playerTurnMessage}=await import('../src/multi/player-message.js');
 for(const kind of ['chess','xiangqi','gomoku','army','jungle']){
  for(const mode of ['ai','online']){
   const input={kind,mode,self:'w',side:'w',turn:'w'};
   assert.equal(playerTurnMessage(input),'轮到你，请落子。');
   assert.equal(playerTurnMessage({...input,side:'b'}),'等待你落子。');
   assert.equal(playerTurnMessage({...input,turn:'b'}),'等待对方落子。');
   assert.equal(playerTurnMessage({...input,check:true}),'我方被将军，请先解将。');
  }
  for(const mode of ['practice','duel'])assert.match(playerTurnMessage({kind,mode,side:'w',turn:'w'}),/请落子/);
 }
});

test('changing edge speed keeps both animations in place and ignores unrelated animations',()=>{
 const dom=new JSDOM('<div class="multi-board"></div>'),board=dom.window.document.querySelector('.multi-board');
 const changes=[],make=()=>({animationName:'turn-edge-flow',playbackRate:1,currentTime:4200,updatePlaybackRate(rate){changes.push(rate);this.playbackRate=rate;}});
 const left=make(),right=make(),other={animationName:'other',playbackRate:1};
 board.getAnimations=()=>[left,right,other];
 paintTurnReminder(dom.window.document,{side:'w',edges:true,edgeRate:1.75,edgeOpacity:.5,visible:false});
 assert.deepEqual(changes,[1.75,1.75]);assert.equal(left.currentTime,4200);assert.equal(right.currentTime,4200);assert.equal(other.playbackRate,1);
});

test('edge lighting uses a separate layer while the board and piece nodes stay unchanged',()=>{
 const dom=new JSDOM('<div class="board-shell"><div class="multi-board"><button>棋子</button></div><div class="board-edge-lights"></div></div>');
 const doc=dom.window.document,board=doc.querySelector('.multi-board'),piece=doc.querySelector('button'),edge=doc.querySelector('.board-edge-lights');
 paintTurnReminder(doc,{side:'w',edges:true,edgeOpacity:.5,edgeRate:1.2,visible:false},{towardBottom:true});
 assert.equal(board.className,'multi-board');assert.equal(edge.classList.contains('turn-edges'),true);assert.equal(edge.classList.contains('turn-toward-bottom'),true);assert.equal(edge.style.getPropertyValue('--turn-edge-opacity'),'0.5');assert.equal(doc.querySelector('button'),piece);
 paintTurnReminder(doc,{side:null,edges:false,visible:false});
 assert.equal(edge.classList.contains('turn-edges'),false);
});

test('opponent avatar rotates on its turn while self-only overdue messages remain inactive',()=>{
 const dom=new JSDOM('<div class="player"><button class="avatar" data-side="w"></button></div><div class="player"><button class="avatar" data-side="b"></button></div><div class="multi-board"></div>');
 const doc=dom.window.document,waiting={side:null,edges:false,visible:false,text:''};
 paintTurnReminder(doc,waiting,{glowSide:'b'});
 assert.equal(doc.querySelectorAll('.turn-glow').length,1);assert.equal(doc.querySelector('.turn-glow').dataset.side,'b');
 paintTurnReminder(doc,waiting,{glowSide:'w'});assert.equal(doc.querySelector('.turn-glow').dataset.side,'w');
 paintTurnReminder(doc,waiting,{glowSide:null});assert.equal(doc.querySelector('.turn-glow'),null);
});
