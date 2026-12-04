import {enhanceSocialLinks} from "./social.mjs";

enhanceSocialLinks();
const tabs=[...document.querySelectorAll("[data-field]")];
const list=document.querySelector("#field-list"),phone=document.querySelector("#field-phone");
for(const button of tabs)button.addEventListener("click",()=>{
  const showList=button.dataset.field==="list";
  list.hidden=!showList;phone.hidden=showList;
  for(const el of tabs)el.setAttribute("aria-pressed",String(el===button));
});
const nodes=[...document.querySelectorAll("[data-node]")],values=[3,5,8,13,null];
const target=document.querySelector("#field-target"),next=document.querySelector("#field-step"),log=document.querySelector("#field-log");
let cursor=-1;
function restart(){
  cursor=-1;next.disabled=false;log.textContent="Start at the head.";
  for(const node of nodes)delete node.dataset.state;
}
document.querySelector("#field-reset").addEventListener("click",restart);
target.addEventListener("change",restart);
next.addEventListener("click",()=>{
  if(next.disabled)return;
  if(cursor>=0)nodes[cursor].dataset.state="visited";
  cursor++;
  const value=values[cursor],found=value===Number(target.value),end=value===null;
  nodes[cursor].dataset.state=found?"found":"current";
  log.textContent=found?`Found ${value} after visiting ${cursor+1} ${cursor===0?"node":"nodes"}.`:end?`Reached null. ${target.value} is not in this list.`:`At ${value}. Not a match. Follow its next pointer.`;
  if(found||end)next.disabled=true;
});
const views=[...document.querySelectorAll("[data-view]")];
let view;
try{view=sessionStorage.getItem("night-shift-lookout");}catch{}
function selectView(id){
  if(!views.some(el=>el.dataset.view===id))return;
  view=id;for(const el of views)el.setAttribute("aria-pressed",String(el.dataset.view===id));
  try{sessionStorage.setItem("night-shift-lookout",id);}catch{}
  window.dispatchEvent(new CustomEvent("lookoutview",{detail:id}));
}
views.forEach(el=>el.addEventListener("click",()=>selectView(el.dataset.view)));
window.addEventListener("selectlookout",e=>selectView(e.detail));
window.addEventListener("stationchange",e=>{if(e.detail==="lookout"&&view)selectView(view);});
if(document.body.dataset.station==="lookout"&&view)selectView(view);
