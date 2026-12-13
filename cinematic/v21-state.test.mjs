import test from 'node:test';
import assert from 'node:assert/strict';
import {begin,advance,decide} from './v21-state.mjs';
test('approval is required before completion',()=>{let s=begin('logistik');assert.equal(decide(s,true),s);for(let i=0;i<4;i++)s=advance(s);assert.equal(s.status,'review');assert.equal(advance(s),s);assert.equal(decide(s,true).status,'complete');});
test('rejection cannot complete or restart without reset',()=>{let s=begin('shop');for(let i=0;i<4;i++)s=advance(s);s=decide(s,false);assert.equal(s.status,'deferred');assert.equal(advance(s),s);assert.equal(decide(s,true),s);});
test('new mission starts without prior state',()=>{assert.deepEqual(begin('web'),{id:'web',phase:-1,status:'ready'});});
