import assert from "node:assert/strict";
import test from "node:test";
import {START, canDrive, stepCart, stepBoost, NITRO_PROPS, createNitro, hitsLooseProp, NITRO_WINDOW, NITRO_TIME} from "../dist/roam.mjs";

test("nitro requires a distinct released tap and cannot be refreshed by held repeats", () => {
 const n=createNitro();
 assert.equal(n.press("w","keyboard",0),false);
 assert.equal(n.press("w","keyboard",70),false);
 assert.equal(n.press("arrow","keyboard",80),false);
 assert.equal(n.active(),false);
 n.release("w",120);
 assert.equal(n.press("arrow","keyboard",195),true);
 n.release("arrow",202);
 assert.equal(n.active(),true);
 n.advance(NITRO_TIME-1);
 assert.equal(n.active(),true);
 n.advance(1);
 assert.equal(n.active(),false);
 assert.equal(n.press("w","keyboard",400),false);
 n.release("w",425);
 assert.equal(n.press("arrow","keyboard",470),false);
});

test("long holds, late and mixed taps, and canceled pointers do not boost",()=>{
 for(const first of [{up:300,at:350,kind:"touch"},{up:100,at:NITRO_WINDOW+1,kind:"touch"},
  {up:80,at:150,kind:"keyboard"},{up:70,at:135,kind:"touch",cancel:true}]){
  const n=createNitro();
  n.press("pointer:1","touch",0);
  n.release("pointer:1",first.up,first.cancel);
  assert.equal(n.press("pointer:2",first.kind,first.at),false);
 }
 const n=createNitro();
 n.press("pointer:1","touch",0);
 n.release("pointer:1",60);
 assert.equal(n.press("pointer:2","touch",140),true);
 n.release("pointer:2",155,true);
 assert.equal(n.active(),false);
 n.reset();
 n.press("pointer:3","touch",220);
 n.release("pointer:3",241);
 assert.equal(n.press("pointer:4","touch",292),true);
});

test("normal driving stays safely on the deck and respects standing loose crates",()=>{
 const edge={x:-7.50,z:4.45};
 stepCart(edge,-5,0);
 assert.ok(canDrive(edge.x,edge.z));
 assert.ok(edge.x>=-7.65);
 const crate=NITRO_PROPS[0],p={x:crate.x,z:START.z},center={...START};
 const blocking=(x,z)=>hitsLooseProp(crate,x,z,.43);
 stepCart(p,0,-5,blocking);
 stepCart(center,0,-5,blocking);
 assert.ok(p.z>crate.z+.43);
 assert.ok(center.z<crate.z-.75&&canDrive(center.x,center.z));
});

test("nitro crosses only open edges, hits loose crates continuously and never tunnels through a wall",()=>{
 const edge={x:-7.52,z:4.45};
 assert.equal(stepBoost(edge,-5,0),"fall");
 assert.ok(edge.x<-7.65);
 assert.ok(edge.x>-7.8);
 const start={...START}, crossed=new Set();
 assert.equal(stepBoost(start,0,-8,(x,z)=>{
  for(const prop of NITRO_PROPS)if(hitsLooseProp(prop,x,z))crossed.add(prop.id);
 }),"impact");
 assert.deepEqual([...crossed],["launch-crate"]);
 assert.ok(start.z>1.28);
 assert.ok(canDrive(start.x,start.z));
 assert.equal(stepBoost(start,NaN,0),null);
});

test("boost follows a real bridge without treating internal deck seams as cliffs",()=>{
 const p={x:6.8,z:3.3};
 assert.equal(stepBoost(p,5,0),null);
 assert.ok(p.x>11.7&&canDrive(p.x,p.z));
});
