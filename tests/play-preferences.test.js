import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import fs from 'node:fs';
import {createModePreferences,basePlayOptions} from '../src/mode-preferences.js';
import {kindList,settingsForMode} from '../shared/games/catalog.js';
import {applyPageTheme} from '../src/page-theme.js';
const modes=['practice','duel','ai','battle','online'];
function fixture(values={}){const data=new Map(Object.entries(values));return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};}
test('explicit More choices win over stale mode records and carry to every supported game/mode',()=>{
 for(const type of ['plain','hidden','kids']){
  const storage=fixture({'night-mode-variants':JSON.stringify({'ai:army':{kind:'army',hidden:false},'battle:xiangqi':{kind:'xiangqi',hidden:false}})}),prefs=createModePreferences(storage);
  prefs.set('practice',{kind:'xiangqi',hidden:type!=='plain',kids:type==='kids'});
  for(const mode of modes)for(const kind of kindList){const expected=type==='kids'&&kind==='gomoku'?settingsForMode({kind},mode,{defaults:true}):settingsForMode({kind,hidden:type!=='plain',kids:type==='kids'},mode);assert.deepEqual(prefs.get(mode,kind),expected,mode+'/'+kind+'/'+type);}
  assert.equal(createModePreferences(storage).get('battle','chess').kids,type==='kids'?true:undefined);
 }
});
test('an unsupported children game falls back temporarily without erasing the selected family',()=>{
 const p=createModePreferences(fixture());p.set('ai',{kind:'chess',kids:true});assert.deepEqual(p.get('duel','gomoku'),{kind:'gomoku',hidden:false});
 assert.equal(p.get('battle','jungle').kids,true);assert.equal(p.get('online','army').kids,true);
});
test('cancelling children or hidden returns to the base rules, never to the previous variant',()=>{
 const p=createModePreferences(fixture());p.set('practice',{kind:'xiangqi',hidden:true});p.set('ai',{kind:'xiangqi',kids:true});p.set('ai',p.base('ai','xiangqi'));
 for(const mode of modes)assert.deepEqual(p.get(mode,'xiangqi'),{kind:'xiangqi',hidden:false});
 assert.equal(basePlayOptions('practice','army').open,true);assert.equal(basePlayOptions('duel','army').open,undefined);assert.equal(basePlayOptions('practice','army').hidden,false);
});
test('legacy migration uses the active selection and display flags persist without forcing unsupported effects',()=>{
 const storage=fixture({'night-mode-variants':JSON.stringify({'practice:chess':{kind:'chess',kids:true},'battle:chess':{kind:'chess',hidden:false}})}),p=createModePreferences(storage);
 p.migrate('practice',{kind:'chess',kids:true});for(const [name,value] of Object.entries({assist:false,arrows:true,beginner:true,pkReveal:true,sound:false}))p.setFlag(name,value);
 const restored=createModePreferences(storage);assert.equal(restored.get('battle','chess').kids,true);assert.deepEqual(restored.flags(),{assist:false,arrows:true,beginner:true,pkReveal:true,sound:false});
});
test('online requests only commit the preference after the agreed replacement board arrives, including after refresh',()=>{
 const storage=fixture(),p=createModePreferences(storage),room={code:'1234',createdAt:100,gameOptions:{kind:'chess',hidden:false},pending:null};p.set('ai',{kind:'xiangqi',hidden:true});
 p.stage('request-1',room,{kind:'army',kids:true});assert.equal(p.get('practice','chess').kids,undefined);p.observeRoom({...room,pending:{id:'request-1'}});
 const restored=createModePreferences(storage);restored.observeRoom({...room,createdAt:101,gameOptions:{kind:'army',hidden:true,kids:true}});assert.equal(restored.get('battle','xiangqi').kids,true);
});
test('rejected/cancelled requests and joining a different existing room cannot overwrite the More preference',()=>{
 const p=createModePreferences(fixture()),room={code:'1234',createdAt:100,gameOptions:{kind:'army',hidden:false},pending:null};p.set('practice',{kind:'chess',kids:true});
 p.observeRoom(room);assert.equal(p.get('ai','chess').kids,true);
 p.stage('rejected',room,{kind:'army',hidden:true});p.observeRoom({...room,pending:{id:'rejected'}});p.observeRoom(room);assert.equal(p.get('ai','chess').kids,true);
 p.stage('cancelled',room,{kind:'army',hidden:true});p.cancelPending('cancelled');p.observeRoom({...room,createdAt:101,gameOptions:{kind:'army',hidden:true}});assert.equal(p.get('duel','chess').kids,true);
});
test('manual light theme stays light with a dark system preference, including controls and initial document paint',()=>{
 const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
 for(const saved of ['light','dark']){
  const dom=new JSDOM(html,{url:'https://game.example/',runScripts:'dangerously',beforeParse(win){win.localStorage.setItem('night-theme',saved);win.matchMedia=()=>{throw Error('The app theme must not query system color preference');};}});
  assert.equal(dom.window.document.documentElement.dataset.theme,saved);
  assert.equal(dom.window.document.querySelector('meta[name="color-scheme"]').content,saved==='light'?'only light':'dark');
  applyPageTheme(dom.window.document,'light');assert.equal(dom.window.document.documentElement.style.colorScheme,'only light');assert.equal(dom.window.document.documentElement.dataset.theme,'light');assert.equal(dom.window.document.querySelector('meta[name="theme-color"]').content,'#f6f8fa');dom.window.close();
 }
});
