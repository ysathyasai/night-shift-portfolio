import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {START,STATIONS} from "../dist/roam.mjs";
import {clearSegment,findRoute,measureRouteSearch} from "../dist/wayfind.mjs";

export function compareRouteSearches(){
  const points=[{...START,id:"spawn",name:"Spawn"},...STATIONS];
  const summary={pairs:0,direct:0,searched:0,aStarExpansions:0,dijkstraExpansions:0,example:null};
  for(const start of points)for(const goal of points){
    if(start===goal)continue;
    const label=start.name+" → "+goal.name;
    const a=measureRouteSearch(start,goal);
    const d=measureRouteSearch(start,goal,{dijkstra:true});
    const production=findRoute(start,goal);
    assert.ok(a.route && d.route && production,label);
    assert.deepEqual(a.route,production,label+" measured vs production points");
    assert.ok(Math.abs(a.cost-d.cost)<1e-9,label+" graph cost");
    assert.equal(a.direct,d.direct,label+" direct shortcut");
    for(const route of [a.route,d.route]){
      for(let i=1;i<route.length;i++){
        assert.ok(clearSegment(route[i-1],route[i]),label+" static collision check");
      }
    }
    summary.pairs++;
    if(a.direct){
      assert.equal(a.expansions+d.expansions,0,label);
      summary.direct++;
      continue;
    }
    summary.searched++;
    summary.aStarExpansions+=a.expansions;
    summary.dijkstraExpansions+=d.expansions;
    if(start.id==="spawn"&&goal.id==="radio"){
      summary.example={route:label,cost:a.cost,aStarExpansions:a.expansions,dijkstraExpansions:d.expansions};
    }
  }
  const {dijkstraExpansions:baseline,aStarExpansions:measured}=summary;
  return {...summary,percentFewerExpansions: baseline ? 100*(baseline-measured)/baseline : 0};
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  console.log(JSON.stringify(compareRouteSearches(),null,2));
}
