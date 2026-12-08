// Native Links Yard anchors and their text icons are already in the HTML.
// Keep the shared 3D brand catalog off the reading path until it is needed.
let socialIcons;
function loadSocialIcons(){
  socialIcons ??= import("./social.mjs?v=profiles2")
    .then(({enhanceSocialLinks})=>enhanceSocialLinks())
    .catch(()=>{}); // The links and text icons still work.
}
window.addEventListener("stationchange",event=>{
  if(event.detail==="links") loadSocialIcons();
});
if(document.body.dataset.station==="links") loadSocialIcons();
const tabs=[...document.querySelectorAll("[data-field]")];
const list=document.querySelector("#field-list"),phone=document.querySelector("#field-phone");
for(const button of tabs)button.addEventListener("click",()=>{
  const showList=button.dataset.field==="list";
  list.hidden=!showList;phone.hidden=showList;
  for(const el of tabs)el.setAttribute("aria-pressed",String(el===button));
});
const nodes=[...document.querySelectorAll("[data-node]")],values=[3,5,8,13,null];
const target=document.querySelector("#field-target"),next=document.querySelector("#field-step"),log=document.querySelector("#field-log");
const reset=document.querySelector("#field-reset");
let cursor=-1;
function restart(){
  cursor=-1;next.disabled=false;log.textContent="Start at the head.";
  for(const node of nodes)delete node.dataset.state;
}
reset.addEventListener("click",event=>{
  const returnToStep=event.detail===0&&document.activeElement===reset;
  restart();
  if(returnToStep)next.focus();
});
target.addEventListener("change",restart);
next.addEventListener("click",event=>{
  if(next.disabled)return;
  if(cursor>=0)nodes[cursor].dataset.state="visited";
  cursor++;
  const value=values[cursor],found=value===Number(target.value),end=value===null;
  nodes[cursor].dataset.state=found?"found":"current";
  log.textContent=found?`Found ${value} after visiting ${cursor+1} ${cursor===0?"node":"nodes"}.`:end?`Reached null. ${target.value} is not in this list.`:`At ${value}. Not a match. Follow its next pointer.`;
  if(found||end){
    // Disabling the focused button would otherwise drop keyboard focus to the page.
    const moveToReset=event.detail===0&&document.activeElement===next;
    next.disabled=true;
    if(moveToReset)reset.focus();
  }
});
