import {test} from "node:test";
import assert from "node:assert/strict";
import {START,STATIONS,canDrive} from "../dist/roam.mjs";
import {findRoute,traceRoute,atDistance,clearSegment} from "../dist/wayfind.mjs";

test("each station can route to every other station using only real drivable surfaces",()=>{
  for(const start of [START,...STATIONS])for(const goal of STATIONS){
    if(start===goal)continue;
    const route=findRoute(start,goal);
    assert.ok(route?.length>=2,`${start.id??"spawn"} to ${goal.id}`);
    assert.deepEqual(route[0],{x:start.x,z:start.z});
    assert.deepEqual(route.at(-1),{x:goal.x,z:goal.z});
    for(let i=1;i<route.length;i++)assert.ok(clearSegment(route[i-1],route[i]));
    const {length}=traceRoute(route,start);
    for(let d=.5;d<length;d+=1.45){
      const p=atDistance(route,d);
      assert.ok(p&&canDrive(p.x,p.z));
    }
    const finished=traceRoute(route,goal);
    assert.ok(finished.length-finished.progress<1e-6);
  }
});
test("navigation rejects off-deck destinations and distinguishes leaving the route",()=>{
  assert.equal(findRoute(START,{x:100,z:100}),null);
  const path=findRoute(START,STATIONS.find(s=>s.id==="pocket"));
  assert.ok(path.length>2);
  assert.ok(traceRoute(path,{x:0,z:18}).offset>10);
});
