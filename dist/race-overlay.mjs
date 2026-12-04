import {COURSES,createSignalRun} from "./signal-run.mjs";

function time(ms){
  if(!Number.isFinite(ms))return "—";
  const centis=Math.max(0,Math.round(ms/10));
  const minutes=Math.floor(centis/6000),seconds=Math.floor(centis/100)%60;
  return `${minutes}:${String(seconds).padStart(2,"0")}.${String(centis%100).padStart(2,"0")}`;
}
function makeNode(tag,text,kind){
  const el=document.createElement(tag);if(text)el.textContent=text;if(kind)el.className=kind;return el;
}

export function createRaceOverlay(world){
  const {T,box,group,flat,mesh,placeCart,getPosition,getHeading,schedule}=world;
  let storage;try{storage=localStorage;}catch{}
  const run=createSignalRun({storage,now:()=>performance.now()});
  const hud=document.querySelector("#race-hud"),board=document.querySelector("#race-options"),last=document.querySelector("#race-last");
  const open=document.querySelector("#race-open"),counter=document.querySelector("#race-gate-count"),
    clock=document.querySelector("#race-clock"),mode=document.querySelector("#race-hud-mode"),
    heading=document.querySelector("#race-turn"),status=document.querySelector("#race-hud-status"),
    detail=document.querySelector("#race-hud-detail"),announcer=document.querySelector("#race-announcer"),
    path=document.querySelector("#race-map-route"),marker=document.querySelector("#race-map-target");
  const startLine=group([0,-500,0]);startLine.visible=false;
  const crisp=flat(0xdcf58c), amber=flat(0xffc074), base=flat(0x455c49), ring=flat(0xb9f393);
  const posts=[-1,1].map(sign=>{
    const p=new T.Group();startLine.add(p);
    box(p,[.34,.10,.50],[0,.02,0],base,2);
    box(p,[.12,2.17,.16],[0,1.08,0],crisp,6);
    box(p,[.32,.13,.35],[0,2.18,0],amber,7);
    box(p,[.15,.13,.26],[0,.160,0],amber,6);
    return {p,sign};
  });
  const lintel=box(startLine,[1,.090,.12],[0,2.12,0],crisp,6);
  const threshold=box(startLine,[1,.011,.18],[0,-.140,0],crisp,0);
  const beacon=mesh(startLine,new T.OctahedronGeometry(.20),[0,2.76,0],amber,8);
  const routeDots=Array.from({length:8},()=>{const v=box(startLine,[.094,.018,.20],[0,-.134,0],ring,4);v.visible=false;return v;});
  const trace=group([0,0,0]);trace.visible=false;
  const lanePaint=flat(0x7f9b65);
  const dashes=Array.from({length:120},()=>{const d=box(trace,[.11,.009,.52],[0,-.135,0],lanePaint,0);d.visible=false;return d;});
  function setTrace(course){
    let index=0;
    for(let i=1;i<course.route.length;i++){
      const a=course.route[i-1],b=course.route[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
      const n=Math.floor(len/2.15);
      for(let j=1;j<=n&&index<dashes.length;j++){
        const dash=dashes[index++],f=(j-.55)/n;
        dash.position.set(a.x+dx*f,-.135,a.z+dz*f);dash.rotation.y=Math.atan2(dx,dz);dash.visible=true;
      }
    }
    for(let j=index;j<dashes.length;j++)dashes[j].visible=false;
    trace.visible=index>0;
  }
  let selected=null,pending=null,armed=false,interval=0,signal="",latestGateKey="";
  const buttons=new Map();

  const getCourse=s=>s&&Object.hasOwn(COURSES,s)?COURSES[s]:null;
  for(const [id,course] of Object.entries(COURSES)){
    const el=makeNode("article",null,"race-course");
    const title=makeNode("strong",course.name??course.title??id);
    const desc=makeNode("p",course.description??(id==="sprint"?"A short run from the north deck through the Field Lab.":"A longer loop that crosses the district’s connecting roofs."));
    const best=makeNode("p",null,"race-course-meta");buttons.set(id,best);
    const targets=makeNode("p",`Gold ${time(course.targets.gold)} · Silver ${time(course.targets.silver)} · Bronze ${time(course.targets.bronze)}`,"race-targets");
    const button=makeNode("button",id==="sprint"?"Start Field Sprint":"Start Night Circuit","button");
    button.type="button";button.dataset.course=id;button.addEventListener("click",()=>start(id));
    el.append(title,desc,best,targets,button);board.append(el);
  }
  function recordValue(id){
    const b=run.best(id);
    if(Number.isFinite(b))return b;
    return b?.ms??b?.elapsedMs??b?.bestMs??b?.timeMs??null;
  }
  function updateRecords(){
    for(const [id,el] of buttons){
      const c=getCourse(id),best=recordValue(id);
      el.textContent=`${c.gates.length} gates / ${Number.isFinite(best)?"Best "+time(best):"No best time yet"}`;
    }
  }
  function showGate(gate){
    if(!gate){
      latestGateKey="";startLine.visible=false;marker.setAttribute("hidden","");
      return;
    }
    const gateKey=gate.id??`${gate.x},${gate.z}`;
    if(gateKey===latestGateKey)return;
    latestGateKey=gateKey;
    marker.removeAttribute("hidden");marker.setAttribute("cx",gate.x);marker.setAttribute("cy",gate.z);
    startLine.visible=true;
    startLine.position.set(gate.x,0,gate.z);
    const sign=gate.dir<0?-1:1;
    // Local +Z is the direction of travel through the gate.
    startLine.rotation.y=(gate.axis==="x"?Math.PI/2:0)+(sign<0?Math.PI:0);
    const half=gate.halfWidth;
    for(const {p,sign:side} of posts)p.position.x=side*half;
    lintel.scale.x=half*2+.10;threshold.scale.x=half*2;
    for(let i=0;i<routeDots.length;i++){
      const dot=routeDots[i], col=i%2===0?-1:1, step=Math.floor(i/2);
      dot.visible=true;dot.position.set(col*(.16+step*.05),-.13,-.64-step*.43);
      dot.rotation.y=col*.55;
    }
    schedule();
  }
  function updateHud(s){
    if(!selected)return;
    const c=getCourse(selected),gate=armed?c.gates[0]:s.nextGate;
    const finished=!armed&&s.phase==="finished";
    const used=armed?0:s.completed;
    if(finished)trace.visible=false;
    counter.textContent=`${used} / ${c.gates.length} GATES`;
    clock.textContent=time(armed?0:s.elapsedMs);
    mode.textContent=c.name??c.title??"SIGNAL RUN";
    if(gate){
      const point=getPosition(),az=getHeading(),dx=gate.x-point.x,dz=gate.z-point.z;
      const side=dx*Math.cos(az)-dz*Math.sin(az),ahead=-dx*Math.sin(az)-dz*Math.cos(az);
      heading.style.setProperty("--race-turn",Math.atan2(side,ahead)+"rad");heading.hidden=false;
      status.textContent=(armed?"READY / ":"NEXT / ")+(gate.label??"Signal gate");
      detail.textContent=armed?"Move to start the clock.":s.splitDeltaMs!=null?(s.splitDeltaMs<0?"Ahead by ":"Behind by ")+time(Math.abs(s.splitDeltaMs)):"Follow the lit gate.";
    }else{
      heading.hidden=true;
      status.textContent=finished?((s.newBest?"PERSONAL BEST / ":"FINISHED / ")+(s.tier??"finisher").toUpperCase()):"RUN COMPLETE";
      detail.textContent=finished?"Best in this browser: "+time(s.bestMs??recordValue(selected)):"";
    }
    const nextSignal=finished?status.textContent:armed?"Ready. Move to start.":`${used} of ${c.gates.length} gates. Next: ${gate?.label??"gate"}`;
    if(signal!==nextSignal){signal=nextSignal;announcer.textContent=signal;}
    showGate(gate);
  }
  function arm(id){
    const course=getCourse(id);if(!course)return;
    pending=null;run.cancel();selected=id;armed=true;signal="";latestGateKey="";
    hud.hidden=false;document.body.dataset.racing="true";
    path.removeAttribute("hidden");path.setAttribute("points",course.route.map(p=>`${p.x},${p.z}`).join(" "));
    setTrace(course);placeCart(course.start,{az:Math.PI});
    updateHud(run.snapshot());
    clearInterval(interval);interval=setInterval(()=>{if(selected)updateHud(run.snapshot());},90);
  }
  function start(id){
    if(!getCourse(id))return;
    if(document.body.dataset.station==="home")arm(id);
    else{pending=id;location.hash="home";}
  }
  function stop({showSummary=false}={}){
    if(!selected)return;
    const snap=run.snapshot();
    if(showSummary&&snap.phase==="finished"){
      last.hidden=false;last.textContent=`Last run: ${getCourse(selected).name??selected} in ${time(snap.elapsedMs)}.`;
    }
    run.cancel();selected=null;armed=false;signal="";latestGateKey="";
    clearInterval(interval);interval=0;hud.hidden=true;delete document.body.dataset.racing;
    path.setAttribute("hidden","");trace.visible=false;showGate(null);updateRecords();schedule();
  }
  function stationChanged(e){
    if(e.detail==="home"&&pending)arm(pending);
    else if(e.detail!=="home"){pending=null;stop({showSummary:e.detail==="lookout"});}
  }
  function moved(from,to){
    if(!selected||Math.hypot(to.x-from.x,to.z-from.z)<.001)return;
    if(armed){armed=false;run.start(selected);}
    const before=run.snapshot();
    if(before.phase!=="running")return;
    run.update(from,to);
    const after=run.snapshot();
    if(after.completed!==before.completed){
      updateHud(after);
      window.dispatchEvent(new CustomEvent("racecue",{detail:after.phase==="finished"?"finish":"gate"}));
      if(after.phase==="finished"){clearInterval(interval);interval=0;updateRecords();}
    }
  }
  updateRecords();
  open.addEventListener("click",()=>{location.hash="lookout";});
  document.querySelector("#race-retry").addEventListener("click",()=>{if(selected)arm(selected);});
  document.querySelector("#race-quit").addEventListener("click",()=>{stop({showSummary:true});location.hash="lookout";});
  window.addEventListener("stationchange",stationChanged);
  return {moved,cancel:()=>{pending=null;stop();},active:()=>selected!==null,restart:()=>{if(selected)arm(selected);},
    animate:(now,motion)=>{if(!startLine.visible)return;
      beacon.position.y=motion?2.73+Math.sin(now*.004)*.12:2.73;
      beacon.rotation.y=motion?now*.0012:0;
    }};
}
