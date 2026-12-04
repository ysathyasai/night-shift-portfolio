import test from "node:test";
import assert from "node:assert/strict";
import {renderResolution} from "../dist/quality.mjs";
test("high-density phones start sharp, including with the Canvas fallback",()=>{
  assert.equal(renderResolution({dpr:3,compact:true}).scale,2);
  assert.equal(renderResolution({dpr:3,software:true,compact:true}).scale,1.55);
  assert.equal(renderResolution({dpr:1,compact:true}).scale,1);
});
test("resolution ignores isolated stalls, degrades steadily, preserves 1x and recovers",()=>{
  const r=renderResolution({dpr:3,compact:true});
  for(let i=0;i<5;i++)r.sample(65,true);
  assert.equal(r.scale,2);
  for(let i=0;i<150;i++)r.sample(45,true);
  assert.equal(r.scale,1);
  for(let i=0;i<200;i++)r.sample(10,false);
  assert.equal(r.scale,2);
});
