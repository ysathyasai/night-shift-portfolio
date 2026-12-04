import {createRadio,RADIO_TRACKS} from "./radio.mjs?v=boost1";
const sound=document.querySelector("#sound-toggle"), toggle=document.querySelector("#radio-toggle"),
  previous=document.querySelector("#radio-prev"), next=document.querySelector("#radio-next"),
  display=document.querySelector("#radio-track"), state=document.querySelector("#radio-state"),
  playlist=document.querySelector("#radio-playlist"), cabinet=document.querySelector(".radio-console");
const options=RADIO_TRACKS.map((track,i)=>{
  const button=document.createElement("button");
  button.type="button";button.className="utility";button.textContent=track.name;
  button.title=track.description;
  button.addEventListener("click",()=>radio.setTrack(i));
  playlist.append(button);return button;
});
function sync(s){
  sound.textContent=s.pending?"Starting…":s.enabled?"Sound on":"Sound off";
  toggle.textContent=s.pending?"Starting…":s.enabled?"Mute audio":"Enable audio";
  for(const el of [sound,toggle]){el.setAttribute("aria-pressed",String(s.enabled));el.disabled=s.pending||!s.supported;}
  state.textContent=s.supported?(s.enabled?"ON AIR / PLAYING":"STANDBY / MUTED"):"AUDIO UNAVAILABLE";
  display.textContent=s.track.name;
  display.title=s.track.description;
  cabinet.dataset.enabled=String(s.enabled);
  options.forEach((el,i)=>el.setAttribute("aria-pressed",String(i===s.index)));
}
const radio=createRadio({onChange:sync});
sync(radio.snapshot());
const preferenceKey="nightShift.audioMuted";
let muted=false,session=null;
try{muted=localStorage.getItem(preferenceKey)==="true";}catch{}
const changing=()=>radio.snapshot().pending;
const playing=()=>radio.snapshot().enabled;
function saveMuted(next){
  muted=next;
  try{localStorage.setItem(preferenceKey,String(next));}catch{}
}
function switchAudio(){return radio.toggle().catch(()=>sync(radio.snapshot()));}
function requestGarageAudio(){
  // AudioContext.resume() must run in the same trusted tap/key handler.
  if(muted||document.body.hasAttribute("data-engine-unavailable")||changing())return;
  session="garage";
  if(!playing())void switchAudio();
}
function stopGarageAudio(){
  if(session!=="garage")return;
  session=null;
  if(playing()||changing())void switchAudio();
}
for(const el of [toggle,sound])el.addEventListener("click",()=>{
  if(changing()||!radio.snapshot().supported)return;
  saveMuted(playing());
  session=muted?null:el===toggle?"radio":"garage";
  void switchAudio();
});
// Keep the welcome and static views silent until an intentional launch. A
// direct #play link has no user gesture, so first drive input unlocks it.
const garageEntry="#start-driving,#garage-view-link,.folio-play-start,[data-drive-start],#race-options button";
document.addEventListener("click",e=>{
  if(e.isTrusted&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&e.target.closest?.(garageEntry))
    requestGarageAudio();
},true);
document.addEventListener("pointerdown",e=>{
  if(e.isTrusted&&document.body.dataset.driveRequested==="true"&&e.target.closest?.("[data-drive],#viewport canvas"))
    requestGarageAudio();
},true);
document.addEventListener("keydown",e=>{
  if(e.isTrusted&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&document.body.dataset.station==="home"&&
    document.body.dataset.driveRequested==="true"&&!e.target.closest?.("input,textarea,select,[contenteditable=true]")&&
    ["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.code))
    requestGarageAudio();
},true);
window.addEventListener("nightshift:viewchange",e=>{
  if(e.detail.homeView!=="garage")stopGarageAudio();
});
window.addEventListener("nightshift:world-unavailable",stopGarageAudio);
previous.addEventListener("click",()=>radio.previous());next.addEventListener("click",()=>radio.next());
window.addEventListener("stationchange",e=>{if(e.detail!=="home")radio.cue("station");radio.setDriving(0);});
window.addEventListener("cartmotion",e=>radio.setDriving(e.detail));
window.addEventListener("cartreset",()=>radio.cue("reset"));
window.addEventListener("worldinteraction",()=>radio.cue("interaction"));

window.addEventListener("racecue",e=>radio.cue(e.detail==="finish"?"race-finish":"race-gate"));

window.addEventListener("nitroboost",()=>radio.cue("boost"));
window.addEventListener("cratebreak",()=>radio.cue("break"));
window.addEventListener("cartcrash",e=>radio.cue(e.detail?.kind==="fall"?"fall":"crash"));
