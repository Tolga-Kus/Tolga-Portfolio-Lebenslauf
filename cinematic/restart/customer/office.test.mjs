import test from 'node:test';
import assert from 'node:assert/strict';
import {availableApps,selectApp,attachOffice} from './office.mjs';
test('only enabled customer applications are accessible',()=>{
 assert.deepEqual(availableApps(),['home']);
 assert.deepEqual(availableApps({workspace:true}),['home','projects']);
 assert.deepEqual(availableApps({files:true}),['home','files']);
 assert.deepEqual(availableApps({workspace:true,files:true}),['home','projects','files']);
 assert.equal(selectApp('files',{workspace:true}),'home');
 assert.equal(selectApp('projects',{workspace:false}),'home');
 assert.equal(selectApp('jarvis',{workspace:true,files:true}),'home');
 assert.equal(selectApp('projects',{workspace:true}),'projects');
 assert.deepEqual(availableApps({workspace:true,files:true,comms:true}),['home','projects','files','comms']);
 assert.equal(selectApp('comms',{comms:true}),'comms');
 assert.equal(selectApp('comms',{comms:false}),'home');
 assert.equal(selectApp('jarvis',{jarvis:true}),'jarvis');
});
test('nonboolean configuration does not enable applications',()=>{
 assert.deepEqual(availableApps({workspace:'true',files:1}),['home']);
});

test('office switches actual panes, disables unavailable apps and hides on logout',()=>{
 const nodes=new Map();
 function node(id){if(!nodes.has(id))nodes.set(id,{hidden:false,disabled:false,attrs:{},events:{},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,v){this.events[k]=v},focus(){this.focused=true}});return nodes.get(id)}
 const buttons=['home','projects','files','comms','jarvis'].map(app=>Object.assign(node('button-'+app),{dataset:{officeApp:app}}));
 node('office').querySelectorAll=()=>buttons;
 let session={},caps={workspace:true,files:false};
 globalThis.document={getElementById:node};
 try{
  const office=attachOffice({getSession:()=>session,getCapabilities:()=>caps});
  office.show();assert.equal(node('office').hidden,false);assert.equal(node('office-home').hidden,false);assert.equal(buttons[2].disabled,true);
  buttons[1].events.click();assert.equal(node('office-projects').hidden,false);assert.equal(node('office-home').hidden,true);assert.equal(node('office-projects-title').focused,true);
  buttons[2].events.click();assert.equal(node('office-files').hidden,true);assert.equal(node('office-home').hidden,false);
  caps.files=true;office.refresh();buttons[2].events.click();assert.equal(node('office-files').hidden,false);
  caps.comms=true;office.refresh();buttons[3].events.click();assert.equal(node('office-comms').hidden,false);assert.equal(node('office-files').hidden,true);
  caps.jarvis=true;office.refresh();buttons[4].events.click();assert.equal(node('office-jarvis').hidden,false);assert.equal(node('office-comms').hidden,true);
  session=null;office.clear();assert.equal(node('office').hidden,true);assert.equal(node('office-files').hidden,true);assert.equal(node('office-comms').hidden,true);assert.equal(node('office-jarvis').hidden,true);assert.ok(buttons.every(x=>x.disabled));
 }finally{delete globalThis.document}
});
