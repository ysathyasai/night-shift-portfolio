import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../dist/vendor/three.module.min.js";
import {addDistrict} from "../dist/district.mjs";
import {START,STATIONS,canDrive,stepCart,moveVector,nearestStation} from "../dist/roam.mjs";

const go=(start,...points)=>{
  const p={x:start.x,z:start.z};
  for(const [x,z] of points){
    stepCart(p,x-p.x,z-p.z);
    assert.ok(Math.hypot(p.x-x,p.z-z)<1e-7,`Cart stopped at ${p.x}, ${p.z} before ${x}, ${z}`);
  }
};

test("all twelve stations and both ends of the original skyway remain driveable",()=>{
  assert.deepEqual(STATIONS.map(s=>s.id).sort(),["about","chat","chess","contact","field","garage","links","lookout","pocket","projects","radio","writing"]);
  assert.ok(canDrive(START.x,START.z));
  go(START,[0,4.45],[0,13.45],[.4,13.45]);
  go(START,[6.9,4.45],[6.9,2.6],[11.85,2.6],[11.85,1.64],[13.85,1.64],[13.85,-10.15],[15.2,-10.15]);
  go({x:15.2,z:-10.15},[28.6,-10.15],[28.6,-3.57],[24.65,-3.57],[24.65,2.65],[27.6,2.65]);
  go({x:27.6,z:2.65},[15.5,2.65],[15.5,1.66],[11.9,1.66],[11.9,2.6],[7.3,2.6],[7.3,4.48],[-7.3,4.48],[-7.3,2.6],[-14.2,2.6],[-14.2,1.65]);
  for(const s of STATIONS){
    assert.ok(canDrive(s.x,s.z),s.id);
    assert.equal(nearestStation(s,.1)?.id,s.id);
  }
});

test("AI Terminal is reachable from spawn without triggering wide-city loading",()=>{
  const stop=STATIONS.find(s=>s.id==="chat");
  assert.ok(Math.hypot(stop.x-START.x,stop.z-START.z)<5.5);
  go(START,[stop.x,stop.z]);
  assert.ok(!canDrive(-5.72,5.49),"The cabinet blocks the cart");
  go(stop,[-6.93,4.44],[-7.45,4.44],[-7.45,2.8],[-11.10,2.8]);
});

test("Field Lab and Signal Run connect the Observatory to Garage and close the Outer Loop",()=>{
  go({x:-14.2,z:1.65},[-14.2,3.12],[-30.2,3.12],[-30.2,2.65]);
  go({x:-30.2,z:2.65},[-29.81,2.65],[-29.81,-25.2],[-24.7,-25.2],[-24.7,-27]);
  go({x:-24.7,z:-27},[-24.7,-21.90],[12.2,-21.90],[12.2,-10.15],[15.2,-10.15]);
  go({x:15.2,z:-10.15},[12.2,-10.15],[12.2,-21.90],[-24.7,-21.90],[-24.7,-26.90]);
  for(const [x,z] of [[-7.10,13.10],[7.10,13.10],[-7.10,17.55],[7.10,17.55]]) {
    assert.ok(!canDrive(x,z),"social sign blocks the cart");
  }
  assert.ok(canDrive(8,13.10),"expanded Links Yard has room beside the sign");
});

test("Maker Mile connects the Outer Loop to the return lane in both directions",()=>{
  go({x:3,z:-21.9},[3,-34.3],[3,-36],[27.5,-36],[27.5,-34.3],[28.5,-34.3],[28.5,-11.1],[23.1,-11.1]);
  go({x:23.1,z:-11.1},[28.5,-11.1],[28.5,-36],[3,-36],[3,-21.9]);
  for(const point of [[3,-40.4],[27.5,-40.4],[15,-41],[23,-18]])assert.ok(!canDrive(...point));
});
test("movement is bounded and normalized; links sculptures and booth block collisions",()=>{
  assert.ok(!canDrive(NaN,2));
  assert.ok(!canDrive(200,0));
  assert.ok(!canDrive(29.5,-.2));
  assert.ok(!canDrive(0,17.2));
  const edge={x:32.8,z:5};
  stepCart(edge,50,0);
  assert.ok(edge.x>33 && edge.x<34.59);
  assert.equal(moveVector(new Set(["forward"]),0).z,-1);
  assert.equal(moveVector(new Set(["back"]),0).z,1);
  assert.ok(Math.abs(Math.hypot(...Object.values(moveVector(new Set(["forward","right"]),.8)))-1)<1e-7);
});

function buildDistrict(software,socialSign,lazy=false){
  const scene=new T.Scene(), hit=[],anchors={};
  const m=(color,props={})=>new T.MeshStandardMaterial({color,...props});
  const flat=(color)=>new T.MeshBasicMaterial({color});
  const palette=new Proxy({}, {get:()=>m(0x48584a)});
  const mesh=(p,g,pos,mat,l=3,a="")=>{
    const o=new T.Mesh(g,mat);o.position.set(...pos);o.userData.paintLayer=l;
    if(a){o.userData.action=a;hit.push(o);}p.add(o);return o;
  };
  const box=(p,size,pos,mat,l,a)=>mesh(p,new T.BoxGeometry(...size),pos,mat,l,a);
  const cyl=(p,r1,r2,h,pos,mat,l,a,segments=12)=>mesh(p,new T.CylinderGeometry(r1,r2,h,segments),pos,mat,l,a);
  const group=(pos,...r)=>{const g=new T.Group();g.position.set(...pos);if(r.length)g.rotation.set(...r);scene.add(g);return g;};
  const badge=(p,_t,pos,w,c,l,a)=>box(p,[w,w*.3,.01],pos,flat(c),l,a);
  const sign=()=>flat(0xe1c49a);
  const anchor=(n,pos)=>anchors[n]=pos;
  const animate=addDistrict({T,scene,box,cyl,mesh,group,m,flat,palette,badge,sign,anchor,software,socialSign,lazy});
  return {animate,scene,hit,anchors,district:lazy?animate:null};
}

for(const software of [true,false])test(`${software?"Software":"WebGL"} district geometry, markers, interactions and motion remain valid`,()=>{
  const {animate,scene,hit,anchors}=buildDistrict(software);
  assert.deepEqual(anchors.radio,[29.5,4.45,-.2]);
  assert.deepEqual(anchors.contact,[13.58,2.49,2.59]);
  assert.ok(anchors.garage && anchors.links && anchors.about);
  assert.deepEqual(anchors.field,[-32.25,4,-2.1]);
  assert.deepEqual(anchors.lookout,[-24.3,4.3,-30.9]);
  const actions=new Set(hit.map(o=>o.userData.action));
  for(const a of ["radio","garage","links","field","lookout","pocket","chess","link:github","link:linkedin","link:dev","link:medium"])assert.ok(actions.has(a),a);
  const signOrigins=[[-4.57,1.62,18], [4.57,1.62,18], [-4.6,1.62,20.6], [4.6,1.62,20.6]];
  animate(0,false);
  scene.updateMatrixWorld(true);
  for(const [i,id] of ["github","linkedin","dev","medium"].entries()){
    const ray=new T.Raycaster(new T.Vector3(...signOrigins[i]),new T.Vector3(0,0,-1));
    assert.equal(ray.intersectObjects(hit)[0]?.object.userData.action,`link:${id}`);
  }
  assert.ok(![...actions].some(a=>a.startsWith("view:")));
  for(const [x,id] of [[3,"pocket"],[27.5,"chess"]]){
    assert.ok(anchors[id]);
    const ray=new T.Raycaster(new T.Vector3(x,1.44,-37),new T.Vector3(0,0,-1));
    assert.equal(ray.intersectObjects(hit)[0]?.object.userData.action,id);
  }
  const boardTargets=[[-29.72,1.23,-28.62],[-24.46,1.23,-33.40],[-19.32,1.23,-28.62]];
  for(const origin of boardTargets){
    const ray=new T.Raycaster(new T.Vector3(...origin),new T.Vector3(0,0,-1));
    assert.equal(ray.intersectObjects(hit)[0]?.object.userData.action,"lookout");
  }
  const snapshot=()=>{const a=[];scene.traverse(o=>a.push(...o.matrix.elements));return a;};
  const atRest=snapshot();
  animate(1803,true);
  scene.updateMatrixWorld(true);
  assert.notDeepEqual(atRest,snapshot());
  animate(4000,false);
  scene.updateMatrixWorld(true);
  assert.deepEqual(atRest,snapshot());
  let triangles=0,points=0,decks=0;
  scene.traverse(o=>{
    if(o.isPointLight)points++;
    if(!o.isMesh)return;
    assert.ok(o.matrixWorld.elements.every(Number.isFinite));
    assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
    triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
    if(o.userData.paintLayer===-10){
      decks++;
      assert.ok(Math.abs(o.position.y+o.geometry.parameters.height/2+.16)<1e-7);
    }
  });
  assert.equal(decks,23);
  assert.equal(points,software?0:8);
  assert.ok(triangles < (software?14100:16100),`Geometry budget exceeded: ${triangles} triangles`);
});


test("optional socialSign owns the four primary branded plinths without duplicating their models",()=>{
  const entries=[];
  const {hit}=buildDistrict(true,item=>entries.push(item));
  assert.deepEqual(entries.map(x=>x.id),["github","linkedin","dev","medium"]);
  assert.ok(entries.every(item=>Number.isFinite(item.x) && Number.isFinite(item.z)));
  assert.ok(!hit.some(o=>o.userData.action.startsWith("link:")));
});

test("lazy scenes build only nearby props, and detach them without rebuilding on return",async()=>{
  const {updateLocality}=await import("../dist/locality.mjs");
  const {district,scene,anchors}=buildDistrict(true,null,true);
  const start={x:-.4,z:4.45},chess={x:27.5,z:-34.3};
  const opts={radius:7.3,margin:4};
  assert.equal(scene.children.length,0);
  updateLocality(district,start,start,opts);
  const count=[...district.layers.values()].filter(l=>l.root).length;
  assert.ok(count>=2&&count<=3,`Loaded ${count} blocks at spawn`);
  assert.equal(anchors.chess,undefined);
  const yard=district.layers.get("yard").root;
  const countNodes=root=>{let n=0;root.traverse(o=>{if(o.isMesh)n++;});return n;};
  const startupMeshes=countNodes(scene);
  updateLocality(district,chess,chess,opts);
  assert.ok(anchors.chess);
  assert.equal(yard.parent,null);
  const chessLayer=district.layers.get("chess");
  assert.equal(chessLayer.root.parent,scene);
  updateLocality(district,start,start,opts);
  assert.equal(chessLayer.root.parent,null);
  assert.equal(district.layers.get("yard").root,yard);
  assert.equal(countNodes(scene),startupMeshes);
  // Crossing away from a block uses hysteresis rather than toggling at its edge.
  updateLocality(district,{x:0,z:-4},{x:0,z:-4},opts);
  assert.equal(district.layers.get("yard").active,true);
  updateLocality(district,{x:0,z:-7},{x:0,z:-7},opts);
  assert.equal(district.layers.get("yard").active,false);
  for(const layer of district.layers.values())district.setActive(layer,true);
  assert.ok(startupMeshes<countNodes(scene)*.36,"less than 36% of district meshes at spawn");
});

test("spatial grid matches a full scan at every sample, including camera cuts and low-detail changes",async()=>{
  const {indexDistricts,updateLocality}=await import("../dist/locality.mjs");
  const {district}=buildDistrict(true,null,true);
  const layers=[...district.layers.values()];
  const makeDistrict=()=>({
    layers:new Map(layers.map(layer=>[layer.id,{id:layer.id,bounds:layer.bounds,active:false}])),
    setActive(layer,on){if(layer.active===on)return false;layer.active=on;return true;}
  });
  const actual=makeDistrict(),expected=makeDistrict();
  const scan=(a,b,r,m)=>{
    let changed=false;
    for(const l of expected.layers.values()){
      const [left,right,north,south]=l.bounds;
      const distance=({x,z})=>Math.hypot(Math.max(left-x,0,x-right),Math.max(north-z,0,z-south));
      changed=expected.setActive(l,Math.min(distance(a),distance(b))<=r+(l.active?m:0))||changed;
    }
    return changed;
  };
  const ids=d=>[...d.layers.values()].filter(l=>l.active).map(l=>l.id);
  let scans=0,candidates=0;
  for(const radius of [7.3,12]){
    const near=indexDistricts(layers,radius+4);
    for(let z=21;z>=-48;z-=.75){
      for(let x=-43;x<=36;x+=1.5){
        const a={x,z},b={x:x+3*Math.sin(z),z:z+3*Math.cos(x)};
        assert.equal(updateLocality(actual,a,b,{radius,margin:4}),scan(a,b,radius,4));
        assert.deepEqual(ids(actual),ids(expected));
        candidates+=new Set([...near(a.x,a.z),...near(b.x,b.z)]).size;
        scans+=layers.length;
      }
    }
  }
  assert.ok(candidates<scans*.5,`Checked ${candidates} potential districts instead of ${scans}`);
});
