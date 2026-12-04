import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../dist/vendor/three.module.min.js";
import {addCity,skylinePlan} from "../dist/city.mjs";
import {DRIVE_FLOORS} from "../dist/roam.mjs";

test("the skyline is deterministic, uses real blocks and leaves playable rooftop columns clear",()=>{
  const full=skylinePlan(false), light=skylinePlan(true);
  assert.deepEqual(full,skylinePlan(false));
  assert.ok(light.length>=35&&light.length<full.length);
  assert.ok(Math.max(...full.map(b=>b.h))>24);
  for(const b of full)for(const [l,r,n,s] of DRIVE_FLOORS){
    assert.ok(b.x+b.w/2<l||b.x-b.w/2>r||b.z+b.d/2<n||b.z-b.d/2>s);
  }
});
test("city uses coarse geometry on the welcome view and attaches only nearby detail in drive mode",()=>{
  const scene=new T.Scene();
  const city=addCity(T,scene,DRIVE_FLOORS,{light:true});
  let tris=0;city.skyline.traverse(o=>{if(o.isMesh)tris+=o.geometry.index.count/3;});
  assert.ok(tris<3600,`low-quality city uses ${tris} triangles`);
  city.update(0,4,{overview:true,motion:false,now:0});assert.equal(city.detailRoot.children.length,0);
  city.update(29,-38,{overview:false,motion:false,now:0});
  assert.ok(city.detailRoot.children.length>0&&city.detailRoot.children.length<=5);
  city.update(0,7,{overview:false,motion:true,now:0});
  const active=city.beacons.children.filter(o=>o.visible);assert.ok(active.length>=5&&active.length<20);
  const previous=active.map(o=>o.material);
  city.update(0,7,{overview:false,motion:true,now:150});assert.notDeepEqual(active.map(o=>o.material),previous);
  city.update(0,7,{overview:true,motion:false,now:1000});
  assert.equal(city.detailRoot.children.length,0);assert.ok(city.beacons.children.every(o=>!o.visible));
});
