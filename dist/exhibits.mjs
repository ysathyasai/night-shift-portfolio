// Load optional exhibit code only on its route or a deliberate shortcut intent.
let maker,journey;
function preload(page){
  if(page==="pocket"||page==="chess"){
    if(!maker)maker=import("./maker.mjs").then(mod=>mod.mount(document)).catch(()=>{maker=null;});
  }else if(page==="journey"&&!journey){
    journey=import("./journey.mjs").catch(()=>{journey=null;});
  }
}
function fromHash(value){return value?.replace(/^#/,"").split("/")[0];}
window.addEventListener("stationchange",event=>preload(event.detail));
window.addEventListener("hashchange",()=>preload(fromHash(location.hash)));
function intent(event){const link=event.target.closest?.('a[href^="#"]');if(link)preload(fromHash(link.getAttribute("href")));}
document.addEventListener("pointerover",intent,{passive:true});
document.addEventListener("focusin",intent);
document.addEventListener("pointerdown",intent,{passive:true});
preload(fromHash(location.hash));
