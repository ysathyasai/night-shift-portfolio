import {renderResolution} from "./quality.mjs";
import * as T from "./vendor/three.module.min.js";
import {SOCIAL,placeSocial,socialAt} from "./social.mjs?v=profiles2";
import {updateLocality} from "./locality.mjs";
import {addDistrict} from "./district.mjs?v=garage2";
import {START, STATIONS, DRIVE_FLOORS, stepCart, moveVector, nearestStation, createNitro, stepBoost, NITRO_PROPS, hitsLooseProp} from "./roam.mjs?v=nitro2";
const view=document.querySelector("#viewport"),world=document.querySelector("#world");
const status=document.querySelector("#world-status"), markers=[...document.querySelectorAll("[data-marker]")];
const reset=document.querySelector("#orbit-reset"),mapPanel=document.querySelector("#district-map"),use=document.querySelector("#world-use"),motionButton=document.querySelector("#motion-control");
const mapCart=document.querySelector("#map-cart"),mapYou=document.querySelector("#map-you");
const tour=document.querySelector("#tour-control"),tourNext=document.querySelector("#tour-next"),pad=[...document.querySelectorAll("[data-drive]")];
createWorld().catch(error=>{
  status.textContent="The 3D garage is unavailable. Use Projects, About, and Contact to keep browsing.";
  console.warn("3D workshop could not start",error);
  window.dispatchEvent(new Event("nightshift:renderer-failed"));
});
async function createWorld(){
  // A late import can finish after the launch deadline switched to the static portfolio.
  if(document.body.hasAttribute("data-engine-unavailable"))return;
  const canvas=document.createElement("canvas"), options={antialias:true,alpha:true,powerPreference:"low-power"};
  let display;
  try {const context=canvas.getContext("webgl2",options);if(context)display=new T.WebGLRenderer({...options,canvas,context});} catch {}
  if(!display) throw Error("WebGL 2 unavailable");
  const smallScreen=matchMedia("(max-width:760px), (pointer:coarse)");
  const lowDetail=smallScreen.matches||(navigator.deviceMemory>0&&navigator.deviceMemory<=4)||(navigator.hardwareConcurrency>0&&navigator.hardwareConcurrency<=4);
  const resolution=renderResolution({dpr:devicePixelRatio||1,compact:smallScreen.matches});
  display.setPixelRatio(resolution.scale);
  world.dataset.renderScale=resolution.scale.toFixed(2);
  world.dataset.displayQuality=lowDetail?"light":"full";
  display.outputColorSpace=T.SRGBColorSpace;
  const surface=display.domElement;view.append(surface);world.dataset.renderer="webgl2";
  surface.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    window.dispatchEvent(new Event("nightshift:renderer-failed"));
  });

  const scene=new T.Scene();scene.background=new T.Color(0x142430);
  scene.fog=new T.FogExp2(0x233c46,lowDetail?.025:.014);
  const cam=new T.PerspectiveCamera(38,1,.1,170);
  scene.add(new T.HemisphereLight(0xb7e7de,0x6a5a65,2.25));
  const key=new T.DirectionalLight(0xffca8d,2.5);key.position.set(-8,10,5);scene.add(key);
  const fill=new T.DirectionalLight(0x81d6d3,1.5);fill.position.set(7,7,-6);scene.add(fill);

  const m=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.88,...extra});
  const flat=(color)=>new T.MeshBasicMaterial({color});
  const palette={
    trim:m(0x526b61), roof:m(0x304b47), slab:m(0x263c40), edge:m(0x4f6660),
    dust:m(0x8c8368), timber:m(0xa16a47), darkwood:m(0x634734), lightwood:m(0xcd945c),
    metal:m(0x425954), dark:m(0x21342e), black:m(0x20282b), plastic:m(0xd5c69b),
    keys:m(0xf3e1bd), orange:m(0xd77c43), darkorange:m(0xa65e43), maroon:m(0x826363),
    paper:m(0xdaceab), teal:m(0x527d74), leaf:m(0x638454), pot:m(0xa96147),
    glass:m(0x8bd6ad,{emissive:0x317953,emissiveIntensity:.45}), amber:flat(0xf5bf73),
    green:flat(0xc6e8a2), ice:flat(0x9ad7cb), pane:m(0x294c50)
  };
  const hit=[], anchors={};
  const geometry=new Map();
  function mesh(parent,geo,pos,mat,layer=3,action="") {
    const object=new T.Mesh(geo,mat);object.position.set(...pos);parent.add(object);
    object.userData.paintLayer=layer;if(action){object.userData.action=action;hit.push(object);}
    return object;
  }
  function box(parent,size,pos,mat,layer=3,action=""){
    const id=size.join();if(!geometry.has(id))geometry.set(id,new T.BoxGeometry(...size));
    return mesh(parent,geometry.get(id),pos,mat,layer,action);
  }
  function cyl(parent,d0,d1,h,pos,mat,layer=3,action="",segs=12){return mesh(parent,new T.CylinderGeometry(d0,d1,h,segs),pos,mat,layer,action)}
  function group(pos,...angles){const a=new T.Group();a.position.set(...pos);if(angles.length)a.rotation.set(...angles);scene.add(a);return a;}
  function sign(content,bg,fg,w=512,h=180,sz=38){
    const c=document.createElement("canvas");c.width=w;c.height=h;
    const p=c.getContext("2d");
    p.fillStyle=bg;p.fillRect(0,0,w,h);
    if(bg==="#183b2b"){
      p.fillStyle="#69b87b20";for(let i=0;i<h;i+=5)p.fillRect(0,i,w,1);
    }
    p.fillStyle=fg;p.font="bold "+sz+"px monospace";
    content.forEach((line,i)=>p.fillText(line,w*.075,sz+8+i*(sz+9)));
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
    const material=new T.MeshBasicMaterial({map:t});material.userData.paintColor=bg;return material;
  }
  function badge(parent,text,pos,w,color,layer=5,action=""){
    return box(parent,[w,w*.30,.018],pos,sign([text],"#152b2c",color,512,154,65),layer,action);
  }
  function anchor(name,coords){anchors[name]=new T.Vector3(...coords);}
  let seed=6237;
  function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
  let cityscape, shore, shoreTimer, cityRequest, shoreRequest;
  let surfaceSpeed=()=>1;
  function loadShore(){
    shoreRequest ??= import("./shore.mjs?v=shared-roads1").then(({createShore,shoreSpeed})=>{
      shore=createShore({T,scene,box,mesh,flat,m,lowDetail});
      surfaceSpeed=shoreSpeed;world.dataset.shore="ready";render();schedule();
    }).catch(error=>console.warn("Optional lakeside scenery could not load",error));
  }
  function loadCity(){
    cityRequest ??= import("./city.mjs?v=garage2").then(({addCity})=>{
      cityscape=addCity(T,scene,DRIVE_FLOORS,{light:lowDetail});
      world.dataset.city="ready";render();schedule();
    }).catch(error=>console.warn("Optional city scenery could not load",error));
  }
  const moon=mesh(scene,new T.SphereGeometry(1.42,20,12),[2.7,9.4,-23],flat(0xf4d69b),-25);
  moon.scale.y=1.02;
  const starMat=flat(0xbad1b0);
  for(let i=0;i<(lowDetail?12:26);i++){
    const x=(rnd()-.5)*67,y=4+rnd()*16;
    if(Math.hypot(x-2.7,y-9.4)>2.10)box(scene,[.035+rnd()*.06,.045,.02],[x,y,-30],starMat,-26);
  }
  // The miniature is an open slice of a rooftop room.
  box(scene,[16.1,.58,11.8],[0,-.67,.5],palette.slab,-12);
  box(scene,[15.95,.12,11.63],[0,-.33,.5],palette.edge,-11);
  for(let x=-7.5;x<=7.6;x+=.75) {
    const tint=Math.round(rnd()*12);
    const floor=m(new T.Color((65+tint)/255,(87+tint)/255,(75+tint)/255).convertSRGBToLinear());
    box(scene,[.726,.12,11.45],[x,-.22,.5],floor,-10);
  }
  for(const x of [-5.41,5.41])box(scene,[5.28,.13,.12],[x,-.01,6.14],palette.lightwood,-9);
  // Recessed back wall, panoramic windows, pinboard and sconces.
  box(scene,[15.8,.63,.32],[0,.03,-5.2],palette.slab,-9);
  box(scene,[15.8,.68,.25],[0,3.55,-5.2],palette.slab,-9);
  box(scene,[15.8,.14,.51],[0,3.93,-5.2],palette.lightwood,-8);
  box(scene,[15.9,.12,.46],[0,.37,-5.07],palette.lightwood,-8);
  for(let x=-7.7;x<=8;x+=2.56)box(scene,[.16,3.52,.28],[x,2.09,-5.16],palette.trim,-8);
  box(scene,[2.58,2.68,.18],[.0,1.83,-5.18],palette.trim,-8);
  badge(scene,"NIGHT SHIFT",[0,2.23,-5.06],2.22,"#cfe39a",-7);
  box(scene,[1.82,.51,.035],[0,1.58,-5.05],sign(["HYDERABAD","PERSONAL LAB"],"#42534c","#f0dbc2",460,170,44),-7);
  // Central workbench: cream CRT, keyboard, source printout and amber lamp.
  const bench=group([.41,0,-.24],0,-.07,0);
  box(bench,[5.45,.20,2.54],[0,1.27,0],palette.lightwood,0,"projects");
  for(const x of [-2.45,2.45])for(const z of [-1.02,1.02])box(bench,[.19,1.42,.21],[x,.55,z],palette.darkwood,-1,"projects");
  box(bench,[1.73,.12,1.12],[-.55,1.45,-.28],palette.dark,2,"projects");
  box(bench,[.56,.36,.43],[-.55,1.57,-.33],palette.plastic,2,"projects");
  box(bench,[2.19,1.60,1.34],[-.55,2.35,-.48],palette.plastic,2,"projects");
  box(bench,[1.93,1.07,.10],[-.55,2.44,.209],palette.dark,3,"projects");
  const crtIdle=sign(["NIGHTSHIFT.OS","$ open StudyHub","Flutter + Firebase"],"#183b2b","#cbf6a3",480,230,39);
  const crtOpen=sign(["WORKBENCH ONLINE","$ explore build","TERMINAL ACTIVE"],"#183b2b","#e3ffc4",480,230,39);
  const crtScreen=box(bench,[1.71,.88,.025],[-.55,2.44,.271],crtIdle,4,"projects");
  box(bench,[.27,.039,.045],[.19,1.75,.222],palette.green,5,"projects");
  for(let row=0;row<3;row++)box(bench,[.24,.027,.047],[-1.28,1.77+row*.07,.229],palette.dark,5,"projects");
  box(bench,[1.99,.145,.58],[-.42,1.41,.79],palette.plastic,2,"projects");
  for(let r=0;r<3;r++)for(let c=0;c<12;c++)box(bench,[.118,.043,.099],[-1.31+c*.159,1.505,.61+r*.157],palette.keys,3,"projects");
  box(bench,[.61,.043,.085],[-.38,1.507,1.026],palette.keys,3,"projects");
  // Task lamp and printed circuit board are part of the scene, not UI buttons.
  cyl(bench,.29,.33,.105,[1.68,1.42,-.57],palette.orange,2,"projects");
  const lampStem=cyl(bench,.047,.054,1.08,[1.61,1.93,-.57],palette.metal,3,"projects",8);lampStem.rotation.z=-.17;
  const shade=cyl(bench,.17,.37,.38,[1.41,2.55,-.51],palette.orange,3,"projects");shade.rotation.z=-.48;
  const bulb=cyl(bench,.23,.23,.025,[1.33,2.39,-.50],palette.amber,4,"projects");bulb.rotation.z=-.48;
  box(bench,[.92,.032,.52],[1.26,1.393,.58],palette.teal,3,"projects");
  for(let j=0;j<5;j++)box(bench,[.10,.035,.12],[.96+j*.15,1.425,.57],palette.green,4,"projects");
  badge(bench,"WORKBENCH",[.17,1.17,1.29],1.55,"#e1e9a3",4,"projects");
  anchor("projects",[.34,3.11,.14]);
  // Writing station: slatted bookshelves, hand-bound notes and a chessboard.
  const shelves=group([-4.92,0,-1.61],0,.10,0);
  for(let y=.24;y<3.30;y+=.97)box(shelves,[2.43,.11,1.0],[0,y,0],palette.lightwood,1,"writing");
  box(shelves,[2.47,3.11,.075],[0,1.7,-.48],palette.darkwood,0,"writing");
  for(const x of [-1.17,1.17])box(shelves,[.13,3.28,1.04],[x,1.67,0],palette.timber,2,"writing");
  const books=[palette.orange,palette.paper,palette.teal,palette.maroon,palette.plastic];
  for(let shelf=0;shelf<3;shelf++)for(let i=0;i<7;i++){
    const h=.41+rnd()*.35,x=-.98+i*.254,z=-.04+(rnd()-.5)*.12,w=.16+rnd()*.065;
    box(shelves,[w,h,.65],[x,.3+shelf*.97+h*.5,z],books[(i+shelf*2)%books.length],3,"writing");
    if(i%2===0)box(shelves,[w*.72,.035,.011],[x,.37+shelf*.97,z+.331],palette.paper,4,"writing");
  }
  badge(shelves,"FIELD NOTES",[0,3.31,.51],1.80,"#efbc85",4,"writing");
  const volume=box(shelves,[.69,.041,.77],[.45,3.30,0],palette.maroon,4,"writing");volume.rotation.y=.25;
  anchor("writing",[-5.05,3.92,-1.28]);
  const stool=group([-3.67,0,1.55],0,-.11,0);
  box(stool,[1.37,.13,1.30],[0,.68,0],palette.timber,1,"writing");
  for(const x of [-.51,.51])for(const z of [-.50,.50])box(stool,[.10,.78,.12],[x,.30,z],palette.darkwood,0,"writing");
  const chess=(()=>{const c=document.createElement("canvas");c.width=c.height=192;const g=c.getContext("2d");for(let x=0;x<8;x++)for(let y=0;y<8;y++){g.fillStyle=(x+y)%2===0?"#ddcaa0":"#5b7969";g.fillRect(x*24,y*24,24,24);}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return new T.MeshBasicMaterial({map:t})})();
  const board=box(stool,[1.12,1.12,.035],[0,.771,0],chess,2,"writing");board.rotation.x=-Math.PI/2;
  for(let i=0;i<6;i++)for(const z of [-.37,.37]){
    cyl(stool,.051,.063,.126,[-.35+i*.136,.85,z],z>0?palette.keys:palette.dark,3,"writing",6);
  }
  // Radio console: physical contact point with a tuning display and antenna.
  const radio=group([4.80,0,2.10],0,.26,0);
  box(radio,[2.37,.145,1.58],[0,.87,0],palette.timber,0,"contact");
  for(const x of [-.99,.99])for(const z of [-.60,.60])box(radio,[.12,.97,.12],[x,.36,z],palette.darkwood,-1,"contact");
  box(radio,[1.81,.82,.72],[0,1.36,-.06],palette.darkorange,2,"contact");
  box(radio,[1.69,.68,.047],[0,1.36,.318],palette.black,3,"contact");
  box(radio,[.94,.25,.022],[-.28,1.53,.349],sign(["CONTACT"],"#213938","#a9dfda",420,120,64),4,"contact");
  for(const x of [-.62,-.41,-.20,.01])box(radio,[.10,.075,.025],[x,1.19,.353],palette.metal,4,"contact");
  const knob=cyl(radio,.14,.14,.073,[.53,1.37,.38],palette.plastic,4,"contact");knob.rotation.x=Math.PI/2;
  const antenna=cyl(radio,.024,.041,1.42,[.53,2.29,-.17],palette.plastic,3,"contact",6);antenna.rotation.z=-.43;
  cyl(radio,.053,.053,.08,[.83,2.91,-.17],palette.ice,4,"contact",6);
  anchor("contact",[14.25,3.24,2.38]);
  // Local AI terminal: a compact, side-facing reply kiosk with illuminated
  // status cap, inset display, shelf and raised physical keyboard.
  const terminal=group([-5.72,0,5.49],0,Math.PI/2,0);
  const shell=m(0x444763), rim=m(0x9c9cba), glow=flat(0xcac0ff);
  box(terminal,[1.42,.13,1.26],[0,-.062,0],palette.slab,0,"chat");
  box(terminal,[.96,1.17,.72],[0,.51,-.12],shell,1,"chat");
  box(terminal,[.67,.58,.04],[0,.52,.255],palette.dark,2,"chat");
  for(const y of [.41,.51,.61])box(terminal,[.42,.029,.016],[0,y,.279],rim,3,"chat");
  box(terminal,[1.35,.13,1.07],[0,1.14,.04],rim,2,"chat");
  box(terminal,[1.28,1.03,.62],[0,1.71,-.14],shell,2,"chat");
  box(terminal,[1.14,.81,.065],[0,1.72,.193],palette.black,3,"chat");
  box(terminal,[.99,.65,.025],[0,1.72,.238],sign(["ASK  >","■■■■   ...","   ■■■■■ OK"],"#27213f","#ded5ff",340,227,45),4,"chat");
  box(terminal,[.76,.08,.26],[0,1.235,.37],palette.dark,3,"chat");
  for(let row=0;row<2;row++)for(let column=0;column<6;column++)
    box(terminal,[.074,.026,.065],[-.267+column*.107,1.288,.286+row*.091],palette.keys,4,"chat");
  box(terminal,[1.39,.102,.74],[0,2.26,-.13],glow,3,"chat");
  box(terminal,[1.39,.32,.086],[0,2.45,.225],sign(["AI TERMINAL"],"#332551","#eee2ff",460,110,59),4,"chat");
  const rear=box(terminal,[1.28,.29,.057],[0,2.43,-.485],sign(["AI TERMINAL"],"#332551","#eee2ff",460,110,59),4,"chat");
  rear.rotation.y=Math.PI;
  cyl(terminal,.052,.052,.068,[.51,1.34,.338],glow,4,"chat",8);
  anchor("chat",[-5.42,2.86,5.49]);
  // Plants, floor stripes, recorder cassettes and pipes fill out the silhouette.
  const foliage=m(0x63894e);
  for(const [x,z,s] of [[-6.8,1.43,1],[6.55,-2.75,1.26],[2.8,-3.5,.73]]){
    const plant=group([x,0,z]);plant.scale.setScalar(s);
    cyl(plant,.32,.23,.51,[0,.10,0],palette.pot,1,undefined,9);
    cyl(plant,.316,.31,.055,[0,.37,0],palette.darkwood,2,undefined,9);
    for(let i=0;i<5;i++){
      const theta=i*1.257,height=.6+rnd()*.42;
      const stem=cyl(plant,.017,.022,height,[Math.sin(theta)*.075,.39+height/2,Math.cos(theta)*.075],palette.leaf,3,undefined,5);
      stem.rotation.z=Math.sin(theta)*.29;stem.rotation.x=Math.cos(theta)*.29;
      const leaf=mesh(plant,new T.SphereGeometry(.15,7,4),[Math.sin(theta)*.23,.33+height,Math.cos(theta)*.23],foliage,4);
      leaf.scale.set(.72,1.65,.97);leaf.rotation.z=-Math.sin(theta)*.61;
    }
  }
  for(const z of [4.35,4.51,4.67])for(let x=-7.1;x<7.2;x+=.61)box(scene,[.54,.014,.027],[x,-.146,z],palette.dust,-9);
  const rack=group([5.25,0,-3.54]);
  for(let i=0;i<3;i++){box(rack,[1.32,.19,.75],[0,.19+i*.23,0],i===1?palette.teal:palette.dust,1);box(rack,[.77,.043,.018],[0,.20+i*.23,.384],palette.ice,2);}
  const circle=mesh(scene,new T.RingGeometry(.59,.62,24),[-.45,-.137,2.93],flat(0x8a9c81),-8);circle.rotation.x=-Math.PI/2;
  box(scene,[.22,.022,.57],[-.45,-.136,2.93],palette.dust,-8);
  box(scene,[.57,.022,.22],[-.45,-.136,2.93],palette.dust,-8);

  function populateYard({scene, group}){
    const props={T,scene,box,cyl,mesh,group,m,flat};
    const jobs=Object.keys(SOCIAL).map(id=>placeSocial(props,id));
    return (now,motion)=>{if(motion)for(const animate of jobs)animate(now);};
  }
  const district=addDistrict({T,scene,box,cyl,mesh,group,m,flat,palette,badge,sign,anchor,
    software:false,lowDetail,lazy:true,socialSign:()=>{},populateYard});
  // The welcome flyover shows every roof and connecting road without creating
  // distant props, textures or lights. Local gameplay still streams full detail.
  const overview=new T.Group();
  const overviewOwners=[null,"west","east","west","east","yard","yard","garage","garage",
    "radio","radio","east-connector","east-connector","field","field","west-connector",
    "race","skyway","skyway","maker-entry","pocket","maker-span","chess","maker-return","shore","shore"];
  const slabPaint=m(0x365750), lanePaint=m(0x455553), stopPaint=flat(0xd3ec9d);
  const northPaint=m(0x424f66), eastPaint=m(0x3b6062), trimPaint=flat(0x80a297);
  const footprint=DRIVE_FLOORS.map(([l,r,n,s],i)=>{
    if(!overviewOwners[i])return null;
    const span=Math.min(r-l,s-n)<6;
    const x=(l+r)/2,z=(n+s)/2;
    const layer=new T.Group();overview.add(layer);
    box(layer,[r-l,.62,s-n],[x,-.49,z],span?lanePaint:z< -20?northPaint:x>17?eastPaint:slabPaint,-10);
    if(span){
      const alongZ=s-n>r-l;
      box(layer,alongZ?[.10,.02,s-n-.2]:[r-l-.2,.02,.10],[x,-.163,z],trimPaint,-9);
    }else{
      box(layer,[r-l-.36,.06,.10],[x,-.153,s-.20],trimPaint,-9);
      box(layer,[.10,.06,s-n-.44],[l+.20,-.153,z],trimPaint,-9);
      if(overviewOwners[i]==="shore")return layer;
      const w=Math.min(r-l-1.4,5);
      box(layer,[w,.92,2.8],[x-.7,.27,n+2.6],palette.metal,1);
      box(layer,[w*.92,.13,2.7],[x-.7,.79,n+2.6],trimPaint,2);
      box(layer,[1.05,.56,1.05],[r-1.35,.09,z+.64],palette.dark,1);
    }
    return layer;
  });
  const stopDots=STATIONS.map(stop=>mesh(overview,new T.SphereGeometry(.51,8,6),
    [stop.x,.13,stop.z],stopPaint,-3));
  const previewAnchors=Object.fromEntries(STATIONS.map(stop=>[stop.id,new T.Vector3(stop.x,.35,stop.z)]));
  const overviewLook=new T.Vector3(-1,1,-9);
  const extents=[];
  for(const x of [-40,42])for(const y of [-1,6])for(const z of [-46,29]){
    extents.push([x-overviewLook.x,y-overviewLook.y,z-overviewLook.z]);
  }
  function fitOverview(az,el,aspect,compact){
    const sa=Math.sin(az),ca=Math.cos(az),se=Math.sin(el),ce=Math.cos(el);
    const lx=compact?.9:.61, ly=compact?.52:.72;
    const f=1/Math.tan(cam.fov*Math.PI/360);
    let distance=0;
    for(const [x,y,z] of extents){
      const horizontal=x*ca-z*sa, along=x*sa+z*ca;
      const vertical=y*ce-along*se, depth=y*se+along*ce;
      distance=Math.max(distance,depth+Math.max(Math.abs(horizontal)*f/(aspect*lx),Math.abs(vertical)*f/ly));
    }
    return distance;
  }
  // Compact rooftop service truck. Art never alters the validated collision map.
  const cart=group([START.x,0,START.z]), lamps=[], brakeLamps=[], wheels=[];
  const body=new T.Group();cart.add(body);
  const truckPaint=m(0xea8b44,{roughness:.60}), upper=m(0xffb15e,{roughness:.60});
  const steel=m(0xb7c7c4,{metalness:.23}), rubber=m(0x171f27);
  const glass=m(0x315b67,{roughness:.46}), chassis=m(0x293842), bed=m(0x3a3e42);
  const lampOff=flat(0x776a49), redIdle=flat(0xbc5043), redBrake=flat(0xff5637);
  const shadow=mesh(cart,new T.CircleGeometry(.57,16),[0,-.151,.01],
    new T.MeshBasicMaterial({color:0x101a1e,transparent:true,opacity:.45,depthWrite:false}),-7);
  shadow.rotation.x=-Math.PI/2;shadow.scale.y=1.55;
  box(body,[.82,.14,1.32],[0,.142,.03],chassis,4);
  box(body,[.84,.17,1.37],[0,.253,.022],truckPaint,4);
  box(body,[.79,.105,.36],[0,.387,-.443],upper,5);
  box(body,[.68,.34,.48],[0,.472,-.075],truckPaint,5);
  box(body,[.72,.045,.51],[0,.663,-.07],upper,6);
  box(body,[.595,.19,.025],[0,.522,-.323],glass,6).rotation.x=-.12;
  box(body,[.54,.15,.025],[0,.534,.171],glass,6);
  for(const side of [-1,1]){
    const x=side*.368;
    box(body,[.026,.169,.34],[side*.344,.529,-.086],glass,6);
    box(body,[.025,.018,.106],[side*.345,.413,.008],steel,6);
    box(body,[.11,.18,.495],[x,.362,.438],truckPaint,5);
    box(body,[.11,.026,.50],[x,.464,.438],upper,6);
    box(body,[.048,.042,.24],[side*.425,.199,.038],steel,6);
    for(const z of [-.414,.46])box(body,[.124,.068,.375],[side*.374,.295,z],chassis,5);
    lamps.push(box(body,[.138,.075,.026],[side*.288,.328,-.638],palette.amber,6));
    brakeLamps.push(box(body,[.108,.095,.028],[side*.333,.356,.727],redIdle,6));
    const wheel=new T.Group(), axle=new T.Group();cart.add(wheel);
    wheel.position.set(side*.385,.039,-.414);wheel.add(axle);
    const rear=new T.Group(), rearAxle=new T.Group();cart.add(rear);
    rear.position.set(side*.385,.039,.46);rear.add(rearAxle);
    for(const [pivot,spin,front] of [[wheel,axle,true],[rear,rearAxle,false]]){
      cyl(spin,.197,.197,.148,[0,0,0],rubber,4,undefined,12).rotation.z=Math.PI/2;
      cyl(spin,.103,.103,.155,[0,0,0],steel,5,undefined,9).rotation.z=Math.PI/2;
      cyl(spin,.037,.037,.161,[0,0,0],chassis,6,undefined,7).rotation.z=Math.PI/2;
      wheels.push({pivot,spin,front});
    }
  }
  box(body,[.6,.048,.49],[0,.305,.43],bed,5);
  for(const x of [-.21,-.105,0,.105,.21])box(body,[.021,.008,.43],[x,.331,.427],chassis,6);
  box(body,[.67,.17,.042],[0,.368,.697],truckPaint,5);
  box(body,[.455,.076,.023],[0,.321,-.636],rubber,6);
  box(body,[.41,.013,.024],[0,.323,-.65],steel,6);
  box(body,[.85,.065,.087],[0,.203,-.66],steel,6);
  box(body,[.85,.064,.081],[0,.206,.727],steel,6);
  box(body,[.194,.083,.026],[0,.304,.726],flat(0xf6e7c4),6);
  box(body,[.26,.028,.057],[0,.687,-.075],chassis,6);
  box(body,[.18,.025,.033],[0,.712,-.075],flat(0xedb86d),6);
  // On a hard crash swap in a damaged model, not a recolor of the working
  // truck. The intact truck remains available for a clean manual recovery.
  const wreck=group([0,0,0]);wreck.visible=false;
  const burntPaint=m(0xa65d3a), tornSteel=m(0x9a9b8d);
  const crackedGlass=m(0x729391), scorch=flat(0x352925);
  const crushed=new T.Group();wreck.add(crushed);
  box(crushed,[.82,.12,1.13],[0,.07,.07],chassis,2);
  box(crushed,[.82,.17,.70],[-.04,.17,.30],burntPaint,3).rotation.z=.12;
  box(crushed,[.74,.13,.51],[.01,.19,-.32],truckPaint,3).rotation.set(.23,-.24,-.18);
  box(crushed,[.58,.28,.40],[.07,.34,-.055],burntPaint,4).rotation.set(-.20,.13,-.18);
  box(crushed,[.62,.063,.41],[.11,.49,-.16],upper,5).rotation.set(-.26,.22,-.30);
  box(crushed,[.53,.15,.026],[.09,.392,-.252],crackedGlass,5).rotation.set(-.26,.13,-.17);
  box(crushed,[.024,.14,.008],[.09,.389,-.276],scorch,6).rotation.z=.64;
  box(crushed,[.018,.09,.008],[.16,.413,-.268],scorch,6).rotation.z=-.72;
  box(crushed,[.54,.035,.41],[-.01,.215,.42],scorch,4);
  box(crushed,[.67,.12,.047],[.02,.237,.62],burntPaint,4).rotation.z=.33;
  for(const [x,z,tilt] of [[-.38,.48,-.15],[.39,.48,.24],[-.40,-.37,-.50]]){
    const tire=cyl(crushed,.187,.187,.141,[x,.018,z],rubber,4,undefined,10);
    tire.rotation.set(.23,0,Math.PI/2+tilt);
  }
  const debris=[
    {bit:cyl(wreck,.185,.185,.144,[0,0,0],rubber,5,undefined,10), x:.79,z:.37,y:.014,roll:.43},
    {bit:box(wreck,[.56,.053,.37],[0,0,0],upper,4), x:-.59,z:.24,y:-.091,roll:-.13},
    {bit:box(wreck,[.57,.074,.068],[0,0,0],tornSteel,4),x:.52,z:.87,y:-.085,roll:.24},
    {bit:box(wreck,[.16,.04,.13],[0,0,0],crackedGlass,4),x:-.46,z:1.01,y:-.107,roll:.21}
  ];
  function poseWreck(t){
    const spread=1-(1-t)**3, arc=Math.sin(Math.PI*t);
    crushed.rotation.set(-.12+.11*arc,0,-.20+.36*arc);
    crushed.position.set(0,.03+.19*arc,.12+.16*arc);
    for(const [i,part] of debris.entries()){
      part.bit.position.set(part.x*spread,part.y+.16*(1-t)+arc*(.26+.04*i),part.z*spread);
      part.bit.rotation.set(.1+arc*(2+i*.2),i*1.37+t*.38,part.roll+.68*arc);
    }
  }
  // Two compact blue jets reveal when the pickup has extra thrust.
  const jets=new T.Group();jets.visible=false;cart.add(jets);
  const jetHot=flat(0xc1f7ff),jetBlue=flat(0x38b8ff);
  for(const x of [-.29,.29]){
    const outer=cyl(jets,.014,.104,.63,[x,.20,1.04],jetBlue,7,undefined,7);
    outer.rotation.x=Math.PI/2;
    const core=cyl(jets,.009,.059,.39,[x,.20,.94],jetHot,8,undefined,7);
    core.rotation.x=Math.PI/2;
  }
  const crateFace=m(0x986345),crateStripe=flat(0xffd48f),crateShade=m(0x694f3a);
  const looseProps=NITRO_PROPS.map((prop,index)=>{
    const standing=group([prop.x,-.145,prop.z],0,.08+index*.23,0);
    box(standing,[.67,.55,.55],[0,.275,0],crateFace,1);
    for(const x of [-.22,.22]){
      box(standing,[.067,.55,.028],[x,.272,.277],crateStripe,2);
      box(standing,[.067,.018,.56],[x,.55,0],crateStripe,2);
    }
    box(standing,[.72,.06,.60],[0,.028,0],crateShade,3);
    const chips=Array.from({length:lowDetail?3:5},(_,i)=>{
      const bit=box(scene,[.16,.085,.18],[prop.x,.1,prop.z],i%2?crateFace:crateStripe,2);
      bit.visible=false;return bit;
    });
    return {...prop,standing,chips,brokenAt:null};
  });
  // The painted start lane is on existing collision geometry and stays legible with lamps off.
  const laneInk=flat(0xd5be81);
  for(let i=0;i<5;i++)box(scene,[.096,.009,.23],[-.4,-.152,4.85-i*.31],laneInk,-7);
  function glowTexture(color){
    const c=document.createElement("canvas");c.width=c.height=96;
    const ctx=c.getContext("2d"), g=ctx.createRadialGradient(48,48,1,48,48,48);
    g.addColorStop(0,color);g.addColorStop(.45,color.slice(0,7)+"58");g.addColorStop(1,color.slice(0,7)+"00");
    ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
    const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;return texture;
  }
  const orangeGlow=glowTexture("#ffc47182"), greenGlow=glowTexture("#80dba66d");
  function pool(x,z,r,texture){
    const mat=new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.8,depthWrite:false});
    const shape=mesh(scene,new T.PlaneGeometry(r,r),[x,-.147,z],mat,-7);shape.rotation.x=-Math.PI/2;return mat;
  }
  const pools=[pool(1.78,.46,4.16,orangeGlow),pool(-4.91,.13,3.5,greenGlow),pool(14.72,2.0,4.0,greenGlow),pool(-14.7,1.25,4.9,orangeGlow)];
  const lantern=new T.PointLight(0xffad65,15,8,2);lantern.position.set(1.93,2.02,-.41);scene.add(lantern);
  const crtLight=new T.PointLight(0x8be5aa,8.0,5.8,2);crtLight.position.set(-.2,2.51,.34);scene.add(crtLight);
  const receiverLight=new T.PointLight(0x71d7c7,10.5,7,2);receiverLight.position.set(14.6,2,1.25);if(!lowDetail)scene.add(receiverLight);
  const cartLight=new T.PointLight(0xffc480,5.5,3.4,2);cartLight.position.set(0,.23,-.57);if(!lowDetail)cart.add(cartLight);
  const beamStyle=new T.MeshBasicMaterial({map:orangeGlow,transparent:true,opacity:.66,depthWrite:false});
  const beam=mesh(cart,new T.PlaneGeometry(1.75,3.5),[0,-.143,-2.02],beamStyle,-7);beam.rotation.x=-Math.PI/2;
  beam.visible=false;
  let lampsOn=true;
  try{lampsOn=localStorage.getItem("night-shift-lamps")!=="off";}catch{}
  const lampButton=document.createElement("button");lampButton.type="button";lampButton.id="headlights";lampButton.className="utility";
  document.querySelector("#drive-extra").prepend(lampButton);
  function setLamps(on){
    lampsOn=on;lampButton.textContent=on?"Lights on":"Lights off";
    lampButton.setAttribute("aria-pressed",String(on));
    for(const lamp of lamps)lamp.material=on?palette.amber:lampOff;
    cartLight.visible=on;beam.visible=on&&roaming&&!crash;
    world.dataset.headlights=on?"on":"off";
    try{localStorage.setItem("night-shift-lamps",on?"on":"off");}catch{}
  }
  lampButton.title="Toggle the pickup headlights (L)";
  lampButton.addEventListener("click",()=>{setLamps(!lampsOn);schedule();});
  const beacon=group([-.42,.10,2.93]);
  const led=cyl(beacon,.05,.09,.07,[0,.08,0],palette.green,5,undefined,8);
  const rings=new T.Group();scene.add(rings);rings.position.set(START.x,-.144,START.z);
  const markerRing=mesh(rings,new T.RingGeometry(.37,.40,20),[0,.01,0],flat(0xcae88f),-6);markerRing.rotation.x=-Math.PI/2;

  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const profiles={
    home:{az:.14,el:.86,dist:73,look:[-2,1,-12]},
    projects:{az:.42,el:.33,dist:17.6,look:[2.9,1.47,-.54]},
    writing:{az:.46,el:.36,dist:17.7,look:[-2.05,1.58,-1.93]},
    about:{az:.53,el:.40,dist:18.8,look:[-12.55,1.07,.75]},
    contact:{az:.49,el:.38,dist:17.8,look:[17.08,1.22,1.19]},
    links:{az:.18,el:.42,dist:25.5,look:[1.7,1.65,15.8]},
    garage:{az:.44,el:.40,dist:21.3,look:[19.1,1.8,-14.5]},
    radio:{az:.46,el:.37,dist:22.6,look:[31.1,1.9,-.15]},
    field:{az:.34,el:.38,dist:24,look:[-30.2,1.6,-2.2]},
    lookout:{az:.19,el:.42,dist:31,look:[-24,1.9,-29.4]},
    pocket:{az:.05,el:.39,dist:23,look:[5.2,1.65,-38.6]},
    chess:{az:.12,el:.39,dist:23,look:[29.1,1.65,-38.6]},
    chat:{az:1.22,el:.42,dist:13.5,look:[-3.43,1.32,4.85]},
    journey:{az:.49,el:.40,dist:17.6,look:[-12.6,1.2,-3.4]}
  };
  const current={az:.65,el:.49,dist:40.5,look:new T.Vector3()},goal={az:0,el:0,dist:0,look:new T.Vector3()};
  let station=document.body.dataset.station||"home", sizeW=0,sizeH=0, frame=0, firstFrame=true, moved=false, drag=null;
  let drivingSound=0,cartYaw=0,steer=0,race,returnToDrive=false;
  let hoverPoint=null,hoverFrame=0;
  let roaming=false, motion=!reduced.matches, ticks=0, lastTick=0, lastPaint=0, tourNumber=-1, wheelSum=0, wheelAt=0;
  const pos={...START}, velocity={x:0,z:0},driveSpeed=8.7;
  const pointerActions=new Map(),keyboardActions=new Map(),nitro=createNitro();
  let crash=null,propTimer;
  world.dataset.nitro="ready";
  world.dataset.cartState="driving";
  world.dataset.brokenProps="0";
  world.dataset.cartSpeed="0";
  const projected=new T.Vector3(),ray=new T.Raycaster(),cursor=new T.Vector2();
  let guide=null,guideLoad=null,pendingRoute=0;
  const routeSubmit=document.querySelector("#route-picker button[type=submit]");
  function cancelPendingRoute(){
    pendingRoute++;
    routeSubmit.disabled=false;
  }
  const extra=document.querySelector("#drive-extra"), extraToggle=document.querySelector("#drive-options");
  const cameraPresets={
    high:{name:"High",el:1.02,wide:18.5,portrait:24.75,portraitFov:60,lead:1.40},
    middle:{name:"Middle",el:.80,wide:15,portrait:19.125,portraitFov:54.5,lead:1.30},
    close:{name:"Close",el:.57,wide:11.5,portrait:13.5,portraitFov:49,lead:1.20}
  };
  const cameraOrder=Object.keys(cameraPresets);
  let cameraMode="middle";
  const cameraLabel=document.createElement("label");
  cameraLabel.className="camera-choice";
  cameraLabel.textContent="View";
  const cameraSelect=document.createElement("select");
  cameraSelect.id="drive-camera";
  cameraSelect.setAttribute("aria-label","Camera view");
  cameraSelect.title="Choose a driving camera (C cycles views)";
  for(const key of cameraOrder)cameraSelect.add(new Option(cameraPresets[key].name,key));
  cameraLabel.append(cameraSelect);extra.prepend(cameraLabel);
  cameraSelect.value=cameraMode;world.dataset.camera=cameraMode;
  function selectCamera(mode){
    if(!Object.hasOwn(cameraPresets,mode))return;
    cameraMode=mode;cameraSelect.value=mode;world.dataset.camera=mode;
    goal.el=cameraPresets[mode].el;
    setDriveCamera();
    if(reduced.matches){
      current.el=goal.el;current.dist=goal.dist;current.look.copy(goal.look);
    }
    if(roaming){render();schedule();}
  }
  cameraSelect.addEventListener("change",()=>{
    selectCamera(cameraSelect.value);
    if(smallScreen.matches&&extra.dataset.open==="true"){closeExtra();extraToggle.focus({preventScroll:true});}
  });

  function closeExtra(){extra.dataset.open="false";extraToggle.setAttribute("aria-expanded","false");}
  function setRoaming(value){
    if(value&&!roaming)goal.el=cameraPresets[cameraMode].el;
    roaming=value;document.body.dataset.roaming=String(roaming);beam.visible=lampsOn&&roaming&&!crash;
    if(!value)closeExtra();
  }
  function startDrive(){
    goal.az=0;goal.el=cameraPresets[cameraMode].el;setRoaming(true);setDriveCamera();
    current.az=goal.az;current.el=goal.el;current.dist=goal.dist;current.look.copy(goal.look);
    updateNearest();render();schedule();
  }
  window.addEventListener("nightshift:start-drive",startDrive);
  function hideDrive(){
    clearInput();guide?.cancel();race?.cancel();returnToDrive=false;setMap(false);setRoaming(false);
    clearTimeout(idleTimer);
  }
  window.addEventListener("nightshift:viewchange",event=>{
    if (event.detail.homeView==="portfolio" || document.body.dataset.driveRequested==="false") hideDrive();
  });
  window.addEventListener("nightshift:renderer-failed",hideDrive);
  extraToggle.addEventListener("click",()=>{
    const open=extra.dataset.open!=="true";extra.dataset.open=String(open);
    extraToggle.setAttribute("aria-expanded",String(open));
  });
  extra.addEventListener("click",e=>{
    if(e.target.closest("button")){closeExtra();if(smallScreen.matches&&e.target.id!=="route-picker-open")extraToggle.focus({preventScroll:true});}
  });
  function setDriveCamera(){
    const width=sizeW||innerWidth,height=sizeH||innerHeight;
    const portrait=width/height<.82;
    const preset=cameraPresets[cameraMode];
    goal.dist=portrait?preset.portrait:preset.wide;
    // Look a little ahead and keep the pickup above the thumb controls.
    const lead=preset.lead;
    goal.look.set(pos.x-Math.sin(goal.az)*lead+velocity.x*.10,
      portrait?-.59:-.29,pos.z-Math.cos(goal.az)*lead+velocity.z*.10);
  }
  function choose(name,immediate=false) {
    station=profiles[name]?name:"home";
    crtScreen.material=station==="projects"?crtOpen:crtIdle;
    setRoaming(false);
    const profile=profiles[station], narrow=innerWidth<=760;
    goal.az=profile.az;goal.el=profile.el;goal.dist=profile.dist;
    goal.look.set(...profile.look);
    if(narrow){
      goal.look.x=station==="home"?0:profile.look[0]-2.75;
      goal.look.y=station==="home"?-3.3:profile.look[1];
      goal.look.z=station==="home"?.60:profile.look[2];
      goal.dist=station==="home"?(innerHeight>700?41.5:36):profile.dist+2;
    }
    if(immediate||reduced.matches||(lowDetail&&current.look.distanceTo(goal.look)>14)){current.az=goal.az;current.el=goal.el;current.dist=goal.dist;current.look.copy(goal.look);}
    updateNearest();schedule();
  }
  const ownsLayer={about:"west",contact:"east",links:"yard",garage:"garage",radio:"radio",field:"field",lookout:"race",pocket:"pocket",chess:"chess"};
  function render(moving=Math.hypot(velocity.x,velocity.z)>=.12){
    if(document.body.hasAttribute("data-engine-unavailable")) return;
    const center=station==="home"?(roaming||race?.active()?pos:START):goal.look;
    const anchorPoint=lowDetail&&station!=="home"?goal.look:current.look;
    if(updateLocality(district,center,anchorPoint,{radius:lowDetail?7.3:12,margin:4})||!world.dataset.activeDistricts){
      const layers=[...district.layers.values()];
      world.dataset.activeDistricts=layers.filter(layer=>layer.active).map(layer=>layer.id).join(" ");
      world.dataset.builtDistricts=layers.filter(layer=>layer.root).length;
    }
    const paintAt=performance.now(),height=sizeH||innerHeight,width=sizeW||innerWidth;
    const aspect=width/height, compact=width<=760, wideView=station==="home"&&!roaming&&!race?.active()&&!returnToDrive;
    // Keep distant roads and rooftops continuous with cheap silhouettes. Only
    // the nearby district's real props, signs and lights are activated.
    if(wideView||roaming){
      if(!overview.parent)scene.add(overview);
      for(let i=0;i<footprint.length;i++)if(footprint[i]){
        const owner=overviewOwners[i];
        footprint[i].visible=owner==="shore"?!shore:!district.layers.get(owner)?.active;
      }
      for(let i=0;i<stopDots.length;i++){
        const owner=ownsLayer[STATIONS[i].id];
        stopDots[i].visible=Boolean(owner&&!district.layers.get(owner)?.active);
      }
    }else if(overview.parent)scene.remove(overview);
    const fov=roaming?(aspect<.82?cameraPresets[cameraMode].portraitFov:compact?49:46):38;
    if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix();}
    if(wideView){
      if(!cam.view?.enabled||cam.view.fullWidth!==width||cam.view.fullHeight!==height){
        cam.far=620;cam.setViewOffset(width,height,compact?0:-.15*width,compact?.14*height:0,width,height);
      }
      const d=fitOverview(current.az,current.el,aspect,compact);
      const horizontal=Math.cos(current.el)*d;
      cam.position.set(overviewLook.x+Math.sin(current.az)*horizontal,overviewLook.y+Math.sin(current.el)*d,overviewLook.z+Math.cos(current.az)*horizontal);
      cam.lookAt(overviewLook);
      if(scene.fog)scene.fog.density=.36/d;
    }else{
      if(cam.view?.enabled){cam.far=170;cam.clearViewOffset();}
      if(cam.aspect!==aspect){cam.aspect=aspect;cam.updateProjectionMatrix();}
      const horizontal=Math.cos(current.el)*current.dist;
      cam.position.set(current.look.x+Math.sin(current.az)*horizontal,current.look.y+Math.sin(current.el)*current.dist,current.look.z+Math.cos(current.az)*horizontal);
      cam.lookAt(current.look);
      if(scene.fog)scene.fog.density=roaming?.011:lowDetail?.025:.014;
    }
    cam.updateMatrixWorld();
    const cityFocus=roaming?pos:current.look;
    cityscape?.update(cityFocus.x,cityFocus.z,{overview:wideView,motion:motion&&!reduced.matches,now:paintAt});
    const overviewMode=wideView?"full":"local";
    if(world.dataset.overview!==overviewMode)world.dataset.overview=overviewMode;
    guide?.update(pos,current.az);
    display.render(scene,cam);
    const changed=resolution.sample(performance.now()-paintAt,moving);
    if(changed){
      display.setPixelRatio(resolution.scale);display.setSize(width,height,false);
      world.dataset.renderScale=resolution.scale.toFixed(2);
      // Changing the backing size clears it. Repaint even if idle.
      display.render(scene,cam);
    }
    const labels=[];const closest=height&&width<=760&&roaming?(nearestStation(pos,4.2)?.id||""):null;
    for(const link of markers){
      const id=link.dataset.marker;
      const layer=ownsLayer[id], isNear=!layer||district.layers.get(layer)?.active;
      const previewLabel=wideView&&!compact&&!isNear;
      const set=previewLabel?previewAnchors[id]:anchors[id];
      if(!set||(!isNear&&!previewLabel)||(width<=760&&(roaming?closest!==id:!["projects","writing","chat"].includes(id)))){
        if(!link.hidden)link.hidden=true;
        continue;
      }
      projected.copy(set).project(cam);
      const x=(projected.x*.5+.5)*width,y=(.5-projected.y*.5)*height;
      const narrow=width<=760,pad=narrow?58:74;
      const labelTop=width<=345&&height>width?235:73;
      const shown=x>(narrow?-22:pad)&&x<width+(narrow?22:-pad)&&y>labelTop&&y<height-(narrow?roaming?125:190:47)&&projected.z<1;
      if(link.hidden===shown)link.hidden=!shown;
      if(shown)labels.push({link,x:T.MathUtils.clamp(x,pad,width-pad),y});
    }
    for(let i=0;i<labels.length;i++){
      const label=labels[i];
      for(let j=0;j<i;j++)if(Math.abs(label.x-labels[j].x)<115&&Math.abs(label.y-labels[j].y)<30)label.y=labels[j].y+34;
      label.link.style.left=label.x+"px";label.link.style.top=label.y+"px";
    }
    if(!document.body.classList.contains("world-ready")){
      document.body.classList.add("world-ready");status.textContent="3D world ready. Move with WASD, arrow keys, or the touch controls.";
    }
  }
  function schedule(){
    if(!frame&&!document.hidden&&!document.body.hasAttribute("data-engine-unavailable")&&
       (roaming||document.body.dataset.driveRequested==="true"||!document.body.classList.contains("world-ready")))frame=requestAnimationFrame(tick);
  }
  function effectiveActions(){return new Set([...keyboardActions.values(),...pointerActions.values()]);}
  function syncNitro(active){
    const label=active?"active":"ready";
    if(world.dataset.nitro===label)return;
    world.dataset.nitro=label;jets.visible=active;
    schedule();
  }
  // A slow frame can delay delivery of one tap more than the next.
  function pressDrive(id,kind,action,pressedAt){
    if(action==="back"){nitro.cancel();syncNitro(false);}
    if(action!=="forward" || crash || race?.active() || effectiveActions().has("forward"))return;
    if(!nitro.press(id,kind,pressedAt))return;
    syncNitro(true);
    status.textContent="Nitro engaged.";
    window.dispatchEvent(new Event("nitroboost"));
  }
  function clearInput(){
    keyboardActions.clear();pointerActions.clear();velocity.x=velocity.z=0;
    nitro.cancel();syncNitro(false);world.dataset.cartSpeed="0";
    if(drivingSound){drivingSound=0;window.dispatchEvent(new CustomEvent("cartmotion",{detail:0}));}
    for(const button of pad)delete button.dataset.held;
    drag=null;hoverPoint=null;surface.style.cursor="grab";
  }
  function solidCrate(x,z){
    return looseProps.some(prop=>prop.brokenAt===null&&hitsLooseProp(prop,x,z,.43));
  }
  function breakProps(x,z,now){
    for(const prop of looseProps){
      if(prop.brokenAt!==null||!hitsLooseProp(prop,x,z))continue;
      prop.brokenAt=now;prop.standing.visible=false;
      world.dataset.brokenProps=String(looseProps.filter(prop=>prop.brokenAt!==null).length);
      window.dispatchEvent(new Event("cratebreak"));
    }
  }
  function updateProps(now){
    let changed=false,animating=false,next=Infinity;
    for(const prop of looseProps){
      if(prop.brokenAt===null)continue;
      const age=now-prop.brokenAt;
      if(!reduced.matches&&age<490){
        const t=age/490;
        for(const [i,bit] of prop.chips.entries()){
          const angle=i*2.4, spread=t*(.9+.13*i);
          bit.visible=true;
          bit.position.set(prop.x+Math.cos(angle)*spread,.14+.58*Math.sin(Math.PI*t),prop.z+Math.sin(angle)*spread);
          bit.rotation.set(t*4.8,angle,t*5);bit.scale.setScalar(1-.7*t);
        }
        animating=true;
      }else for(const bit of prop.chips)if(bit.visible){changed=true;bit.visible=false;}
      if(age>=4300){
        if(Math.hypot(pos.x-prop.x,pos.z-prop.z)>1.18){
          prop.standing.visible=true;prop.brokenAt=null;changed=true;
          world.dataset.brokenProps=String(looseProps.filter(prop=>prop.brokenAt!==null).length);
        }
      }else next=Math.min(next,4300-age);
    }
    clearTimeout(propTimer);
    if(Number.isFinite(next)&&!animating)propTimer=setTimeout(schedule,next+8);
    return {changed,animating};
  }
  function beginCrash(kind,dx,dz){
    const speed=Math.hypot(dx,dz)||1;
    crash={kind,dx:dx/speed,dz:dz/speed,elapsed:0,settled:false,
      x:pos.x,z:pos.z,yaw:Math.atan2(-dx,-dz)};
    clearInput();guide?.cancel();cancelPendingRoute();
    updateNearest();
    beam.visible=false;shadow.visible=false;rings.visible=false;
    if(kind==="impact"){
      cart.visible=false;wreck.visible=true;
      wreck.position.set(crash.x,0,crash.z);wreck.rotation.y=crash.yaw;
      poseWreck(reduced.matches?1:0);
    }
    world.dataset.cartState=kind==="fall"?"falling":"crashed";
    status.textContent=kind==="fall"?"Off the roof. Returning to the garage.":
      "Truck wrecked. Press R or choose Recover truck.";
    window.dispatchEvent(new CustomEvent("cartcrash",{detail:{kind}}));
    schedule();
  }
  function animateCrash(seconds){
    if(!crash||crash.settled||!roaming||station!=="home")return false;
    const age=crash.elapsed+=seconds*1000;
    if(crash.kind==="impact"){
      const t=reduced.matches?1:Math.min(1,age/580);
      poseWreck(t);crash.settled=t===1;
      return true;
    }
    // Only a crossing of the actual floor boundary enters this recovery path.
    if(age>=(reduced.matches?370:870)){resetCart("respawn");return true;}
    if(!reduced.matches){
      const t=age/1000, distance=4.75*t;
      cart.position.set(crash.x+crash.dx*distance,-8.3*t*t,crash.z+crash.dz*distance);
      cart.rotation.set(-1.6*t,crash.yaw,.75*t);
    }
    return true;
  }
  function advanceCart(actions,seconds,nudge=false,now=performance.now()){
    if(crash)return 0;
    const boosted=nitro.active()&&!race?.active()&&!actions.has("back");
    if(boosted&&!actions.has("forward"))actions.add("forward");
    syncNitro(boosted);
    const desired=moveVector(actions,goal.az), pressed=desired.x!==0||desired.z!==0;
    const x=pos.x,z=pos.z, grip=surfaceSpeed(x,z), pace=boosted?driveSpeed*1.8:driveSpeed;
    let dx,dz;
    if(nudge){
      if(!pressed)return 0;
      const n=(seconds>.1?1.2:.18)*grip;
      dx=desired.x*n;dz=desired.z*n;
    }else{
      const easing=1-Math.exp(-seconds*(pressed?12:19));
      velocity.x+=(desired.x*pace*grip-velocity.x)*easing;
      velocity.z+=(desired.z*pace*grip-velocity.z)*easing;
      if(!pressed&&Math.hypot(velocity.x,velocity.z)<.12){velocity.x=velocity.z=0;return 0;}
      dx=velocity.x*seconds;dz=velocity.z*seconds;
    }
    const collision=boosted?stepBoost(pos,dx,dz,(px,pz)=>breakProps(px,pz,now)):
      (stepCart(pos,dx,dz,race?.active()?undefined:solidCrate),null);
    if(!nudge){
      if(Math.abs(pos.x-x)<Math.abs(velocity.x*seconds)*.22)velocity.x*=.36;
      if(Math.abs(pos.z-z)<Math.abs(velocity.z*seconds)*.22)velocity.z*=.36;
    }
    const length=Math.hypot(pos.x-x,pos.z-z);
    cart.position.x=pos.x;cart.position.z=pos.z;
    rings.position.x=pos.x;rings.position.z=pos.z;
    if(length>.0001){
      const yaw=Math.atan2(-(pos.x-x),-(pos.z-z));
      const turn=Math.atan2(Math.sin(yaw-cartYaw),Math.cos(yaw-cartYaw));
      cartYaw=yaw;
      steer=T.MathUtils.clamp(turn*.22,-.16,.16);
      for(const {pivot,spin,front} of wheels){
        spin.rotation.x=(spin.rotation.x+length/.197)%(2*Math.PI);
        if(front)pivot.rotation.y=steer*2.5;
      }
      if(!roaming)setRoaming(true);
      setDriveCamera();updateMap();
      world.dataset.cartX=pos.x.toFixed(2);world.dataset.cartZ=pos.z.toFixed(2);
      updateNearest();race?.moved({x,z},pos);
      if(!cityRequest && Math.hypot(pos.x-START.x,pos.z-START.z)>5.5)loadCity();
      if(!shoreRequest && pos.x>20 && pos.z>1)loadShore();
    }
    if(!nudge){
      const metersPerSecond=(length/seconds).toFixed(1);
      if(world.dataset.cartSpeed!==metersPerSecond)world.dataset.cartSpeed=metersPerSecond;
    }
    if(collision)beginCrash(collision,dx,dz);
    return length;
  }
  function updateMap(){
    mapCart.setAttribute("cx",pos.x.toFixed(2));mapCart.setAttribute("cy",pos.z.toFixed(2));
    mapYou.setAttribute("x",pos.x.toFixed(2));mapYou.setAttribute("y",(pos.z+3.25).toFixed(2));
  }
  function nearestAction(){return socialAt(pos)??nearestStation(pos);}
  function updateNearest(){
    const nearest=crash?null:nearestAction();
    const isLink=nearest?.id.startsWith("link:");
    use.disabled=!nearest;
    use.textContent=isLink?"Open "+nearest.name:"Enter";
    use.title=nearest?"Open "+nearest.name:"Move closer to a station";
    if(isLink)use.removeAttribute("aria-label");
    else use.setAttribute("aria-label",nearest?"Enter "+nearest.name:"Enter nearest station");
  }
  function tick(now){
    frame=0;
    if(document.body.hasAttribute("data-engine-unavailable")||(!roaming&&document.body.dataset.homeView==="portfolio"))return;
    const dt=lastTick?Math.min((now-lastTick)/1e3,.085):1/60;lastTick=now;
    const canPaint=!lowDetail||ticks===0||now-lastPaint>=32;
    const seconds=now/1000, actions=effectiveActions();
    const launched=nitro.active();
    syncNitro(launched);
    const driving=station==="home"&&mapPanel.hidden&&!crash&&(actions.size>0||launched||Math.hypot(velocity.x,velocity.z)>=.12);
    const wasSpeed=Number(world.dataset.cartSpeed);
    if(!driving&&wasSpeed)world.dataset.cartSpeed="0";
    let moved=0;
    if(driving){
      moved=Math.min(1,advanceCart(actions,dt,false,now)/Math.max(.005,driveSpeed*dt));
      if(launched){nitro.advance(dt*1000);syncNitro(nitro.active());}
    }
    const crashFrame=animateCrash(dt);
    const propFrame=updateProps(now);
    const shoreUpdate=shore?.update(pos,now,!crash&&moved>.02);
    if(shore){
      clearTimeout(shoreTimer);
      if(!shoreUpdate.animating&&Number.isFinite(shoreUpdate.nextAt))
        shoreTimer=setTimeout(schedule,Math.max(16,shoreUpdate.nextAt-now+3));
    }
    if(!crash&&Math.abs(moved-drivingSound)>.14){drivingSound=moved;window.dispatchEvent(new CustomEvent("cartmotion",{detail:moved}));}
    const delta=Math.atan2(Math.sin(cartYaw-cart.rotation.y),Math.cos(cartYaw-cart.rotation.y));
    if(!crash&&!crashFrame&&!reduced.matches){
      cart.rotation.y+=delta*(1-Math.exp(-dt*12));
      if(!driving)steer*=.78;
      body.rotation.z+=(steer-body.rotation.z)*.24;
      body.position.y=Math.sin(seconds*17)*.014*moved;
    }else if(!crash&&!crashFrame)cart.rotation.y=cartYaw;
    const brake=roaming&&!actions.size&&Math.hypot(velocity.x,velocity.z)>.14;
    for(const light of brakeLamps)light.material=brake?redBrake:redIdle;
    const f=reduced.matches?1:.123;
    current.az+=(goal.az-current.az)*f;current.el+=(goal.el-current.el)*f;current.dist+=(goal.dist-current.dist)*f;current.look.lerp(goal.look,f);
    const cameraMoving=Math.abs(goal.az-current.az)+Math.abs(goal.el-current.el)+Math.abs(goal.dist-current.dist)*.2+goal.look.distanceTo(current.look)>.019;
    if(motion){
      led.position.y=.08+Math.sin(seconds*2.1)*.025;
      lantern.intensity=15+Math.sin(seconds*1.55)*1.25;
      receiverLight.intensity=10.5+Math.sin(seconds*1.18)*1.55;
      crtLight.intensity=8+Math.sin(seconds*2.2)*.7;
      for(let i=0;i<pools.length;i++)pools[i].opacity=.78+Math.sin(seconds*(1.05+i*.19)+i)*.13;
      if(canPaint)district.animate(now,true);
      race?.animate(now,true);
    }
    const animating=driving||(crash&&!crash.settled&&roaming&&station==="home")||
      propFrame.animating||cameraMoving||Math.abs(delta)>.024||shoreUpdate?.animating;
    const ambient=motion&&!lowDetail&&roaming&&station==="home"&&mapPanel.hidden;
    const settled=!animating&&!ambient;
    if(settled){
      // Snap before painting so the final pose only needs one draw, even on a throttled tick.
      current.az=goal.az;current.el=goal.el;current.dist=goal.dist;current.look.copy(goal.look);
    }
    if(settled||(canPaint&&(animating||crashFrame||propFrame.changed||shoreUpdate?.changed||now-lastPaint>55||ticks===0))){
      render(driving||crashFrame);lastPaint=now;ticks++;
    }
    if(animating)schedule();
    else if(ambient){clearTimeout(idleTimer);idleTimer=setTimeout(schedule,55);}
  }
  let idleTimer;
  function resize(){
    const w=view.clientWidth,h=view.clientHeight;
    if(!w||!h||(w===sizeW&&h===sizeH))return;
    sizeW=w;sizeH=h;display.setSize(w,h,false);
    if(roaming){setDriveCamera();current.look.copy(goal.look);current.dist=goal.dist;schedule();}
    else choose(station,true);
    if(firstFrame){
      firstFrame=false;
      // An explicit launch should submit the driving camera, not a hidden overview.
      if(station==="home"&&document.body.dataset.homeView==="garage"&&
        document.body.dataset.driveRequested==="true")startDrive();
      else {render();schedule();}
    }
  }
  if("ResizeObserver" in window)new ResizeObserver(resize).observe(view);
  else window.addEventListener("resize",resize,{passive:true});
  window.addEventListener("stationchange",event=>{
    clearInput();
    if(event.detail!=="home"){
      returnToDrive ||= roaming && !race?.active();guide?.cancel();
    }
    setMap(false);choose(event.detail);
    if(event.detail==="home"&&returnToDrive&&document.body.dataset.driveRequested==="true"){
      returnToDrive=false;setRoaming(true);setDriveCamera();
      current.az=goal.az;current.el=goal.el;current.dist=goal.dist;current.look.copy(goal.look);
      render();schedule();
    }
  });
  const routeOpener=document.querySelector("#route-picker-open");
  let mapOpener=reset;
  function setMap(open,opener){
    if(open){
      if(opener||mapPanel.hidden)mapOpener=opener||reset;
      clearInput();
    }else{
      mapOpener=reset;
      cancelPendingRoute();
    }
    mapPanel.hidden=!open;
    if(open){closeExtra();clearTimeout(idleTimer);}else schedule();
    reset.setAttribute("aria-expanded",String(open));
  }
  function dismissMap(){
    const opener=mapOpener===routeOpener&&smallScreen.matches?extraToggle:mapOpener;
    setMap(false);
    (opener.getClientRects().length?opener:reset).focus({preventScroll:true});
  }
  reset.addEventListener("click",()=>{if(mapPanel.hidden)setMap(true,reset);else dismissMap();});
  const routeForm=document.querySelector("#route-picker"),routeSelect=document.querySelector("#route-destination"),
    routeError=document.querySelector("#route-error"), routeContext=document.querySelector("#route-stop-context");
  const descriptions={projects:"Try StudyHub and explore the featured projects.",writing:"Read the notes behind the builds.",about:"Meet the maker and open My Journey.",contact:"Send a message from the relay station.",links:"Find the real profile and contact links.",garage:"See how the cart and the 3D site work.",radio:"Pick one of the original tracks.",field:"Trace a linked list, one step at a time.",lookout:"Try the rooftop time trials.",pocket:"Replay the TinyLlama experiment on Android.",chess:"Play the terminal chess finish and export a PGN.",chat:"Ask about Yejju Sathya Sai’s public work at the workshop’s AI Terminal."};
  const lakeside={id:"lakeside",name:"Lakeside Yard",x:30.65,z:19.7,waypoint:true};
  const routeStops=[...STATIONS,lakeside];
  descriptions.lakeside="Take the southbound road by the Radio Booth to sand, grass, and breakable crates.";
  for(const stop of routeStops){const option=new Option(stop.name,stop.id);routeSelect.add(option);}
  routeSelect.value="pocket";
  function describeRoute(){routeContext.textContent=descriptions[routeSelect.value];routeError.hidden=true;}
  describeRoute();routeSelect.addEventListener("change",describeRoute);
  routeOpener.addEventListener("click",()=>{
    setMap(true,routeOpener);routeSelect.focus();
  });
  async function driveRoute(target,{numbered=false}={}){
    if(crash){
      setMap(true);routeError.textContent="Recover the truck before setting a driving route.";
      routeError.hidden=false;return false;
    }
    if(race?.active()){setMap(true);routeError.textContent="Exit the time trial before setting a driving route.";routeError.hidden=false;return false;}
    const request=++pendingRoute;
    routeSubmit.disabled=true;routeError.hidden=true;
    try{
      guideLoad??=import("./route-guide.mjs?v=shared-roads1").catch(()=>null);
      const mod=await guideLoad;
      // Dismissing the map or switching views wins over a late import result.
      if(request!==pendingRoute)return false;
      if(!mod){
        setMap(true);routeError.hidden=false;
        routeError.textContent="Couldn’t load Wayfinder. Reload the page to try again.";
        return false;
      }
      guide??=mod.createRouteGuide({T,scene,mesh,flat,schedule,openStation:id=>{location.hash=id;}});
      const label=numbered?String(STATIONS.indexOf(target)+1).padStart(2,"0")+" / "+STATIONS.length+" · "+target.name:undefined;
      if(!guide.set(target,pos,label))throw Error("No route from this position.");
      setRoaming(true);setDriveCamera();setMap(false);
      (smallScreen.matches?pad[0]:reset).focus({preventScroll:true});
      return true;
    }catch(e){
      if(request!==pendingRoute)return false;
      setMap(true);routeError.hidden=false;
      routeError.textContent="Couldn’t set a route here. Try moving onto a main lane first.";
      return false;
    }finally{if(request===pendingRoute)routeSubmit.disabled=false;}
  }
  routeForm.addEventListener("submit",event=>{
    event.preventDefault();
    const target=routeStops.find(stop=>stop.id===routeSelect.value);
    if(target)driveRoute(target);
  });
  function resetCart(reason="manual"){
    if(race?.active()){setMap(false);race.restart();window.dispatchEvent(new Event("cartreset"));return;}
    clearInput();nitro.reset();crash=null;world.dataset.cartState="driving";
    cart.visible=true;wreck.visible=false;
    shadow.visible=true;rings.visible=true;beam.visible=lampsOn&&roaming;
    body.position.y=0;body.rotation.z=0;
    Object.assign(pos,START);cart.position.set(pos.x,0,pos.z);rings.position.set(pos.x,-.144,pos.z);cart.rotation.set(0,0,0);cartYaw=0;steer=0;
    world.dataset.cartX=pos.x.toFixed(2);world.dataset.cartZ=pos.z.toFixed(2);
    goal.az=0;goal.el=cameraPresets[cameraMode].el;
    updateNearest();updateMap();setMap(false);setDriveCamera();
    current.az=goal.az;current.el=goal.el;current.dist=goal.dist;current.look.copy(goal.look);
    render();schedule();
    if(reason==="respawn"){
      status.textContent="Truck back at the garage.";
      window.dispatchEvent(new Event("cartrespawn"));
    }else{
      status.textContent="Truck reset at the garage.";
      window.dispatchEvent(new Event("cartreset"));
    }
  }
  document.querySelector("#overview-action").addEventListener("click",resetCart);
  document.querySelector("#cart-reset").addEventListener("click",resetCart);
  for(const button of document.querySelectorAll("[data-drive-start]")){
    button.addEventListener("click",()=>{
      const point=STATIONS.find(s=>s.id===button.dataset.driveStart);
      if(!point||station!==point.id)return;
      if(crash){location.hash="play";return;}
      window.addEventListener("stationchange",function jump(event){
        if(event.detail!=="home")return;
        clearInput();Object.assign(pos,{x:point.x,z:point.z});
        cart.position.set(pos.x,0,pos.z);rings.position.set(pos.x,-.144,pos.z);
        world.dataset.cartX=pos.x.toFixed(2);world.dataset.cartZ=pos.z.toFixed(2);
        updateMap();updateNearest();setRoaming(true);setDriveCamera();
        if(point.id==="links"){goal.az=Math.PI;cartYaw=goal.az;cart.rotation.y=cartYaw;setDriveCamera();}
        if(lowDetail){current.look.copy(goal.look);current.dist=goal.dist;current.az=goal.az;current.el=goal.el;}
        schedule();
      },{once:true});
      location.hash="play";
    });
  }
  mapPanel.querySelector("button[aria-label='Close map']").addEventListener("click",dismissMap);

  function visitNearest(){
    if(race?.active()||crash)return;
    const nearest=nearestAction();
    if(nearest)activate(nearest.id);
  }
  function nextStop(){
    if(race?.active()){setMap(true);routeError.textContent="Finish or exit the race before starting the tour.";routeError.hidden=false;return;}
    const at=STATIONS.findIndex(s=>s.id===station);
    // A drawer advances to the next physical destination; a second press
    // in drive mode simply brings back the current leg.
    const next=at>=0?(at+1)%STATIONS.length:Math.max(0,tourNumber);
    tourNumber=next;
    const begin=()=>driveRoute(STATIONS[next],{numbered:true});
    if(station==="home"){begin();return;}
    window.addEventListener("stationchange",function routeWhenHome(event){
      if(event.detail!=="home")return;
      window.removeEventListener("stationchange",routeWhenHome);
      begin();
    });
    location.hash="play";
  }
  tour.title="Follow the numbered driving tour, from Workbench to AI Terminal.";
  tour.addEventListener("click",nextStop);
  tourNext.addEventListener("click",nextStop);
  window.addEventListener("nightshift:next-tour",nextStop);
  use.addEventListener("click",visitNearest);
  motionButton.addEventListener("click",()=>{
    motion=!motion;motionButton.textContent=motion?"Pause motion":"Resume motion";
    motionButton.setAttribute("aria-pressed",String(!motion));schedule();
  });
  if(!motion){motionButton.textContent="Resume motion";motionButton.setAttribute("aria-pressed","true");}
  for(const button of pad){
    button.addEventListener("pointerdown",e=>{
      if(station!=="home"||!roaming||crash||!mapPanel.hidden||e.button!==0||pointerActions.has(e.pointerId))return;
      pressDrive(`pointer:${e.pointerId}`,"touch",button.dataset.drive,e.timeStamp);
      button.setPointerCapture(e.pointerId);pointerActions.set(e.pointerId,button.dataset.drive);
      button.dataset.held="true";advanceCart(effectiveActions(),.05,true);schedule();
    });
    function release(e){
      if(!pointerActions.delete(e.pointerId))return;
      nitro.release(`pointer:${e.pointerId}`,e.timeStamp,e.type!=="pointerup");
      syncNitro(nitro.active());
      if(![...pointerActions.values()].includes(button.dataset.drive))delete button.dataset.held;
    }
    button.addEventListener("pointerup",release);button.addEventListener("pointercancel",release);button.addEventListener("lostpointercapture",release);
    button.addEventListener("click",e=>{if(e.detail===0&&station==="home"&&roaming&&!crash&&mapPanel.hidden){advanceCart(new Set([button.dataset.drive]),.23,true);schedule();}});
  }
  surface.addEventListener("wheel",event=>{
    if(!roaming||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;
    if(race?.active()){event.preventDefault();return;}
    event.preventDefault();const now=performance.now();
    if(now-wheelAt<850)return;
    wheelSum+=event.deltaY*(event.deltaMode===1?15:1);
    if(Math.abs(wheelSum)<120)return;
    nextStop(Math.sign(wheelSum));wheelAt=now;wheelSum=0;
  },{passive:false});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)clearInput();else schedule();});
  window.addEventListener("blur",clearInput);
  document.addEventListener("click",event=>{
    if(event.target.closest?.("[data-chat-launch]"))clearInput();
  },true);
  function activate(action){
    const id=action.startsWith("link:")?action.slice(5):null;
    const item=id&&Object.hasOwn(SOCIAL,id)?SOCIAL[id]:null;
    if(item){
      window.dispatchEvent(new Event("worldinteraction"));
      if(item.url.startsWith("mailto:"))location.href=item.url;
      else window.open(item.url,"_blank","noopener,noreferrer");
    }else if(Object.hasOwn(profiles,action))location.hash=action;
  }
  function readTarget(e){
    const pos=surface.getBoundingClientRect();
    cursor.set((e.clientX-pos.left)/pos.width*2-1,1-(e.clientY-pos.top)/pos.height*2);
    ray.setFromCamera(cursor,cam);
    const visibleHits=hit.filter(object=>{
      let cursor=object;
      while(cursor.parent){cursor=cursor.parent;}
      return cursor===scene;
    });
    return ray.intersectObjects(visibleHits,false)[0]?.object?.userData?.action;
  }
  // Pointer devices can send many moves between paints. Only the latest
  // hover needs a cursor hit test; a click still picks synchronously below.
  function queueHover(e){
    hoverPoint={clientX:e.clientX,clientY:e.clientY};
    if(hoverFrame)return;
    hoverFrame=requestAnimationFrame(()=>{
      hoverFrame=0;
      const point=hoverPoint;hoverPoint=null;
      if(!point||drag||!roaming||station!=="home"||!mapPanel.hidden)return;
      const next=readTarget(point)?"pointer":"grab";
      if(surface.style.cursor!==next)surface.style.cursor=next;
    });
  }
  surface.addEventListener("pointerleave",()=>{
    hoverPoint=null;
    if(!drag)surface.style.cursor="grab";
  });
  surface.addEventListener("pointerdown",e=>{
    hoverPoint=null;
    if(!roaming||!e.isPrimary||e.button!==0||station!=="home"||!mapPanel.hidden)return;
    drag={x:e.clientX,y:e.clientY,az:goal.az,el:goal.el,id:e.pointerId};moved=false;surface.setPointerCapture(e.pointerId);
  });
  surface.addEventListener("pointermove",e=>{
    if(!drag||drag.id!==e.pointerId){
      if(!drag&&roaming&&station==="home"&&mapPanel.hidden&&e.pointerType==="mouse")queueHover(e);
      return;
    }
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)>5)moved=true;
    if(moved){
      surface.style.cursor="grabbing";
      goal.az=drag.az-dx*.0048;
      goal.el=T.MathUtils.clamp(drag.el+dy*.0025,.34,1.18);
      setDriveCamera();
      schedule();
    }
  });
  surface.addEventListener("pointerup",e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(!moved){const match=readTarget(e);if(match)activate(match);}
    drag=null;surface.style.cursor="grab";
  });
  function cancelDrag(e){
    if(drag?.id!==e.pointerId)return;
    drag=null;surface.style.cursor="grab";
  }
  surface.addEventListener("pointercancel",cancelDrag);
  surface.addEventListener("lostpointercapture",cancelDrag);
  const driveKey={arrowup:"forward",w:"forward",arrowdown:"back",s:"back",arrowleft:"left",a:"left",arrowright:"right",d:"right"};
  window.addEventListener("keydown",e=>{
    if(!roaming||station!=="home"||e.defaultPrevented||document.querySelector("#portfolio-chat[open],.retro-dock[data-open=true]")||e.altKey||e.ctrlKey||e.metaKey)return;
    const key=e.key.toLowerCase();
    if(key==="escape"&&!mapPanel.hidden){
      // A native select popup gets Escape first. A closed select should not swallow it.
      if(globalThis.CSS?.supports?.("selector(select:open)")&&e.target.matches?.("select:open"))return;
      e.preventDefault();dismissMap();return;
    }
    if(e.target.closest?.("input,textarea,select,[contenteditable=true]"))return;
    if(key==="r"&&!e.repeat){resetCart();return;}
    if(key==="c"&&!e.repeat&&mapPanel.hidden){selectCamera(cameraOrder[(cameraOrder.indexOf(cameraMode)+1)%cameraOrder.length]);return;}
    if(key==="l"&&!e.repeat){setLamps(!lampsOn);schedule();return;}
    if(key==="escape"){
      if(extra.dataset.open==="true"){closeExtra();extraToggle.focus();return;}
      return;
    }
    if(key==="e"&&!e.repeat&&mapPanel.hidden){visitNearest();return;}
    if(!mapPanel.hidden)return;
    if(!driveKey[key])return;
    e.preventDefault();
    // Do not restart a cleared key from OS auto-repeat after a pause.
    if(!crash&&!e.repeat&&!keyboardActions.has(key)){
      pressDrive(`key:${key}`,"keyboard",driveKey[key],e.timeStamp);
      keyboardActions.set(key,driveKey[key]);
    }
    schedule();
  });
  window.addEventListener("keyup",e=>{
    const key=e.key.toLowerCase();
    if(keyboardActions.delete(key))nitro.release(`key:${key}`,e.timeStamp);
  });
  world.dataset.cartX=pos.x.toFixed(2);world.dataset.cartZ=pos.z.toFixed(2);setLamps(lampsOn);
  function placeRaceCart(point,{az=Math.PI}={}){
    clearInput();guide?.cancel();setMap(false);
    Object.assign(pos,{x:point.x,z:point.z});
    cart.position.set(pos.x,0,pos.z);rings.position.set(pos.x,-.144,pos.z);
    goal.az=az;cartYaw=az;cart.rotation.set(0,az,0);steer=0;
    world.dataset.cartX=pos.x.toFixed(2);world.dataset.cartZ=pos.z.toFixed(2);
    setRoaming(true);setDriveCamera();updateMap();updateNearest();
    current.az=goal.az;current.el=goal.el;current.dist=goal.dist;current.look.copy(goal.look);
    schedule();
  }
  // A visit to the race board must not silently repair a wrecked pickup.
  document.querySelector("#race-options").addEventListener("click",event=>{
    if(!crash||!event.target.closest?.("button[data-course]"))return;
    event.preventDefault();event.stopPropagation();location.hash="play";
  },true);
  let raceLoad;
  globalThis.nightShiftRace=()=>raceLoad??=import("./race-overlay.mjs?v=fastest-record1").then(({createRaceOverlay})=>{
    race=createRaceOverlay({T,box,group,flat,mesh,placeCart:placeRaceCart,getPosition:()=>pos,getHeading:()=>goal.az,schedule});
  }).catch(error=>{raceLoad=null;throw error;});
  document.querySelector("#race-open").addEventListener("click",()=>{location.hash="lookout";});
  resize();
}
