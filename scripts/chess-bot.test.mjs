import assert from "node:assert/strict";
import test from "node:test";
import {Chess} from "../dist/chess-engine-1.4.0.mjs";
import {chooseBotMove,presets} from "../dist/vendor/chess-opponent/presets.mjs";

test("targets use the four reported engine configurations and intervals",()=>{
  assert.deepEqual(Object.keys(presets),["400","1000","1500","1800"]);
  assert.deepEqual(Object.values(presets).map(p=>[p.nodes,p.temp,p.slip,p.measured]),[
    [300,30,.7,403],[300,30,.125,998],[300,8,0,1519],[1000,3,.01,1782],
  ]);
  for(const [target,{interval:[low,high]}] of Object.entries(presets))
    assert.ok(Number(target)>=low&&Number(target)<=high);
});

test("all profiles submit the measured node budgets and return a legal move",async ()=>{
  const game=new Chess();
  game.move("e4");
  for(const target of Object.keys(presets)){
    const best="e7e5";
    const search=async(fen,opts)=>{
      assert.equal(fen,game.fen());
      assert.deepEqual(opts,{nodes:presets[target].nodes,multipv:5,strength:null});
      return {best,lines:[{cp:0,pv:[best]},{cp:1000,pv:["a1a8"]}]};
    };
    assert.equal(await chooseBotMove(search,game.fen(),target,()=>.9),best);
  }
});

test("terminal positions and unsupported profiles never request a search",async ()=>{
  const game=new Chess();
  for(const san of ["f3","e5","g4","Qh4#"])game.move(san);
  const forbidden=()=>assert.fail("unexpected search");
  assert.equal(await chooseBotMove(forbidden,game.fen(),1800),null);
  await assert.rejects(chooseBotMove(forbidden,new Chess().fen(),"toString"),RangeError);
});
