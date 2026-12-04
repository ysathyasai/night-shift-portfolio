import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../dist/vendor/three.module.min.js";
import {START,canDrive,stepCart,SHORE_CONNECTOR,SHORE_GROUND} from "../dist/roam.mjs";
import {createShore,shoreSpeed,SHORE_PROPS} from "../dist/shore.mjs";
import {findRoute} from "../dist/wayfind.mjs";

function build(lowDetail=false){
  const scene=new T.Scene();
  const mesh=(root,geo,pos,material)=>{
    const o=new T.Mesh(geo,material);o.position.set(...pos);root.add(o);return o;
  };
  const box=(root,size,pos,material)=>mesh(root,new T.BoxGeometry(...size),pos,material);
  const flat=color=>new T.MeshBasicMaterial({color});
  const m=color=>new T.MeshStandardMaterial({color});
  return createShore({T,scene,box,mesh,flat,m,lowDetail});
}
test("continuous Radio turnoff leads to the shore, but never into the water",()=>{
  const lane={x:29.7,z:4.15};
  assert.ok(canDrive(lane.x,lane.z));
  stepCart(lane,0,12.45);
  assert.ok(Math.abs(lane.z-16.6)<.001);
  assert.ok(findRoute(START,lane)?.length>1);
  assert.ok(SHORE_CONNECTOR[3]>SHORE_GROUND[2]);
  assert.equal(canDrive(36,18),false);
  assert.equal(canDrive(29.7,27.30),false);
  assert.equal(shoreSpeed(25.7,20),.88);
  assert.equal(shoreSpeed(34,20),.73);
  assert.equal(shoreSpeed(29.7,14),1);
});
test("only touched grass disappears and it restores after the allotted pause",()=>{
  const shore=build();
  const tufts=shore.sprigs.children;
  assert.ok(tufts.length>18&&tufts.length<=60);
  const at=tufts[6].position;
  const p={x:at.x,z:at.z};
  const result=shore.update(p,800,true);
  assert.equal(result.nextAt,4100);
  assert.ok(tufts.filter(t=>!t.visible).length>=1&&tufts.filter(t=>!t.visible).length<=4);
  assert.equal(shore.update({x:31,z:20},4110,false).animating,true);
  shore.update({x:31,z:20},4700,false);
  assert.ok(tufts.every(t=>t.visible));
  const count=build(true).sprigs.children.length;
  assert.ok(count<tufts.length);
});
test("a crate breaks only while moving and restores after the cart clears it",()=>{
  const shore=build(true);
  const [x,z]=SHORE_PROPS[0],standing=shore.pop.children[0];
  assert.equal(shore.update({x,z},5,false).animating,false);
  assert.equal(standing.visible,true);
  assert.equal(shore.update({x,z},100,true).animating,true);
  assert.equal(standing.visible,false);
  assert.equal(shore.update({x,z},700,false).nextAt,3700);
  shore.update({x,z},3800,false);
  assert.equal(standing.visible,false);
  shore.update({x:30,z:22},4000,false);
  assert.equal(standing.visible,true);
});
