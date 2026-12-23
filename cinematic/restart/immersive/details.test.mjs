import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {existsSync} from 'node:fs';
// The platform-only publish (platform-only/strip.mjs) deletes this personal module after this build-time check ran;
// a standalone run against the finished public/ then has nothing to verify.
if(!existsSync(new URL('../../../public/design/immersive-detail.mjs',import.meta.url))){console.log('immersive-detail removed by the platform-only build: skipped');process.exit(0)}
const {stations,stationItems,resolveAction,summaryCards}=await import('../../../public/design/immersive-detail.mjs');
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
