import test from "node:test";
import assert from "node:assert/strict";
import {SOCIAL,socialAt} from "../dist/social.mjs";
import {canDrive} from "../dist/roam.mjs";

test("every outbound sign has a unique profile and can be approached without touching the prop",()=>{
 const entries=Object.entries(SOCIAL);
 assert.equal(entries.length,10);
 assert.equal(new Set(entries.map(([,s])=>s.url)).size,10);
 for(const [id,s] of entries){
   assert.ok(s.path.startsWith("M"),id);
   assert.ok(/^(https:\/\/|mailto:)/.test(s.url),id);
   const approach={x:s.x-Math.sign(s.x)*1.38,z:s.z};
   const alternate={x:s.x,z:s.z-1.5};
   assert.ok([approach,alternate].some(p=>canDrive(p.x,p.z)&&socialAt(p)?.id==="link:"+id),id);
   assert.equal(canDrive(s.x,s.z),false,id);
 }
});

test("new Link Yard stops use the verified profile URLs",()=>{
 assert.equal(SOCIAL.leetcode.url,"https://leetcode.com/u/ysathyasai/");
 assert.equal(SOCIAL.reddit.url,"https://www.reddit.com/user/Y_Sathya_Sai/");
});
