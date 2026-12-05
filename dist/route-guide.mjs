import {findRoute,traceRoute,atDistance} from "./wayfind.mjs?v=shared-roads1";
export function createRouteGuide({T,scene,mesh,flat,schedule,openStation}){
  const hud=document.querySelector("#route-hud"), name=hud.querySelector("strong"),
    caption=hud.querySelector("#route-remaining"), arrow=hud.querySelector("#route-arrow"),
    arriveButton=hud.querySelector("#route-arrive"), status=document.querySelector("#route-announcement"),
    mapPath=document.querySelector("#guide-map-route");
  const root=new T.Group();root.name="Wayfinder arrows";root.visible=false;scene.add(root);
  const shape=new T.Shape();
  shape.moveTo(-.30,-.28);shape.lineTo(.24,0);shape.lineTo(-.30,.28);
  shape.lineTo(-.30,.16);shape.lineTo(.02,0);shape.lineTo(-.30,-.16);shape.closePath();
  const geometry=new T.ShapeGeometry(shape),material=flat(0xffe19a);
  const arrows=Array.from({length:8},()=>{
    const object=mesh(root,geometry,[0,-.138,0],material,-6);
    object.rotation.x=-Math.PI/2;return object;
  });
  let target=null,route=null,phase="",lastReplan=0;
  function setPhase(next){
    if(phase===next)return;
    phase=next;hud.dataset.phase=next;
    if(next==="arrived")status.textContent="Arrived at "+target.name+".";
  }
  function setPath(path){
    route=path;
    mapPath.hidden=!path;
    mapPath.setAttribute("points",path?.map(p=>p.x.toFixed(2)+","+p.z.toFixed(2)).join(" ")??"");
  }
  function showDistance(position,heading=0,now=performance.now()){
    if(!target||!route)return;
    const endpoint=Math.hypot(target.x-position.x,target.z-position.z);
    let trace=traceRoute(route,position);
    if(endpoint<=1&&trace.length-trace.progress<1.45){
      setPhase("arrived");
      if(caption.textContent!=="You’re here.")caption.textContent="You’re here.";
      root.visible=false;arriveButton.hidden=false;
      return;
    }
    arriveButton.hidden=true;
    setPhase("drive");root.visible=true;
    if(trace.offset>1.45&&now-lastReplan>550){
      lastReplan=now;
      const revised=findRoute(position,target);
      if(revised){setPath(revised);trace=traceRoute(route,position);}
    }
    const rest=Math.ceil(Math.max(endpoint,trace.length-trace.progress));
    const remaining=rest+" m to go";
    if(caption.textContent!==remaining)caption.textContent=remaining;
    const aim=atDistance(route,Math.min(trace.length-.0001,trace.progress+1.30));
    if(aim){
      const dx=aim.x-position.x,dz=aim.z-position.z;
      arrow.style.transform="rotate("+Math.atan2(dx*Math.cos(heading)-dz*Math.sin(heading),-dx*Math.sin(heading)-dz*Math.cos(heading))+"rad)";
    }
    for(const [i,object] of arrows.entries()){
      const p=atDistance(route,trace.progress+1+i*.98);
      object.visible=!!p;
      if(p){
        object.position.set(p.x,-.138,p.z);
        object.rotation.set(-Math.PI/2,0,Math.atan2(-p.dz,p.dx));
      }
    }
  }
  function set(targetStation,position,label){
    const path=findRoute(position,targetStation);if(!path)return false;
    target=targetStation;name.textContent=label??target.name;arriveButton.textContent=target.waypoint?"Finish route":"Open stop";hud.hidden=false;
    lastReplan=0;phase="";setPath(path);
    status.textContent="Route set to "+target.name+". Follow the gold arrows.";
    showDistance(position);schedule();return true;
  }
  function cancel(announce=false){
    if(!target)return;
    target=null;phase="";hud.hidden=true;root.visible=false;arriveButton.hidden=true;setPath(null);
    if(announce)status.textContent="Route cleared.";
    schedule();
  }
  hud.querySelector("#route-cancel").addEventListener("click",()=>cancel(true));
  arriveButton.addEventListener("click",()=>{if(target?.waypoint)cancel(true);else if(target)openStation(target.id);});
  return {set,cancel,update:showDistance,active:()=>Boolean(target)};
}
