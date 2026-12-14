import test from 'node:test';
import assert from 'node:assert/strict';
import {avatarPresence,opponentPresenceText} from '../src/multi/avatar-presence.js';
test('connection dots distinguish short absence, prolonged absence, explicit leave and a successful return',()=>{
 const base={mode:'online',side:'b',self:'w',now:100000,players:[{color:'b',online:false,offlineSince:90000}]};
 assert.equal(avatarPresence(base),'away');assert.equal(avatarPresence({...base,now:150000}),'away');
 assert.equal(avatarPresence({...base,players:[{color:'b',online:false,departed:true}]}),'offline');
 assert.equal(avatarPresence({...base,players:[{color:'b',online:true,offlineSince:1}]}),'online');
 assert.equal(avatarPresence({...base,side:'w',connected:false,lostAt:99000}),'away');
 assert.equal(avatarPresence({...base,side:'w',connected:false,lostAt:1}),'offline');
 assert.equal(avatarPresence({...base,side:'w',permanent:true}),'offline');
});
test('local players remain available and AI dots follow the actual connection state',()=>{
 assert.equal(avatarPresence({mode:'duel'}),'online');
 for(const aiState of ['online','away','offline'])assert.equal(avatarPresence({mode:'battle',aiState}),aiState);
});

test('a background or suspended connection stays yellow until closure is confirmed',()=>{
 const base={mode:'online',side:'b',self:'w',players:[{color:'b',online:true,away:true}],now:5000000};
 assert.equal(avatarPresence(base),'away');
 assert.equal(avatarPresence({...base,players:[{color:'b',online:true,away:false}]}),'online');
 const disconnected={...base,players:[{color:'b',online:false,away:true,offlineSince:1000}]};
 assert.equal(avatarPresence({...disconnected,now:15999}),'away');
 assert.equal(avatarPresence({...disconnected,now:16000}),'away');
});

test('confirmed closure and explicit leave turn red with distinct messages',()=>{for(const player of [{closed:true},{departed:true}])assert.equal(avatarPresence({mode:'online',side:'b',self:'w',players:[{color:'b',online:false,...player}]}),'offline');assert.equal(opponentPresenceText({closed:true}),'对方离线中');assert.equal(opponentPresenceText({departed:true}),'对方已退出');assert.equal(opponentPresenceText({online:false,away:true}),null);});
