// Load optional exhibit code only on its route or a deliberate shortcut intent.
let maker,journey,chess,replayLoad;
const replay=document.querySelector("details.chess-replay");
const replayStatus=document.querySelector("#chess-replay-load-status");
const replayBody=document.querySelector("#chess-replay-content");
const loadMaker=()=>maker??=import("./maker.mjs?v=split-exhibits1").catch(error=>{maker=null;throw error;});

function loadReplay(){
  if(!replay?.open||replayLoad||!replayStatus||!replayBody)return;
  replayStatus.textContent="Opening the replay…";
  replayLoad=loadMaker().then(mod=>{
    mod.mountReplay(document);
    replayBody.hidden=false;
    replayStatus.hidden=true;
  }).catch(()=>{
    replayStatus.textContent="Replay couldn’t load. Reload this page to try again.";
    replayLoad=null;
  });
}
replay?.addEventListener("toggle",loadReplay);
loadReplay();
function loadChess() {
  if(chess)return;
  const status=document.querySelector("#chess-load-status");
  const retry=document.querySelector("#chess-retry-load");
  if(!status||!retry)return;
  status.textContent="Loading the playable board…";
  retry.hidden=true;
  chess=import("./chess-play.mjs?v=save-guard1").then(mod=>mod.mountChess(document)).catch(()=>{
    chess=null;
    status.textContent="The chess board couldn’t load. Reload this page to try again.";
    retry.hidden=false;
  });
}
document.querySelector("#chess-retry-load")?.addEventListener("click",()=>location.reload());
function openRoute(page){
  preload(page);
  if(page==="chess")loadChess();
}
function preload(page){
  if(page==="pocket"){
    void loadMaker().then(mod=>mod.mountPocket(document)).catch(()=>{});
  }else if(page==="journey"&&!journey){
    journey=import("./journey.mjs?v=studyhub-source1").catch(()=>{journey=null;});
  }
}
function fromHash(value){return value?.replace(/^#/,"").split("/")[0];}
window.addEventListener("stationchange",event=>openRoute(event.detail));
window.addEventListener("hashchange",()=>openRoute(fromHash(location.hash)));
function intent(event){const link=event.target.closest?.('a[href^="#"]');if(link)preload(fromHash(link.getAttribute("href")));}
document.addEventListener("pointerover",intent,{passive:true});
document.addEventListener("focusin",intent);
document.addEventListener("pointerdown",intent,{passive:true});
openRoute(fromHash(location.hash));
