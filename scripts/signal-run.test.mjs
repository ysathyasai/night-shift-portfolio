import test from "node:test";
import assert from "node:assert/strict";
import {COURSES,createSignalRun,gateCrossing,timeTier} from "../dist/signal-run.mjs";
import {canDrive,stepCart} from "../dist/roam.mjs";

const key=(id)=>"nightshift.signal-run.best.v1."+id;
function mockStorage(initial={}) {
 const state=new Map(Object.entries(initial));
 return {getItem:id=>state.get(id)??null,setItem:(id,value)=>state.set(id,value)};
}
function complete(run,id,speed,startingAt=1000) {
 const course=COURSES[id];let t=startingAt;
 let pos={x:course.start.x,z:course.start.z};
 run.start(id,t);
 for(const target of course.route.slice(1)){
  const dx=target.x-pos.x,dz=target.z-pos.z,dist=Math.hypot(dx,dz);
  const n=Math.max(1,Math.ceil(dist/.14));
  const h=dist/n/speed*1000;
  for(let i=0;i<n;i++){
   const previous={...pos};
   stepCart(pos,dx/n,dz/n);
   t+=h;
   run.update(previous,pos,t);
  }
  assert.ok(Math.hypot(target.x-pos.x,target.z-pos.z)<.002,`Route left collision geometry near ${target.x}/${target.z} at ${pos.x}/${pos.z}`);
 }
 return run.snapshot(t);
}

test("both planned Signal Run courses fit real rooftop collision and finish at all ordered gates",()=>{
 const run=createSignalRun();
 for(const spec of Object.values(COURSES)){
  assert.ok(canDrive(spec.start.x,spec.start.z));
  assert.equal(new Set(spec.gates.map(g=>g.id)).size,spec.gates.length);
  assert.ok(spec.targets.gold < spec.targets.silver && spec.targets.silver < spec.targets.bronze);
  for(const gate of spec.gates)assert.ok(canDrive(gate.x,gate.z),gate.label);
  const result=complete(run,spec.id,8.7);
  assert.equal(result.phase,"finished",JSON.stringify(result));
  assert.equal(result.completed,spec.gates.length);
  assert.equal(result.total,spec.gates.length);
  assert.equal(result.nextGate,null);
  assert.equal(result.splitsMs.at(-1),result.elapsedMs);
  assert.equal(result.tier,"gold");
  assert.ok(result.elapsedMs>5000 && result.elapsedMs<30000,result.elapsedMs);
  assert.equal(result.newBest,true);
 }
});

test("a directed gate scores only across its plane, inside its visible width",()=>{
 const goal=COURSES.sprint.gates[0];
 const a={x:goal.x,z:goal.z-1},b={x:goal.x,z:goal.z+1};
 assert.equal(gateCrossing(a,b,goal),.5);
 assert.equal(gateCrossing(b,a,goal),null);
 assert.equal(gateCrossing(a,a,goal),null);
 assert.equal(gateCrossing(a,{x:goal.x,z:goal.z},goal),1);
 const x=goal.x+goal.halfWidth+.1;
 assert.equal(gateCrossing({x,z:a.z},{x,z:b.z},goal),null);
 assert.equal(gateCrossing(null,b,goal),null);
});

test("skipped gates don't count; clock deltas are monotonic, and restart/cancel are reversible",()=>{
 let t=100;
 const run=createSignalRun({now:()=>t});
 assert.equal(run.snapshot().phase,"idle");
 assert.equal(run.start("constructor").phase,"idle");
 assert.equal(run.start("sprint").nextGate.id,"launch");
 const g=COURSES.sprint.gates[1];
 t+=500;
 assert.equal(run.update({x:g.x+.2,z:g.z},{x:g.x-.2,z:g.z}).completed,0);
 const launch=COURSES.sprint.gates[0];t+=30;
 let progress=run.update({x:launch.x,z:launch.z-.1},{x:launch.x,z:launch.z+.1});
 assert.equal(progress.completed,1);
 assert.equal(progress.nextGate.id,"west-turn");
 assert.equal(progress.elapsedMs,530);
 assert.equal(progress.splitsMs[0],515);
 assert.equal(run.snapshot(0).elapsedMs,530);
 assert.equal(run.restart().completed,0);
 assert.equal(run.snapshot().nextGate.id,"launch");
 assert.equal(run.cancel().phase,"idle");
 assert.equal(run.update({x:launch.x,z:launch.z-.1},{x:launch.x,z:launch.z+.1}).completed,0);
 assert.equal(run.best("sprint"),null);
});

test("split deltas compare to the previous personal best, which survives reload",()=>{
 const store=mockStorage();
 const run=createSignalRun({storage:store});
 const first=complete(run,"sprint",7.0);
 assert.equal(first.newBest,true);
 const slow=complete(run,"sprint",5.2,32000);
 assert.equal(slow.newBest,false);
 assert.equal(slow.bestMs,first.elapsedMs);
 assert.equal(slow.splitDeltaMs,slow.elapsedMs-first.elapsedMs);
 const fromReload=createSignalRun({storage:store});
 assert.equal(fromReload.best("sprint").ms,first.elapsedMs);
 assert.equal(fromReload.best("circuit"),null);
 const editable=fromReload.best("sprint");
 editable.splits[0]=-2000;
 assert.notEqual(fromReload.best("sprint").splits[0],-2000);
 const fast=complete(fromReload,"sprint",8.7,74000);
 assert.equal(fast.newBest,true);
 assert.ok(fast.elapsedMs<first.elapsedMs && fast.splitDeltaMs<0);
 assert.equal(JSON.parse(store.getItem(key("sprint"))).ms,fast.elapsedMs);
 assert.equal(timeTier("sprint",COURSES.sprint.targets.gold),"gold");
 assert.equal(timeTier("sprint",COURSES.sprint.targets.gold+1),"silver");
 assert.equal(timeTier("sprint",COURSES.sprint.targets.silver+1),"bronze");
 assert.equal(timeTier("sprint",COURSES.sprint.targets.bronze+1),"finisher");
 assert.equal(timeTier("sprint",-10),null);
});

test("invalid or unavailable local storage doesn't block a time trial",()=>{
 const bad=mockStorage({[key("sprint")]:"malformed", [key("circuit")]:JSON.stringify({ms:-42})});
 assert.equal(createSignalRun({storage:bad}).best("sprint"),null);
 assert.equal(createSignalRun({storage:bad}).best("circuit"),null);
 const blocked={getItem(){throw Error("blocked");},setItem(){throw Error("blocked");}};
 const run=createSignalRun({storage:blocked});
 const result=complete(run,"sprint",8.7);
 assert.equal(result.phase,"finished");
 assert.equal(run.best("sprint").ms,result.elapsedMs);
});
