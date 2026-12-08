import assert from "node:assert/strict";
import test from "node:test";
import {STATIONS} from "../dist/roam.mjs";
import {compareRouteSearches} from "./route-search-benchmark.mjs";

test("A* matches zero-heuristic graph costs and clears static collision along the station routes",()=>{
  const result=compareRouteSearches();
  assert.equal(result.pairs, (STATIONS.length+1)*STATIONS.length);
  assert.equal(result.direct+result.searched,result.pairs);
  assert.ok(result.direct>0 && result.searched>0);
  assert.ok(result.aStarExpansions<result.dijkstraExpansions);
  assert.ok(result.example?.aStarExpansions<result.example?.dijkstraExpansions);
});
