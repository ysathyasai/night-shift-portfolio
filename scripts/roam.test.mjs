import test from "node:test";
import assert from "node:assert/strict";
import {START,STATIONS,stepCart,canDrive,nearestStation,moveVector} from "../dist/roam.mjs";
test("forward, reverse and diagonal directions are normalized",()=>{
 assert.deepEqual(moveVector(new Set(["forward"]),0),{x:0,z:-1});
 assert.deepEqual(moveVector(new Set(["back"]),0),{x:0,z:1});
 assert.ok(Math.abs(Math.hypot(...Object.values(moveVector(new Set(["forward","right"]),1.2)))-1)<1e-9);
});
test("both bridges can be traversed from the workshop",()=>{
 for(const direction of [-1,1]){
  const p={x:0,z:3.55};
  stepCart(p,direction*12,0);
  assert.ok(direction*p.x>11,p);
  assert.ok(canDrive(p.x,p.z));
 }
});
test("railings prevent crossing the sky between disconnected roofs",()=>{
 const p={...START};stepCart(p,60,0);
 assert.ok(p.x<8 && p.x>7,p);
 const q={x:0,z:3.6};stepCart(q,0,-7);
 assert.ok(q.z>1.28,q);
});
test("every station has an accessible interaction point",()=>{
 for(const s of STATIONS){assert.equal(canDrive(s.x,s.z),true,s.name);assert.equal(nearestStation(s).id,s.id);}
});
test("there and back from each outer rooftop, including a restart on each bridge",()=>{
 for(const [station,direction] of [["about",-1],["contact",1]]){
  const p={x:0,z:3.55};
  stepCart(p,direction*8.9,0);
  assert.ok(Math.abs(p.x-direction*8.9)<.03,"reached the midpoint");
  const parked={...p};stepCart(p,0,0);assert.deepEqual(p,parked);
  const stop=STATIONS.find(s=>s.id===station);
  stepCart(p,stop.x-p.x,0);stepCart(p,0,stop.z-p.z);
  assert.equal(nearestStation(p)?.id,station);
  stepCart(p,0,3.55-p.z);stepCart(p,-p.x,0);
  assert.ok(Math.abs(p.x)<.03,"made it back onto the workshop floor");
  assert.ok(canDrive(p.x,p.z));
 }
});
