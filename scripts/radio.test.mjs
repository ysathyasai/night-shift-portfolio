import {test} from "node:test";
import assert from "node:assert/strict";
import {createRadio,RADIO_TRACKS} from "../dist/radio.mjs";

test("five original program choices work while muted without creating audio",()=>{
  const radio=createRadio();
  assert.equal(radio.snapshot().enabled,false);
  assert.equal(RADIO_TRACKS.length,5);
  assert.equal(new Set(RADIO_TRACKS.map(t=>t.bpm)).size,5);
  assert.equal(radio.previous().track.id,"roofline-relay");
  assert.equal(radio.next().track.id,"after-hours");
  assert.equal(radio.setTrack("signal-run").index,1);
  assert.equal(radio.setTrack("invalid").index,1);
  assert.equal(radio.snapshot().enabled,false);
  radio.destroy();
});

test("user gesture enables synth; hidden page suspends and ignores cues",async()=>{
  const original={
    Context:globalThis.AudioContext,document:globalThis.document,
    setInterval:globalThis.setInterval,clearInterval:globalThis.clearInterval
  };
  let created=0,timer=0,starts=[],activeTimers=new Set(),resumes=0,suspends=0;
  class Param {
    value=0;
    setValueAtTime(value){this.value=value;}
    exponentialRampToValueAtTime(value){this.value=value;}
    setTargetAtTime(value){this.value=value;}
    cancelScheduledValues(){}
  }
  class Node {
    gain=new Param();frequency=new Param();pan=new Param();Q=new Param();delayTime=new Param();
    attack=new Param();release=new Param();threshold=new Param();ratio=new Param();
    connect(){}
    disconnect(){}
    start(time){starts.push(time);}
    stop(){}
  }
  class Audio {
    state="suspended";sampleRate=8000;currentTime=0;destination=new Node();
    constructor(){created++;}
    createGain(){return new Node();}
    createOscillator(){return new Node();}
    createBiquadFilter(){return new Node();}
    createDynamicsCompressor(){return new Node();}
    createDelay(){return new Node();}
    createBufferSource(){return new Node();}
    createStereoPanner(){return new Node();}
    createBuffer(_channels,length){return {getChannelData:()=>new Float32Array(length)};}
    async resume(){resumes++;this.state="running";}
    async suspend(){suspends++;this.state="suspended";}
    async close(){this.state="closed";}
  }
  const document=new EventTarget();document.hidden=false;
  globalThis.AudioContext=Audio;
  globalThis.document=document;
  globalThis.setInterval=()=>{activeTimers.add(++timer);return timer;};
  globalThis.clearInterval=id=>activeTimers.delete(id);
  const updates=[];
  const radio=createRadio({onChange:state=>updates.push(state)});
  try{
    assert.equal(created,0);
    radio.setDriving(true);
    radio.setTrack("first-light");
    radio.cue("station");
    assert.equal(created,0);
    await radio.toggle();
    assert.equal(created,1);
    assert.equal(resumes,1);
    assert.equal(radio.snapshot().enabled,true);
    assert.equal(activeTimers.size,1);
    assert.ok(starts.length>3);
    assert.equal(radio.next().track.id,"midnight-crossing");
    assert.equal(activeTimers.size,1);
    const midnight=starts.length;
    assert.equal(radio.next().track.id,"roofline-relay");
    assert.ok(starts.length>midnight);
    assert.equal(activeTimers.size,1);
    assert.equal(radio.next().track.id,"after-hours");
    document.hidden=true;document.dispatchEvent(new Event("visibilitychange"));
    await Promise.resolve();
    assert.equal(activeTimers.size,0);
    assert.equal(suspends,1);
    const num=starts.length;
    radio.cue("station");radio.setDriving(false);radio.next();
    assert.equal(num,starts.length);
    document.hidden=false;document.dispatchEvent(new Event("visibilitychange"));
    await Promise.resolve();
    assert.equal(activeTimers.size,1);
    assert.equal(resumes,2);
    await radio.toggle();
    assert.equal(radio.snapshot().enabled,false);
    assert.equal(activeTimers.size,0);
    assert.equal(suspends,2); // muting suspends the processor, too
    await radio.toggle();
    assert.equal(created,1);
    assert.equal(resumes,3);
    assert.equal(activeTimers.size,1);
    assert.ok(updates.some(state=>state.pending));
  }finally{
    radio.destroy();
    globalThis.AudioContext=original.Context;
    globalThis.document=original.document;
    globalThis.setInterval=original.setInterval;
    globalThis.clearInterval=original.clearInterval;
  }
});
