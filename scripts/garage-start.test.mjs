import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {runInNewContext} from "node:vm";

const source = readFileSync(new URL("../dist/garage-start.js", import.meta.url), "utf8");
const harnessSource = source.replace(/import\("\.\/world\.mjs[^"]*"\)/, "loadWorld()");
assert.notEqual(harnessSource, source, "capture the real dynamic import boundary");

function fixture({station = "home", homeView = "garage", reduced = false, requested = homeView === "garage"} = {}) {
  const window = new EventTarget();
  const elements = new Map(), marks = [];
  const timers = new Map();
  let timer = 0, loads = 0, raceLoads = 0, starts = 0, observer, resolveWorld, rejectWorld;
  const body = {dataset: {station, homeView, driveRequested:String(requested)}, classList: new Set()};
  const document = {body,getElementById:id=>elements.get(id),querySelector:()=>null,querySelectorAll:()=>[]};
  body.classList.contains = body.classList.has;
  body.classList.remove = body.classList.delete;
  class Element extends EventTarget {
    attributes = new Map();
    dataset = {};
    hidden = false;
    setAttribute(name, value) { this.attributes.set(name, value); }
    getAttribute(name) { return this.attributes.get(name); }
    click() { this.dispatchEvent(new Event("click", {cancelable:true})); }
    focus() { document.activeElement=this; }
  }
  for (const id of ["arrival-film","arrival-skip","garage-signal-text","garage-load-status","garage-welcome-status","tour-mobile","tour-next","race-load","station-engine-fallback","station-engine-fallback-link","world-status","wreck-recover","cart-reset","content"])
    elements.set(id,new Element());
  elements.get("arrival-film").hidden=true;
  elements.get("station-engine-fallback").hidden=true;
  window.addEventListener("nightshift:start-drive",()=>{starts++;body.dataset.roaming="true";});
  runInNewContext(harnessSource, {
    document,window,Event,matchMedia:query=>Object.assign(new EventTarget(), {matches:reduced&&query.includes("prefers-reduced-motion")}),
    performance:{mark:name=>marks.push(name)},
    setTimeout:(callback,delay)=>{timers.set(++timer,{callback,delay});return timer;},
    clearTimeout:id=>timers.delete(id),
    MutationObserver:class {constructor(callback){observer=callback;} observe(){} disconnect(){observer=null;}},
    loadWorld:()=>{loads++;return new Promise((resolve,reject)=>{resolveWorld=resolve;rejectWorld=reject;});},
    nightShiftRace:async()=>{raceLoads++;},
  });
  const flush = () => new Promise(resolve=>setImmediate(resolve));
  return {
    window,body,document,marks,element:id=>elements.get(id),loads:()=>loads,raceLoads:()=>raceLoads,starts:()=>starts,
    go(next,view=body.dataset.homeView,drive=view==="garage"){
      body.dataset.station=next;body.dataset.homeView=view;body.dataset.driveRequested=String(drive);
      if(next!=="home"||view!=="garage")body.dataset.roaming="false";
      window.dispatchEvent(new Event("nightshift:viewchange"));
    },
    async paint(){
      for(const [id,entry] of timers)if(entry.delay===0){timers.delete(id);entry.callback();}
      await flush();
    },
    async finishReveal(){
      for(const [id,entry] of timers)if(entry.delay===900){timers.delete(id);entry.callback();}
      await flush();
    },
    async ready(){
      body.classList.add("world-ready");observer?.();resolveWorld?.();await flush();
    },
    async fail(){rejectWorld?.(Error("no 3D"));await flush();},
  };
}

test("welcome loads no engine; Start engine opts into the reveal",async()=>{
  const f=fixture({requested:false});
  await f.paint();
  assert.equal(f.loads(),0);
  assert.equal(f.element("arrival-film").hidden,true);
  f.go("home","garage",true);
  assert.equal(f.element("garage-welcome-status").hidden,false);
  assert.deepEqual(f.marks,["nightshift:projects-usable"]);
  await f.paint();
  assert.equal(f.loads(),1);
  assert.equal(f.starts(),0);
  await f.ready();
  assert.equal(f.starts(),1);
  assert.equal(f.element("garage-welcome-status").hidden,true);
});

test("lightweight home and station URLs do not start the engine; garage is an opt in",async()=>{
  for(const station of ["home","projects","about","contact","lookout"]){
    const f=fixture({station,homeView:"portfolio"});
    await f.paint();
    assert.equal(f.loads(),0);
    f.go("home","garage");await f.paint();await f.ready();
    assert.equal(f.starts(),1);
  }
});

test("fast direct navigation cancels a not-yet-requested world",async()=>{
  const f=fixture();
  f.go("projects");
  await f.paint();
  assert.equal(f.loads(),0);
  assert.equal(f.starts(),0);
});

test("leaving during a pending import does not start a hidden drive; return reuses it",async()=>{
  const f=fixture();
  await f.paint();
  f.go("projects");
  await f.ready();
  assert.equal(f.starts(),0);
  assert.equal(f.element("garage-welcome-status").hidden,true);
  f.go("home");
  await f.paint();
  assert.equal(f.loads(),1);
  assert.equal(f.starts(),1);
});

test("failed launch leaves the portfolio accessible and the 3D launch disabled",async()=>{
  const f=fixture();
  await f.paint();
  await f.fail();
  assert.equal(f.starts(),0);
  assert.equal(f.body.dataset.engineUnavailable,"true");
  assert.equal(f.element("race-load").disabled,true);
  assert.match(f.element("garage-load-status").textContent,/projects and contact details are still accessible/);
});

test("a failed station launch moves focus to an available fallback and disables 3D controls",async()=>{
  const f=fixture({station:"lookout",homeView:"portfolio"});
  const race=f.element("race-load");
  race.focus();
  race.click();
  await f.fail();
  assert.equal(race.disabled,true);
  assert.equal(f.element("tour-next").disabled,true);
  assert.equal(f.element("station-engine-fallback").hidden,false);
  assert.equal(f.document.activeElement,f.element("station-engine-fallback-link"));
});

test("direct race link loads the engine and its optional course module only on request",async()=>{
  const f=fixture({station:"lookout",homeView:"portfolio"});
  await f.paint();
  assert.equal(f.loads(),0);
  f.element("race-load").click();
  await f.ready();
  assert.equal(f.loads(),1);
  assert.equal(f.raceLoads(),1);
  assert.equal(f.element("race-load").hidden,true);
  assert.equal(f.starts(),0);
});

test("an explicit engine start restores the shutter reveal",async()=>{
  const f=fixture();
  assert.equal(f.element("arrival-film").dataset.phase,"loading");
  await f.paint();await f.ready();
  assert.equal(f.starts(),1);
  assert.equal(f.body.dataset.garageReveal,"ready");
  await f.finishReveal();
  assert.equal(f.element("arrival-film").hidden,true);
  assert.equal(f.body.dataset.garageReveal,undefined);
  f.go("projects");f.go("home","garage");await f.paint();
  assert.equal(f.element("arrival-film").hidden,true);
});

test("skip, reduced motion, and leaving for a station never block navigation",async()=>{
  const skipped=fixture();
  skipped.element("arrival-skip").click();
  assert.equal(skipped.element("arrival-film").hidden,true);
  await skipped.paint();await skipped.ready();
  assert.equal(skipped.starts(),1);
  assert.equal(skipped.element("arrival-film").hidden,true);
  const reduced=fixture({reduced:true});
  assert.equal(reduced.element("arrival-film").hidden,true);
  await reduced.paint();await reduced.ready();
  assert.equal(reduced.starts(),1);
  assert.equal(reduced.element("arrival-film").hidden,true);
  const left=fixture();
  left.go("projects");
  assert.equal(left.element("arrival-film").hidden,true);
});

test("Recover truck invokes the existing manual reset and moves focus off the hidden notice", () => {
  const f=fixture({requested:false});
  let resets=0;
  f.element("cart-reset").addEventListener("click",()=>{resets++;});
  f.element("wreck-recover").focus();
  f.element("wreck-recover").click();
  assert.equal(resets,1);
  assert.equal(f.document.activeElement,f.element("content"));
});
