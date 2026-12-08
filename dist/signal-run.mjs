/**
 * Signal Run is a local, ordered-gate driving time trial.
 * This module does not render, alter cart movement, or depend on the DOM.
 */
const start=Object.freeze({x:-24.7,z:-27,az:.25});
const point=([x,z])=>Object.freeze({x,z});
const gate=(id,label,x,z,axis,dir,halfWidth)=>Object.freeze({id,label,x,z,axis,dir,halfWidth});
const course=(data)=>Object.freeze({
 ...data,start,
 route:Object.freeze(data.route.map(point)),
 gates:Object.freeze(data.gates),
 targets:Object.freeze(data.targets)
});

export const COURSES=Object.freeze({
 sprint:course({
  id:"sprint",name:"Field Sprint",
  description:"A quick run down the west skybridge to the Field Lab and Observatory.",
  targets:{gold:8500,silver:12000,bronze:20000},
  route:[
   [-24.7,-27],[-24.7,-23.4],[-29.78,-23.4],[-29.78,3.18],[-13.6,3.18]
  ],
  gates:[
   gate("launch","Launch straight",-24.7,-23.4,"z",1,1.65),
   gate("west-turn","West bend",-28.95,-23.4,"x",-1,1.35),
   gate("skybridge","Skybridge entry",-29.78,-19.8,"z",1,1.62),
   gate("midspan","Midspan",-29.78,-11.9,"z",1,1.65),
   gate("field","Lab apron",-29.78,2.1,"z",1,1.60),
   gate("field-exit","Relay bridge",-23.35,3.18,"x",1,1.00),
   gate("finish","Observatory finish",-13.6,3.18,"x",1,1.02)
  ]
 }),
 circuit:course({
  id:"circuit",name:"Night Circuit",
  description:"The full rooftop loop through the Garage, Radio, Workshop and west skybridge.",
  targets:{gold:30000,silver:42000,bronze:65000},
  route:[
   [-24.7,-27],[-24.7,-21.9],[12.2,-21.9],[12.2,-10.15],[28.6,-10.15],
   [28.6,-3.57],[24.65,-3.57],[24.65,2.65],[15.5,2.65],[15.5,1.73],
   [11.85,1.73],[11.85,2.65],[7.3,2.65],[7.3,4.67],[-7.3,4.67],
   [-7.3,2.65],[-15.03,2.65],[-15.03,3.18],[-29.78,3.18],
   [-29.78,-23.4],[-24.7,-23.4],[-24.7,-27]
  ],
  gates:[
   gate("launch","Launch straight",-24.7,-22.15,"z",1,1.55),
   gate("outer-entry","Outer skyway",-16.5,-21.90,"x",1,1.58),
   gate("outer-mid","Over the skyline",1.4,-21.90,"x",1,1.59),
   gate("garage-turn","Garage descent",12.2,-19.30,"z",1,1.37),
   gate("garage-apron","Garage apron",12.2,-10.35,"z",1,.66),
   gate("rear-entry","Rear skyway",22.42,-10.15,"x",1,1.07),
   gate("radio-turn","Radio descent",28.6,-8.55,"z",1,1.42),
   gate("radio-back","Behind the booth",25.15,-3.57,"x",-1,.65),
   gate("radio-front","Radio apron",24.65,2.50,"z",1,.86),
   gate("relay-bridge","Relay bridge",20.33,2.65,"x",-1,1.07),
   gate("relay-turn","Relay weave",15.05,1.73,"x",-1,.40),
   gate("shop-entry","Workshop bridge",8.85,2.65,"x",-1,1.08),
   gate("shop-cross","Workshop straight",-2.3,4.67,"x",-1,.75),
   gate("west-entry","Observatory bridge",-8.90,2.65,"x",-1,1.04),
   gate("field-entry","Lab approach",-22.1,3.18,"x",-1,1.05),
   gate("west-mid","Return skybridge",-29.78,-10.9,"z",-1,1.63),
   gate("west-exit","Final bend",-29.78,-22.25,"z",-1,1.43),
   gate("finish","Signal Run finish",-24.7,-26.4,"z",-1,1.24)
  ]
 })
});

const prefix="nightshift.signal-run.best.v1.";
const courseFor=(id)=>typeof id==="string"&&Object.hasOwn(COURSES,id)?COURSES[id]:undefined;
const clock=()=>typeof performance==="object"&&typeof performance.now==="function"?performance.now():Date.now();
const isPos=(p)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);

export function gateCrossing(from,to,goal) {
 if(!isPos(from)||!isPos(to)||!goal||(goal.axis!=="x"&&goal.axis!=="z"))return null;
 const axis=goal.axis,cross=axis==="x"?"z":"x";
 const a=(from[axis]-goal[axis])*goal.dir,b=(to[axis]-goal[axis])*goal.dir;
 const epsilon=1e-7;
 if(!(a < -epsilon&&b >= -epsilon))return null; // Never score a gate entered from its exit side.
 const t=Math.min(1,-a/(b-a)),at=from[cross]+(to[cross]-from[cross])*t;
 return Math.abs(at-goal[cross])<=goal.halfWidth?t:null;
}
export function timeTier(courseId,elapsedMs) {
 const selected=courseFor(courseId);
 if(!selected||!Number.isFinite(elapsedMs)||elapsedMs<0)return null;
 const target=selected.targets;
 return elapsedMs<=target.gold?"gold":elapsedMs<=target.silver?"silver":elapsedMs<=target.bronze?"bronze":"finisher";
}

function safeBest(value,selected) {
 if(!value||!Number.isFinite(value.ms)||value.ms<=0||value.ms>86400000)return null;
 const splits=Array.isArray(value.splits)&&value.splits.length===selected.gates.length
   &&value.splits.every((x,i,a)=>Number.isFinite(x)&&x>=0&&x<=value.ms&&(i===0||x>=a[i-1]))
   &&value.splits.at(-1)===value.ms ? [...value.splits] : [];
 return {ms:value.ms,splits};
}

export function createSignalRun({storage=null,now=clock}={}) {
 const mem=new Map();
 let phase="idle",selected=null,startedAt=0,lastAt=0,finishMs=null,splits=[],previousBest=null,newBest=false;
 function timestamp(value){
  if(Number.isFinite(value))return value;
  try{const reading=now();return Number.isFinite(reading)?reading:clock();}catch{return clock();}
 }
 function bestRecord(id,refresh=false){
  const target=courseFor(id);if(!target)return null;
  const cached=mem.get(id)??null;
  if(!refresh&&mem.has(id))return cached;
  let stored=null;
  try{stored=safeBest(JSON.parse(storage?.getItem(prefix+id)??"null"),target);}catch{}
  // Keep the winning record whole so the splits always belong to its time.
  const found=stored&&(!cached||stored.ms<cached.ms||
    (stored.ms===cached.ms&&stored.splits.length>cached.splits.length))?stored:cached;
  mem.set(id,found);
  return found;
 }
 function best(id){
  const rec=bestRecord(id,true);
  return rec?{ms:rec.ms,splits:[...rec.splits]}:null;
 }
 function startRace(id,at){
  const target=courseFor(id);if(!target)return snapshot(at);
  selected=target;startedAt=timestamp(at);lastAt=startedAt;phase="running";
  finishMs=null;splits=[];newBest=false;previousBest=bestRecord(id,true);
  return snapshot(startedAt);
 }
 function restart(at){return selected?startRace(selected.id,at):snapshot(at);}
 function cancel(){
  phase="idle";selected=null;startedAt=0;lastAt=0;finishMs=null;splits=[];previousBest=null;newBest=false;
  return snapshot();
 }
 function snapshot(at){
  const elapsedMs=phase==="running"?Math.max(lastAt,timestamp(at))-startedAt:finishMs??0;
  const previousSplit=previousBest?.splits?.[splits.length-1],actualSplit=splits.at(-1);
  return {
   phase,courseId:selected?.id??null,courseName:selected?.name??null,start:selected?.start??null,
   nextGate:phase==="running"?selected.gates[splits.length]??null:null,
   completed:splits.length,total:selected?.gates.length??0,elapsedMs,
   bestMs:selected?bestRecord(selected.id)?.ms??null:null,splitsMs:[...splits],
   splitDeltaMs:Number.isFinite(previousSplit)&&Number.isFinite(actualSplit)?actualSplit-previousSplit:null,
   tier:phase==="finished"?timeTier(selected.id,elapsedMs):null,newBest
  };
 }
 function update(from,to,at){
  if(phase!=="running")return snapshot(at);
  const stamp=Math.max(lastAt,timestamp(at));
  // Interpolate only within a recent frame; no large clock jumps after tab suspension.
  const duration=stamp-lastAt,previous=duration<=240?lastAt:stamp;
  let cursor=-1;
  while(isPos(from)&&isPos(to)&&splits.length<selected.gates.length){
   const goal=selected.gates[splits.length],t=gateCrossing(from,to,goal);
   if(t===null||t<=cursor)break;
   cursor=t;
   splits.push(Math.max(splits.at(-1)??0,Math.round(previous+(stamp-previous)*t-startedAt)));
  }
  lastAt=stamp;
  if(splits.length===selected.gates.length){
   phase="finished";finishMs=Math.max(1,splits.at(-1));splits[splits.length-1]=finishMs;
   // A sequential finish in another tab may have changed this course's record.
   const currentBest=bestRecord(selected.id,true);
   if(!currentBest||finishMs<currentBest.ms){
    const record={ms:finishMs,splits:[...splits]};
    mem.set(selected.id,record);newBest=true;
    try{storage?.setItem(prefix+selected.id,JSON.stringify(record));}catch{}
   }
  }
  return snapshot(stamp);
 }
 return Object.freeze({start:startRace,restart,cancel,update,snapshot,best});
}
