// Original procedural soundtrack for Night Shift. No audio files or server needed.
export const RADIO_TRACKS=Object.freeze([
  {id:"after-hours",name:"After Hours",description:"Warm keys and a low, unhurried beat.",bpm:86},
  {id:"signal-run",name:"Signal Run",description:"A brighter arpeggio over a driving bassline.",bpm:112},
  {id:"first-light",name:"First Light",description:"Airy bells over slowly moving chords.",bpm:66}
].map(Object.freeze));

const VINYL=[
  [45,57,60,64,67,71], // Am9
  [41,57,60,64,69,72], // Fmaj7/A
  [48,55,60,64,67,74], // Cadd9
  [43,55,59,62,65,69]  // G9
];
const SIGNAL=[[36,60,63,67,70],[32,56,60,63,68],[39,58,63,67,72],[34,58,62,65,70]];
const LIGHT=[[38,57,62,65,69,76],[34,58,62,65,72,77],[41,57,60,65,69,74],[36,55,60,64,67,74]];
const hz=note=>440*2**((note-69)/12);
const clamp=value=>Math.max(0,Math.min(1,value));
const positiveModulo=(n,m)=>((n%m)+m)%m;
const SILENCE=.0001;

export function createRadio({onChange}={}) {
  const Host=globalThis.AudioContext??globalThis.webkitAudioContext;
  const doc=globalThis.document;
  let master, music, sounds, echo, engineGain, engineOsc, filter, noise;
  let ctx, timer=null, index=0, step=0, nextBeat=0, activation=0;
  let enabled=false, disposed=false, busy=false, speed=0, lastDrive=-1;
  let lastDriveTime=-1, lastCue=-1, lastNotified="";
  let songVoices=new Set();
  const snapshot=()=>({enabled,pending:busy,supported:Boolean(Host)&&!disposed,track:RADIO_TRACKS[index],index,tracks:RADIO_TRACKS});
  function notify(){
    const state=snapshot(),key=[state.enabled,state.pending,state.supported,state.index].join(":");
    if(key!==lastNotified){lastNotified=key;onChange?.(state);}
  }
  const gain=value=>{const node=ctx.createGain();node.gain.value=value;return node;};
  function prepare(){
    if(ctx)return;
    ctx=new Host();
    master=gain(0);
    music=gain(.64); sounds=gain(.42);
    const limiter=ctx.createDynamicsCompressor();
    limiter.threshold.value=-19;limiter.ratio.value=4;limiter.attack.value=.015;limiter.release.value=.21;
    music.connect(master);sounds.connect(master);master.connect(limiter);limiter.connect(ctx.destination);
    const delay=ctx.createDelay(.6), damping=ctx.createBiquadFilter(), tail=gain(.19);
    delay.delayTime.value=.249;damping.type="lowpass";damping.frequency.value=1800;
    delay.connect(damping);damping.connect(tail);tail.connect(delay);tail.connect(music);
    echo=delay;
    engineGain=gain(0);engineOsc=ctx.createOscillator();filter=ctx.createBiquadFilter();
    filter.type="lowpass";filter.frequency.value=190;filter.Q.value=.68;
    engineOsc.type="sawtooth";engineOsc.frequency.value=41;
    engineOsc.connect(filter);filter.connect(engineGain);engineGain.connect(sounds);
    engineOsc.start();
    const noiseSize=Math.ceil(ctx.sampleRate*.17);
    noise=ctx.createBuffer(1,noiseSize,ctx.sampleRate);
    const data=noise.getChannelData(0);
    let seed=0x171a1973;
    for(let i=0;i<data.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      data[i]=(seed/4294967296)*2-1;
    }
  }
  function panVoice(node,out,pan){
    if(!pan||typeof ctx.createStereoPanner!=="function"){node.connect(out);return;}
    const p=ctx.createStereoPanner();p.pan.value=pan;node.connect(p);p.connect(out);
  }
  function keepVoice(node, cleanup, isSong){
    const voice={node,cleanup};
    if(isSong)songVoices.add(voice);
    node.onended=()=>{songVoices.delete(voice);cleanup();};
  }
  function tone(note,time,opts={}){
    const {duration=.26,amp=.065,type="sine",attack=.014,glide=0,pan=0,wet=0,isSong=true}=opts;
    const osc=ctx.createOscillator(),env=gain(SILENCE),out=isSong?music:sounds;
    osc.type=type;osc.frequency.setValueAtTime(hz(note),time);
    if(glide)osc.frequency.exponentialRampToValueAtTime(hz(note+glide),time+Math.min(duration*.55,.12));
    env.gain.setValueAtTime(SILENCE,time);
    env.gain.exponentialRampToValueAtTime(Math.max(SILENCE,amp),time+attack);
    env.gain.exponentialRampToValueAtTime(SILENCE,time+duration);
    osc.connect(env);panVoice(env,out,pan);
    let tap;
    if(wet&&isSong){tap=gain(wet);env.connect(tap);tap.connect(echo);}
    keepVoice(osc,()=>{osc.disconnect();env.disconnect();tap?.disconnect();},isSong);
    osc.start(time);osc.stop(time+duration+.018);
  }
  function brush(time,{duration=.07,amp=.043,freq=4900,shelf="highpass",pan=.04,isSong=true}={}){
    const source=ctx.createBufferSource(),hi=ctx.createBiquadFilter(),env=gain(SILENCE);
    source.buffer=noise;hi.type=shelf;hi.frequency.value=freq;
    env.gain.setValueAtTime(SILENCE,time);
    env.gain.exponentialRampToValueAtTime(amp,time+.006);
    env.gain.exponentialRampToValueAtTime(SILENCE,time+duration);
    source.connect(hi);hi.connect(env);panVoice(env,isSong?music:sounds,pan);
    keepVoice(source,()=>{source.disconnect();hi.disconnect();env.disconnect();},isSong);
    source.start(time);source.stop(time+duration+.01);
  }
  function kick(time,amp){
    tone(37,time,{duration:.21,type:"sine",attack:.005,amp,glide:-13});
  }
  function electric(chord,time,amp){
    chord.slice(1).forEach((note,i)=>{
      const t=time+i*.018;
      tone(note,t,{duration:1.05-(i*.085),type:"sine",amp,pan:(i-2)*.23,wet:.17,attack:.018});
      if(i>0)tone(note+12,t,{duration:.105,type:"sine",amp:amp*.30,pan:(i-2)*.23,attack:.007});
    });
  }
  function sequence(k,time){
    const n=k%16,bar=Math.floor(k/16)%4;
    if(index===0){
      const c=VINYL[bar];
      time+=n%2===1?.026:0;
      if(n===0 || (n===10&&bar%2===1))electric(c,time,.037);
      if(n===0||n===10)kick(time,n===0?.148:.11);
      if(n===4||n===12)brush(time,{duration:.102,amp:.060,freq:1550,shelf:"bandpass"});
      if([2,6,8,14].includes(n))brush(time,{duration:n===14?.095:.038,amp:n===8?.045:.030});
      if(n===0||n===7||n===11)tone(c[0]+(n===7?7:0),time,{duration:n===0?.46:.29,type:"triangle",amp:.088,attack:.021});
      if(n===5&&bar%2===0)tone(c[5]+12,time,{duration:.34,amp:.027,wet:.2,pan:.22});
      return;
    }
    if(index===1){
      const c=SIGNAL[bar];
      if(n%4===0)kick(time,n===0?.16:.103);
      if(n===4||n===12)brush(time,{duration:.095,amp:.048,freq:2150,shelf:"bandpass"});
      if(n%4===2)brush(time,{duration:.035,amp:.022,freq:5350,pan:-.17});
      if(n%4===0||n%8===6)tone(c[0]+(n===14?12:0),time,{duration:.24,type:"triangle",amp:.095,attack:.027});
      const notes=[1,3,2,4,2,3,1,4];
      if(n%2===0 || (n===15&&bar%2===1)){
        const note=c[notes[Math.floor(n/2)]]+(n===14?12:0);
        tone(note,time,{duration:.23,type:"triangle",amp:.061,attack:.012,pan:n%4===0?-.18:.21,wet:.24});
      }
      return;
    }
    const c=LIGHT[bar];
    if(n===0){
      tone(c[0],time,{duration:1.42,amp:.09,attack:.13});
      c.slice(1,4).forEach((note,i)=>tone(note,time+i*.16,{duration:2.15,amp:.043,type:"sine",attack:.36,pan:(i-1)*.46,wet:.31}));
    }
    if([2,7,13].includes(n)){
      const i=n===2?4:n===7?5:(bar%2===0?3:2);
      const note=c[i]+(n===7?12:0);
      tone(note,time,{duration:1.21,amp:n===2?.078:.057,attack:.009,pan:n===7?.33:-.25,wet:.55});
      tone(note+19,time,{duration:.27,amp:.013,attack:.009,pan:n===7?.46:-.32,wet:.41});
    }
    if(n===12)brush(time,{duration:.13,amp:.018,freq:980,shelf:"bandpass"});
  }
  function pump(){
    if(!enabled||doc?.hidden||ctx.state!=="running")return;
    const now=ctx.currentTime;
    if(nextBeat<now-.06)nextBeat=now+.028;
    const interval=60/RADIO_TRACKS[index].bpm/4;
    while(nextBeat<now+.13){
      if(nextBeat>=now-.005)sequence(step,Math.max(now+.004,nextBeat));
      step=(step+1)%64;nextBeat+=interval;
    }
  }
  function startClock(reset=false){
    if(!enabled||doc?.hidden)return;
    if(reset)step=0;
    nextBeat=ctx.currentTime+.045;
    if(timer===null)timer=globalThis.setInterval(pump,48);
    pump();
  }
  function stopClock(){
    if(timer!==null){globalThis.clearInterval(timer);timer=null;}
  }
  function cancelNotes(when=ctx.currentTime){
    for(const voice of songVoices){try{voice.node.stop(when+.015);}catch{/* already complete */}}
    songVoices=new Set();
  }
  function changeMaster(value){
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(value,ctx.currentTime,.023);
  }
  function setDriving(value){
    const desired=clamp(typeof value==="boolean"?(value ? .78 : 0):Number(value)||0);
    speed=desired;
    if(!enabled||doc?.hidden||!ctx||ctx.state!=="running")return;
    const now=ctx.currentTime;
    if(Math.abs(lastDrive-desired)<.035&&!(desired===0&&lastDrive!==0))return;
    if(now-lastDriveTime<.045&&desired!==0)return;
    lastDrive=desired;lastDriveTime=now;
    for(const [param,target,tau] of [
      [engineGain.gain,desired===0?0:.014+desired*.066,.07],
      [engineOsc.frequency,43+desired*57,.105],
      [filter.frequency,145+desired*180,.09]
    ]){
      param.cancelScheduledValues(now);param.setTargetAtTime(target,now,tau);
    }
  }
  async function toggle(){
    if(!Host||disposed)return snapshot();
    const token=++activation;
    if(enabled||busy){
      const wasEnabled=enabled;
      enabled=false;busy=false;stopClock();
      if(ctx){changeMaster(0);cancelNotes();if(wasEnabled)engineGain.gain.setTargetAtTime(0,ctx.currentTime,.026);}
      notify();return snapshot();
    }
    busy=true;notify();
    try{
      prepare();
      if(ctx.state!=="running")await ctx.resume();
      if(disposed||token!==activation)return snapshot();
      enabled=ctx.state==="running";busy=false;
      if(enabled&&!doc?.hidden){
        changeMaster(.55);lastDrive=-1;lastDriveTime=-1;setDriving(speed);
        startClock(true);cue("tune");
      }else if(enabled){
        try{await ctx.suspend();}catch{}
      }
    }catch{
      if(token===activation){enabled=false;busy=false;}
    }
    notify();return snapshot();
  }
  function cue(kind="interaction"){
    if(!enabled||doc?.hidden||!ctx||ctx.state!=="running")return;
    const now=ctx.currentTime;
    if(now-lastCue<.09&&kind!=="reset"&&kind!=="tune")return;
    lastCue=now;
    const time=now+.008;
    if(kind==="tune"){
      brush(time,{duration:.11,amp:.061,freq:1500,shelf:"bandpass",isSong:false});
      tone(86,time+.065,{duration:.16,type:"sine",amp:.076,isSong:false,pan:.2});
    } else if (kind==="reset"){
      tone(72,time,{duration:.26,type:"triangle",glide:-12,amp:.09,isSong:false});
      tone(62,time+.14,{duration:.18,type:"sine",amp:.047,isSong:false,pan:-.11});
    } else if (kind==="race-finish"){
      for(const [i,n] of [68,72,75,80].entries())tone(n,time+i*.075,{duration:.26,type:"triangle",amp:.079,isSong:false,pan:(i-1.5)*.12});
    } else if (kind==="race-gate"){
      tone(77,time,{duration:.085,type:"triangle",amp:.075,isSong:false});
      tone(84,time+.048,{duration:.11,type:"sine",amp:.064,isSong:false});
    } else if (kind==="station"){
      tone(69,time,{duration:.19,type:"sine",amp:.09,isSong:false,pan:-.14});
      tone(76,time+.083,{duration:.36,type:"sine",amp:.09,isSong:false,pan:.11});
    } else {
      tone(81,time,{duration:.13,type:"sine",amp:.089,isSong:false});
    }
  }
  function setTrack(value){
    if(disposed)return snapshot();
    const newIndex=typeof value==="string"?RADIO_TRACKS.findIndex(track=>track.id===value):Number.isInteger(value)?positiveModulo(value,RADIO_TRACKS.length):-1;
    if(newIndex<0||newIndex===index)return snapshot();
    index=newIndex;step=0;
    if(enabled&&ctx){
      cancelNotes();
      if(!doc?.hidden){cue("tune");startClock(true);}
    }
    notify();return snapshot();
  }
  async function visibilityChanged(){
    if(!ctx||!enabled||disposed)return;
    if(doc.hidden){
      stopClock();cancelNotes();lastDrive=-1;
      engineGain.gain.cancelScheduledValues(ctx.currentTime);
      engineGain.gain.setValueAtTime(0,ctx.currentTime);
      try{if(ctx.state==="running")await ctx.suspend();}catch{}
    }else{
      try{if(ctx.state!=="running")await ctx.resume();}catch{}
      if(enabled&&!doc.hidden&&!disposed){changeMaster(.55);lastDrive=-1;lastDriveTime=-1;setDriving(speed);startClock();}
    }
  }
  function destroy(){
    if(disposed)return;
    disposed=true;++activation;enabled=false;busy=false;stopClock();
    doc?.removeEventListener("visibilitychange",visibilityChanged);
    if(ctx){
      cancelNotes();try{engineOsc?.stop();}catch{}
      try{ctx.close()?.catch(()=>{});}catch{}
    }
    notify();
  }
  doc?.addEventListener("visibilitychange",visibilityChanged);
  return Object.freeze({toggle,next:()=>setTrack(index+1),previous:()=>setTrack(index-1),setTrack,setDriving,cue,snapshot,destroy});
}
