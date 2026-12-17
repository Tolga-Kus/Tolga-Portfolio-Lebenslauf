import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {stations,stationItems,resolveAction,summaryCards} from '../../../public/design/immersive-detail.mjs';
assert.equal(stations.length,8);
let count=0;
for(const [i,items] of stations.entries()){
 assert.equal(stationItems(i),items);
 for(const item of items){
  assert.ok(item[1]>=0&&item[1]<=100&&item[2]>=0&&item[2]<=100);
  const a=resolveAction(item[3]);assert.ok(a);
  if(a.kind==='route')await access('public/'+item[3]+(item[3].endsWith('/')?'index.html':''));
  count++;
 }
}
assert.equal(count,51);
for(const s of ['javascript:alert(1)','../secret','https://foreign.example/','programs/../../secret','//foreign.example'])assert.equal(resolveAction(s),null);
assert.deepEqual(stationItems(-1),[]);
assert.deepEqual(summaryCards({count:3,openCount:2,proposalCount:1,wonCount:1,dueCount:0}).map(x=>x[1]),[3,2,1,1,0]);
console.log('8 stations, 51 hotspots, route targets and metric projection verified');

import {scenes,isOriginalStationImage} from '../../../public/design/original-worlds.mjs';
const studioUrl='https://example.invalid/design/immersive-media.html';
for(const [i,s] of scenes.entries()){
 const url=new URL('../neon-assets/'+s.asset,studioUrl).href;
 assert.equal(isOriginalStationImage(i,s.asset,url,studioUrl),true);
 assert.equal(isOriginalStationImage(i,s.asset,'blob:https://example.invalid/local',studioUrl),false);
 assert.equal(isOriginalStationImage(i,undefined,url,studioUrl),false);
 assert.equal(isOriginalStationImage((i+1)%scenes.length,s.asset,url,studioUrl),false);
}
assert.equal(isOriginalStationImage(-1,'x','x',studioUrl),false);
console.log('PASS: all eight original media identities; user uploads and wrong station assets rejected.');
