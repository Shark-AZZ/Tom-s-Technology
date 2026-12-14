import test from 'node:test';
import assert from 'node:assert/strict';
import {installRoomPresence} from '../src/room-presence.js';
import {roomInvitation,invitationFromPage,validRoomPassphrase} from '../src/room-invite.js';
test('closing the whole browser or tab sends one close notice; failed beacons use keepalive and backgrounding does not close',async()=>{
 const win=new EventTarget(),doc=new EventTarget(),calls=[];win.Blob=Blob;win.navigator={sendBeacon:(url,body)=>{calls.push(['beacon',url,body]);return false;}};win.fetch=(url,options)=>{calls.push(['fetch',url,options]);return Promise.resolve();};installRoomPresence({win,doc,context:()=>({server:'https://game.example',roomId:'room',code:'1414',sid:'socket',token:'identity'})});
 doc.dispatchEvent(new Event('visibilitychange'));assert.equal(calls.length,0);win.dispatchEvent(new Event('beforeunload'));win.dispatchEvent(new Event('pagehide'));assert.equal(calls.length,2);assert.equal(calls[1][2].keepalive,true);assert.equal(JSON.parse(await calls[0][2].text()).roomId,'room');
});
test('cached page navigation stays yellow and resuming the cached page restores presence',()=>{
 const win=new EventTarget();let sends=0,returns=0;win.Blob=Blob;win.navigator={sendBeacon:()=>{sends++;return true;}};installRoomPresence({win,doc:new EventTarget(),context:()=>({server:'https://game.example',sid:'one',returned:()=>returns++})});const hide=new Event('pagehide');Object.defineProperty(hide,'persisted',{value:true});win.dispatchEvent(hide);assert.equal(sends,0);const show=new Event('pageshow');Object.defineProperty(show,'persisted',{value:true});win.dispatchEvent(show);assert.equal(returns,1);
});
test('invitation links contain only an independent invitation and entry information, not the Han passphrase',()=>{
 const url=roomInvitation('https://example.com/play/?old=discard',{server:'https://server.example',code:'1414',invite:'a'.repeat(48)});assert.deepEqual(invitationFromPage(url),{code:'1414',invite:'a'.repeat(48)});assert.ok(!url.includes('old'));assert.ok(validRoomPassphrase('灯下落子'));assert.equal(validRoomPassphrase('test123'),false);
});
