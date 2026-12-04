import {createRadio,RADIO_TRACKS} from "./radio.mjs?v=garage2";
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
for(const el of [toggle,sound])el.addEventListener("click",()=>radio.toggle().catch(()=>sync(radio.snapshot())));
previous.addEventListener("click",()=>radio.previous());next.addEventListener("click",()=>radio.next());
window.addEventListener("stationchange",e=>{if(e.detail!=="home")radio.cue("station");radio.setDriving(0);});
window.addEventListener("cartmotion",e=>radio.setDriving(e.detail));
window.addEventListener("cartreset",()=>radio.cue("reset"));
window.addEventListener("worldinteraction",()=>radio.cue("interaction"));

window.addEventListener("racecue",e=>radio.cue(e.detail==="finish"?"race-finish":"race-gate"));
