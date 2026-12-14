import test from 'node:test';
import assert from 'node:assert/strict';
import {availableApps,selectApp} from './office.mjs';
test('only enabled customer applications are accessible',()=>{
 assert.deepEqual(availableApps(),['home']);
 assert.deepEqual(availableApps({workspace:true}),['home','projects']);
 assert.deepEqual(availableApps({files:true}),['home','files']);
 assert.deepEqual(availableApps({workspace:true,files:true}),['home','projects','files']);
 assert.equal(selectApp('files',{workspace:true}),'home');
 assert.equal(selectApp('projects',{workspace:false}),'home');
 assert.equal(selectApp('jarvis',{workspace:true,files:true}),'home');
 assert.equal(selectApp('projects',{workspace:true}),'projects');
});
test('nonboolean configuration does not enable applications',()=>{
 assert.deepEqual(availableApps({workspace:'true',files:1}),['home']);
});
