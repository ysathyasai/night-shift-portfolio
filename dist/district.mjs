/**
 * The two neighboring roofs give the workshop a continuous traversable world.
 * Local y=0 corresponds to standing on the shared rooftop level.
 */
export function addDistrict({T,scene:worldScene,box,cyl,mesh,group:worldGroup,m,flat,palette,badge,sign,anchor,software,lowDetail=false,socialSign,populateYard,lazy=false}) {
  let scene=worldScene;
  function group(...args){
    const object=worldGroup(...args);
    if(object.parent!==scene)scene.add(object);
    return object;
  }
  const layers=new Map();
  function define(id,bounds,build){layers.set(id,{id,bounds,build,root:null,animate:null,active:false});}
  function load(layer){
    if(layer.root)return;
    const root=new T.Group();root.name=layer.id;root.userData.districtLayer=layer.id;
    layer.root=root;
    const prior=scene;scene=root;
    try{layer.animate=layer.build()??null;}finally{scene=prior;}
  }
  const westDeck=m(0x464b50), eastDeck=m(0x385752), bridgeDeck=m(0x454b47);
  const stone=m(0x34464a), iron=m(0x384c50), copper=m(0xaf7048,{metalness:.25});
  const mastSteel=m(0x4b6466,{metalness:.22}), dishIvory=m(0xbcc5b1,{roughness:.72});
  const gold=flat(0xffbf70), teal=flat(0x83e3d3), faded=flat(0x829a88);
  const westLight=m(0xc99050,{emissive:0xde7d28,emissiveIntensity:.62});
  const eastLight=m(0x48a9a3,{emissive:0x24ab9b,emissiveIntensity:.69});

  function beam(p,start,end,width,material,layer=2,action=""){
    const a=new T.Vector3(...start),b=new T.Vector3(...end),delta=b.clone().sub(a);
    const child=box(p,[width,delta.length(),width],a.clone().addScaledVector(delta,.5).toArray(),material,layer,action);
    child.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
    return child;
  }
  function ring(p,inner,outer,pos,material,layer=-8,action=""){
    const meshObject=mesh(p,new T.RingGeometry(inner,outer,software?20:36),pos,material,layer,action);
    meshObject.rotation.x=-Math.PI/2;
    return meshObject;
  }
  const markings=new Map();
  function mark(p,w,d,pos,mat,layer=-8) {
    const key=w+","+d;
    if(!markings.has(key))markings.set(key,new T.PlaneGeometry(w,d));
    const part=mesh(p,markings.get(key),pos,mat,layer);
    part.rotation.x=-Math.PI/2;
    return part;
  }
  function railX(p,a,b,z,y=.58) {
    box(p,[b-a,.11,.14],[(a+b)/2,y,z],iron,0);
    for(const x of new Set([a,b,(a+b)/2]))
      box(p,[.12,y+.16,.12],[x,(y-.16)/2,z],iron,0);
  }
  function railZ(p,x,a,b,y=.58) {
    box(p,[.14,.11,b-a],[x,y,(a+b)/2],iron,0);
    for(const z of new Set([a,b,(a+b)/2]))
      box(p,[.12,y+.16,.12],[x,(y-.16)/2,z],iron,0);
  }
  function deck(x,material,lightColor,side){
    box(scene,[10,.55,10],[x,-.57,1],stone,-12);
    box(scene,[9.95,.12,9.96],[x,-.22,1],material,-10);
    box(scene,[10.03,.10,.14],[x,-.29,6],lightColor,-9);
    if (side < 0) {
      railX(scene,x-4.97,x+4.97,-3.97);
      railZ(scene,x-4.94,-3.97,.36);railZ(scene,x-4.94,4.75,5.9);
    } else {
      // Leave gates open where the new east and northern road branches leave this roof.
      railX(scene,10.03,12.88,-3.97);railX(scene,17.45,19.97,-3.97);
      railZ(scene,19.94,-3.97,.48);railZ(scene,19.94,4.74,5.9);
    }
    for(const offset of [-3.7,-2.5,-1.3,-.1,1.1,2.3,3.5]) {
      mark(scene,.014,9.7,[x+offset,-.152,1],palette.edge,-9);
    }
    const frontRail=box(scene,[10.02,.088,.11],[x,.55,5.9],iron,0);
    frontRail.userData.staticRailing=true;
    for(const u of [-4.95,-2.45,0,2.45,4.95])
      box(scene,[.105,.72,.105],[x+u,.197,5.9],iron,0);
  }
  function bridge(x,accent){
    box(scene,[2.17,.43,3.62],[x,-.49,2.6],stone,-12);
    box(scene,[2.12,.12,3.60],[x,-.22,2.6],bridgeDeck,-10);
    for(const z of [.81,4.39]){
      box(scene,[2.10,.07,.12],[x,.61,z],iron,0);
      box(scene,[2.11,.045,.093],[x,.45,z],accent,0);
      for(const offset of [-1.02,0,1.02])box(scene,[.10,.79,.10],[x+offset,.235,z],iron,0);
    }
    for(const u of [-.85,-.54,-.23,.08,.39,.70])
      mark(scene,.075,3.18,[x+u,-.152,2.6],palette.dust,-9);
  }
  // Expanded district: an open-air loop of workshops, a links concourse and a radio studio.
  // These three roofs use original geometry, not borrowed art.
  const concrete=m(0x424953), asphalt=m(0x38414b), lane=m(0x525759);
  const venueBlue=m(0x486c80), venueCream=m(0xb39b75), steelBlue=m(0x385b68);
  const red=flat(0xf2876b), lemon=flat(0xf5cf79);
  const blueEm=m(0x557dd0,{emissive:0x2a519f,emissiveIntensity:.65});
  const roseEm=m(0xd26e69,{emissive:0x842c3c,emissiveIntensity:.58});
  const goldEm=m(0xd0ac51,{emissive:0xa67825,emissiveIntensity:.52});
  function roof(cx,cz,w,d,accent,material) {
    box(scene,[w,.62,d],[cx,-.64,cz],concrete,-12);
    box(scene,[w,.13,d],[cx,-.225,cz],material,-10);
    box(scene,[w,.09,.14],[cx,-.30,cz+d/2],accent,-9);
    box(scene,[.14,.09,d],[cx+w/2,-.30,cz],accent,-9);
    // Slatted edge panels reinforce the scale without shadows or costly particles.
    for(let x=cx-w/2+1.3;x<cx+w/2;x+=2.6)
      box(scene,[.59,.16,.025],[x,-.54,cz+d/2+.014],palette.edge,-9);
  }
  function crosswalk(p,axis,x,z,count,accent=palette.dust) {
    for(let i=0;i<count;i++){
      const offset=(i-(count-1)/2)*.36;
      if(axis==="x")mark(p,1.02,.115,[x,-.151,z+offset],accent);
      else mark(p,.115,1.02,[x+offset,-.151,z],accent);
    }
  }
  function span(axis,cx,cz,w,d,accent){
    roof(cx,cz,w,d,accent,lane);
    if(axis==="z"){
      railZ(scene,cx-w/2+.10,cz-d/2+.06,cz+d/2-.06);
      railZ(scene,cx+w/2-.10,cz-d/2+.06,cz+d/2-.06);
      crosswalk(scene,"z",cx,cz,8,accent);
    } else {
      railX(scene,cx-w/2+.06,cx+w/2-.06,cz-d/2+.10);
      railX(scene,cx-w/2+.06,cx+w/2-.06,cz+d/2-.10);
      crosswalk(scene,"x",cx,cz,8,accent);
    }
  }
  function lamp(p,x,z,stemHeight,shade,light,action=""){
    box(p,[.26,.14,.26],[x,-.055,z],iron,1,action);
    box(p,[.084,stemHeight,.084],[x,stemHeight*.5-.13,z],iron,1,action);
    const shift=.37;
    beam(p,[x,stemHeight-.08,z],[x+shift,stemHeight-.08,z],.076,iron,2,action);
    cyl(p,.15,.24,.17,[x+shift,stemHeight-.16,z],shade,3,action,software?6:8);
    const led=mesh(p,new T.CircleGeometry(.18,software?6:8),[x+shift,stemHeight-.25,z],light,4,action);
    led.rotation.x=Math.PI/2;
    return led;
  }
  function point(color,intensity,distance,pos) {
    if (software) return null;
    const light=new T.PointLight(color,intensity,distance,2);light.position.set(...pos);scene.add(light);return light;
  }
  function pool(p,r,position,color,opacity=.28) {
    if(typeof document==="undefined")return;
    const image=document.createElement("canvas");image.width=image.height=64;
    const g=image.getContext("2d"),gradient=g.createRadialGradient(32,32,0,32,32,32);
    const c=new T.Color(color);
    gradient.addColorStop(0,c.getStyle());
    gradient.addColorStop(.98,c.getStyle().replace(/^rgb\((.*)\)$/,"rgba($1,0)"));
    g.fillStyle=gradient;g.fillRect(0,0,64,64);
    const tex=new T.CanvasTexture(image);tex.colorSpace=T.SRGBColorSpace;
    const mat=new T.MeshBasicMaterial({map:tex,transparent:true,opacity,depthWrite:false});
    const bloom=mesh(p,new T.PlaneGeometry(r,r),position,mat,-7);
    bloom.rotation.x=-Math.PI/2;
    return bloom;
  }

  // Street wayfinding: solid arrows nest inside colored floor outlines,
  // with shorter repeats on the older roads and longer lead-ins on the new spans.
  const guideGold=flat(0xe8ba6f),guideCyan=flat(0x8bdac8),guideBlue=flat(0xa7baf2),guidePink=flat(0xfa9f91);
  const arrowPath=new T.Shape();
  arrowPath.moveTo(-.50,-.16);arrowPath.lineTo(.08,-.16);arrowPath.lineTo(.08,-.34);
  arrowPath.lineTo(.58,0);arrowPath.lineTo(.08,.34);arrowPath.lineTo(.08,.16);
  arrowPath.lineTo(-.50,.16);arrowPath.closePath();
  const arrowShape=new T.ShapeGeometry(arrowPath);
  function direction(x,z,heading,color,scale=1) {
    const arrow=mesh(scene,arrowShape,[x,-.142,z],color,-8);
    arrow.rotation.x=-Math.PI/2;arrow.rotateZ(heading);arrow.scale.setScalar(scale);
  }
  function waypost(text,x,z,height,color,face=0) {
    const g=group([x,0,z],0,face,0);
    box(g,[.12,height,.12],[0,height/2-.11,0],iron,0);
    box(g,[1.82,.54,.110],[0,height,0],palette.dark,1);
    box(g,[1.69,.43,.02],[0,height,.066],sign([text],"#25333e",color,600,152,71),2);
  }
  const metalRail=m(0x687c72);
  const mintEm=m(0x6eb9ac,{emissive:0x2c807c,emissiveIntensity:.56});
  const skyDeck=m(0x3e4556), skySteel=m(0x44526e), skyEdge=m(0x727c95);
  define("west",[-20, -7, -4.2, 6],()=>{
deck(-15,westDeck,westLight,-1);bridge(-9,westLight);
    direction(-8.99,2.60,Math.PI,guideCyan,.82);
  // Observatory | A brass instrument over a compass inlaid in the deck.
  // The instrument itself, its sign and the nearby desk all open About.
  const west=group([-15.7,0,-.95],0,-.08,0);
  ring(west,1.69,1.73,[0,-.145,0],gold,-8,"about");
  ring(west,2.20,2.25,[0,-.144,0],faded,-8,"about");
  for(let i=0;i<8;i++){
    const theta=i*Math.PI/4;
    const pip=mark(west,.055,.18,[Math.sin(theta)*2.39,-.145,Math.cos(theta)*2.39],i%2?palette.dust:gold);
    pip.rotateZ(theta);
  }
  cyl(west,1.20,1.36,.22,[0,-.04,0],iron,0,"about",12);
  cyl(west,1.07,1.15,.19,[0,.155,0],palette.dark,1,"about",12);
  cyl(west,.58,.72,.55,[0,.46,0],copper,1,"about",10);
  const yawPivot=new T.Group();yawPivot.position.y=.73;west.add(yawPivot);
  for(const x of [-.53,.53]){
    beam(yawPivot,[x*1.28,0,0],[x,1.00,0],.16,iron,1,"about");
    const axis=cyl(yawPivot,.22,.22,.13,[x,1,0],copper,2,"about",9);axis.rotation.z=Math.PI/2;
  }
  const optical=new T.Group();optical.position.y=1.0;optical.rotation.z=0;optical.rotation.x=.48;yawPivot.add(optical);
  const barrel=cyl(optical,.43,.53,2.35,[0,0,0],dishIvory,2,"about",12);barrel.rotation.x=Math.PI/2;
  for(const z of [-.96,.88]){
    const ferrule=cyl(optical,.52,.52,.13,[0,0,z],copper,3,"about",12);ferrule.rotation.x=Math.PI/2;
  }
  const cap=cyl(optical,.395,.395,.085,[0,0,1.205],palette.dark,3,"about",12);cap.rotation.x=Math.PI/2;
  const lens=cyl(optical,.30,.30,.030,[0,0,1.261],eastLight,4,"about",12);lens.rotation.x=Math.PI/2;
  const eyecup=cyl(optical,.19,.26,.44,[0,0,-1.26],palette.dark,4,"about",10);eyecup.rotation.x=Math.PI/2;
  const reticle=mesh(optical,new T.TorusGeometry(.32,.019,5,software?18:32),[0,0,1.285],teal,4,"about");
  const lampPole=beam(west,[-2.75,-.14,-.80],[-2.75,2.65,-.80],.10,metalRail,1);
  beam(west,[-2.75,2.61,-.80],[-2.0,2.61,-.80],.075,metalRail,1);
  cyl(west,.13,.40,.24,[-2.05,2.49,-.80],copper,3,"about",9);
  cyl(west,.33,.33,.034,[-2.05,2.36,-.80],gold,4,"about",9);

  const folio=group([-17.4,0,2.19],0,.17,0);
  box(folio,[2.35,.15,1.13],[0,.74,0],palette.lightwood,0,"about");
  for(const x of [-.97,.97]){
    beam(folio,[x,-.15,-.41],[x,.70,-.41],.12,iron,0,"about");
    beam(folio,[x,-.15,.42],[x,.70,.42],.12,iron,0,"about");
  }
  const chart=box(folio,[1.41,1.03,.06],[-.15,.85,-.02],sign(["NIGHT SHIFT","ABOUT THE MAKER"],"#442d25","#f9cf9d",512,360,50),3,"about");
  chart.rotation.x=-Math.PI/2;
  badge(folio,"OBSERVATORY",[0,.66,.582],1.61,"#ffd3a0",4,"about");
  anchor("about",[-15.7,3.28,-.53]);


const localLight=point(0xffac58,25,11,[-17.75,2.34,-1.75]);
  return (t,motion)=>{
    const sway=motion?Math.sin(t*.56):0;
    yawPivot.rotation.y=.12+sway*.13;
    optical.rotation.x=.48+(motion?Math.sin(t*.39)*.047:0);
    if(localLight)localLight.intensity=25+sway*2.2;
  };
  });
  define("east",[7, 20, -4.2, 6],()=>{
deck(15,eastDeck,eastLight,1);bridge(9,eastLight);
    direction(9,2.6,0,guideCyan,.82);
  // Relay terrace | Teal light, switched gear and a lattice signal mast.
  const relay=group([16.08,0,-.83],0,-.1,0);
  ring(relay,1.44,1.49,[0,-.145,0],teal,-8,"contact");
  box(relay,[3.05,.18,2.12],[0,-.055,0],palette.dark,0);
  for(const x of [-.67,.67])for(const z of [-.63,.63]){
    box(relay,[.43,.11,.40],[x,.09,z],stone,1,"contact");
    beam(relay,[x,.13,z],[x*.48,3.62,z*.48],.115,mastSteel,1,"contact");
  }
  const courses=[.18,1.34,2.49,3.62];
  function halfSpan(y){return .68*(1-.52*y/3.62);}
  for(let i=0;i<courses.length;i++){
    const y=courses[i],s=halfSpan(y);
    for(const k of [-1,1]){
      beam(relay,[-s,y,k*s],[s,y,k*s],.077,iron,1,"contact");
      beam(relay,[k*s,y,-s],[k*s,y,s],.077,iron,1,"contact");
      if(i!==courses.length-1){
        const upper=courses[i+1],a=halfSpan(upper);
        beam(relay,[-s*k,y,s],[a*k,upper,a],.056,mastSteel,1,"contact");
        beam(relay,[s,y,-s*k],[a,upper,a*k],.056,mastSteel,1,"contact");
      }
    }
  }
  cyl(relay,.075,.12,1.38,[0,4.18,0],iron,2,"contact",7);
  const beacon=cyl(relay,.13,.13,.14,[0,4.91,0],eastLight,4,"contact",9);
  const crown=new T.Group();crown.position.set(0,3.93,0);relay.add(crown);
  for(const y of [-.02,.34])for(const angle of [0,Math.PI/2]){
    const element=box(crown,[2.05,.046,.047],[0,y,0],metalRail,3,"contact");element.rotation.y=angle;
  }
  const linkDish=new T.Group();linkDish.position.set(.56,2.58,.35);linkDish.rotation.set(-.29,-.42,0);relay.add(linkDish);
  const bowlProfile=[[0,0],[.20,.02],[.40,.075],[.57,.174],[.72,.34],[.74,.37],[.70,.357],[.55,.21],[.37,.112],[.18,.06],[0,.04]];
  const bowl=mesh(linkDish,new T.LatheGeometry(bowlProfile.map(point=>new T.Vector2(...point)),software?11:22),[0,0,0],dishIvory,2,"contact");bowl.rotation.x=Math.PI/2;
  const rim=new T.Group();rim.rotation.x=-Math.PI/2;linkDish.add(rim);
  const hoop=mesh(rim,new T.TorusGeometry(.715,.033,5,software?18:32),[0,.345,0],metalRail,3,"contact");hoop.rotation.x=-Math.PI/2;
  const feed=cyl(linkDish,.044,.065,.51,[0,0,.31],iron,3,"contact",7);feed.rotation.x=Math.PI/2;
  cyl(relay,.10,.10,.20,[-.38,3.74,.39],palette.amber,4,"contact",7);

  const board=group([13.53,0,2.56],0,-.24,0);
  for(const x of [-.79,.79])beam(board,[x,-.16,0],[x,1.61,0],.12,iron,1,"contact");
  box(board,[2.18,1.16,.26],[0,1.42,0],palette.teal,2,"contact");
  box(board,[1.98,.76,.028],[0,1.47,.143],sign(["RELAY TERRACE","SEND A SIGNAL"],"#183b38","#a3f3de",512,260,48),3,"contact");
  box(board,[1.62,.039,.038],[0,.94,.152],teal,4,"contact");
  anchor("contact",[13.58,2.49,2.59]);
  // A bench and planters give the edge believable depth without blocking the bridge.
  const garden=group([17.3,0,3.19],0,-.15,0);
  for(const x of [0,1.14]){
    box(garden,[.86,.53,.84],[x,.13,0],palette.pot,1);
    box(garden,[.73,.045,.70],[x,.416,0],palette.dark,2);
    for(const v of [-1,0,1]){
      const leaf=mesh(garden,new T.IcosahedronGeometry(.23,0),[x+v*.19,.70+(.07*(1-Math.abs(v))),0],v===0?palette.leaf:palette.teal,3);
      leaf.scale.set(.75,1.51,1.02);leaf.rotation.z=-v*.46;
    }
  }
  box(garden,[2.27,.10,.55],[.57,.59,1.20],palette.lightwood,1);
  for(const x of [-.39,1.52])box(garden,[.13,.67,.44],[x,.20,1.2],iron,0);


const localLight=point(0x66ffe0,28,12,[14.51,2.49,1.78]);
  return (t,motion)=>{
    crown.rotation.y=.36+(motion?Math.sin(t*.43)*.28:0);
    beacon.scale.setScalar(motion?1+Math.sin(t*1.65)*.08:1);
    if(localLight)localLight.intensity=28+(motion?Math.sin(t*.91)*3.5:0);
  };
  });
  define("yard",[-8.65, 8.65, 5.6, 21],()=>{
direction(0,7.28,Math.PI*1.5,guideGold,.82);
    waypost("LINKS YARD",2.36,8.43,1.76,"#ffd297");
  // South Links Yard: lit concourse, directories, and a kinetic chain-link sculpture.
  roof(0,15,17.3,12,goldEm,asphalt);
  span("z",0,7.45,5.4,3.5,goldEm);
  railX(scene,-8.59,-2.76,9.03);railX(scene,2.76,8.59,9.03);
  railX(scene,-8.59,8.59,20.96);
  for(const x of [-8.59,8.59])railZ(scene,x,9.04,20.94);
  for(const z of [10.9,12.9,14.9,16.9,18.9])
    mark(scene,.055,1.05,[0,-.151,z],goldEm);
  ring(scene,2.65,2.7,[0,-.144,17.25],goldEm,-8,"links");
  ring(scene,2.27,2.304,[0,-.144,17.25],lemon,-8,"links");
  const concourse=group([0,0,17.22],0,.08,0);
  cyl(concourse,1.45,1.67,.28,[0,.005,0],venueBlue,0,"links",8);
  cyl(concourse,1.13,1.23,.12,[0,.201,0],iron,1,"links",8);
  cyl(concourse,.42,.72,.76,[0,.57,0],concrete,1,"links",8);
  const chain=new T.Group();chain.position.set(0,1.73,0);concourse.add(chain);
  const chainGeometry=new T.TorusGeometry(.69,.11,software?5:8,software?18:30);
  const westLink=mesh(chain,chainGeometry,[-.41,0,.0],goldEm,3,"links");
  westLink.rotation.set(.10,.55,.21);
  const eastLink=mesh(chain,chainGeometry,[.41,0,.03],blueEm,3,"links");
  eastLink.rotation.set(.83,-.43,-.2);
  badge(concourse,"LINKS YARD",[0,.72,.93],2.48,"#ffe2a4",4,"links");
  const linkDecks=[
    {x:-4.57,z:15.27,yaw:.42,id:"github",label:"GITHUB",line:"SOURCE CODE",mat:blueEm,ink:"#a7cbff"},
    {x:4.57,z:15.27,yaw:-.42,id:"linkedin",label:"LINKEDIN",line:"PROFESSIONAL",mat:eastLight,ink:"#9df1e7"},
    {x:-4.60,z:18.08,yaw:.63,id:"dev",label:"DEV",line:"POSTS",mat:goldEm,ink:"#ffdb8d"},
    {x:4.60,z:18.08,yaw:-.63,id:"medium",label:"MEDIUM",line:"ESSAYS",mat:roseEm,ink:"#ffc0b4"}
  ];
  for(const item of linkDecks){
    if(socialSign){socialSign(item);continue;}
    const shard=group([item.x,0,item.z],0,item.yaw,0),action="link:"+item.id;
    box(shard,[1.95,.15,.88],[0,-.04,0],concrete,0,action);
    box(shard,[.20,1.0,.22],[0,.52,-.12],iron,1,action);
    box(shard,[1.92,1.24,.22],[0,1.62,0],item.mat,2,action);
    box(shard,[1.76,.94,.027],[0,1.63,.126],sign([item.label,item.line],"#1c2731",item.ink,512,272,62),3,action);
    box(shard,[.88,.08,.03],[0,1.068,.131],item.mat,4,action);
  }
  for(const x of [-5.86,5.45]){
    lamp(scene,x,12.04,2.87,copper,lemon);
    lamp(scene,x,19.61,2.73,copper,lemon);
  }
  pool(scene,5.1,[0,-.142,16.87],0xffc061,.31);
  const yardLight=point(0xffb964,18,9,[.30,2.60,17.47]);
  anchor("links",[0,3.65,16.3]);


const brandAnimate=populateYard?.({scene,group});
  return (t,motion)=>{
    chain.rotation.y=.28+(motion?Math.sin(t*.58)*.49:0);
    chain.position.y=1.73+(motion?Math.sin(t*1.2)*.10:0);
    if(yardLight)yardLight.intensity=18+(motion?Math.sin(t*.9)*2.9:0);
    brandAnimate?.(t*1000,motion);
  };
  });
  define("garage",[10.3, 23.1, -19.1, -3.4],()=>{
direction(14.55,-4.93,Math.PI*.5,guideBlue,.85);
    waypost("SIGNAL RUN",12.83,-18.32,1.88,"#c5cdff",Math.PI);
  // Behind the scenes garage: loading rails, a spare cart, and a lifting gantry.
  roof(17,-13,12,12,blueEm,asphalt);
  span("z",15.15,-5.39,4.3,3.55,blueEm);
  railX(scene,11.05,12.88,-7.02);railX(scene,17.45,22.95,-7.02);
  railX(scene,14.56,22.94,-18.95);
  railZ(scene,11.06,-18.93,-7.05);
  railZ(scene,22.94,-18.93,-13.72);railZ(scene,22.94,-9.28,-7.05);
  for(const z of [-9.42,-11.05,-12.68,-14.31])
    mark(scene,.07,.68,[15.18,-.151,z],blueEm);
  const garage=group([17.19,0,-14.58],0,.06,0);
  box(garage,[8.06,.13,5.50],[0,-.077,0],steelBlue,0,"garage");
  box(garage,[7.91,.035,5.29],[0,-.003,0],venueBlue,1);
  for(const x of [-3.79,3.79]){
    box(garage,[.22,3.52,.24],[x,1.64,2.55],steelBlue,2,"garage");
    box(garage,[.22,3.52,.24],[x,1.64,-2.55],steelBlue,2,"garage");
    box(garage,[.22,.25,5.37],[x,3.32,0],steelBlue,3,"garage");
    beam(garage,[x,2.63,1.57],[x,3.32,2.54],.10,venueCream,3,"garage");
    beam(garage,[x,2.63,-1.57],[x,3.32,-2.54],.10,venueCream,3,"garage");
  }
  box(garage,[7.85,2.64,.20],[0,1.22,-2.57],iron,0,"garage");
  box(garage,[8.16,.74,.31],[0,3.28,2.54],venueBlue,3,"garage");
  box(garage,[.82,.08,.04],[-3.33,3.27,2.71],blueEm,4,"garage");
  box(garage,[.82,.08,.04],[3.33,3.27,2.71],blueEm,4,"garage");
  box(garage,[4.77,.61,.042],[0,3.27,2.72],sign(["BUILD GARAGE"],"#283145","#c8dcff",520,85,59),4,"garage");
  for(const z of [-1.9,-.5,.9,2.2]){
    box(garage,[7.53,.12,.20],[0,3.4,z],steelBlue,3,"garage");
    box(garage,[5.66,.055,.12],[0,3.315,z],blueEm,4,"garage");
  }
  box(garage,[6.78,.29,.22],[0,2.76,.44],venueCream,3,"garage");
  const hoist=new T.Group();hoist.position.set(.66,0,.47);garage.add(hoist);
  box(hoist,[.66,.49,.59],[0,2.63,0],palette.orange,3,"garage");
  cyl(hoist,.046,.046,.90,[0,1.94,0],iron,3,"garage",6);
  const hook=mesh(hoist,new T.TorusGeometry(.18,.031,5,software?12:18,Math.PI*1.55),[0,1.40,0],goldEm,4,"garage");
  hook.rotation.z=.68;
  const spare=group([16.47,0,-13.78],0,-.28,0);
  box(spare,[1.38,.31,2.19],[0,.27,0],palette.orange,2,"garage");
  box(spare,[.93,.47,1.01],[.03,.60,.20],venueBlue,3,"garage");
  box(spare,[.87,.25,.025],[.03,.65,.71],palette.ice,4,"garage");
  box(spare,[1.23,.13,.08],[0,.25,1.125],palette.dark,3,"garage");
  for(const x of [-.74,.74])for(const z of [-.72,.72]){
    const tire=cyl(spare,.23,.23,.16,[x,.16,z],palette.black,3,"garage",8);tire.rotation.z=Math.PI/2;
    const hub=cyl(spare,.092,.092,.17,[x,.16,z],venueCream,4,"garage",7);hub.rotation.z=Math.PI/2;
  }
  const crates=group([20.12,0,-14.94],0,.09,0);
  for(const [x,y,z] of [[0,.22,0],[0,.89,0],[1.02,.22,-.10]]){
    box(crates,[.89,.62,.85],[x,y,z],palette.darkwood,2,"garage");
    box(crates,[.07,.64,.03],[x-.25,y,z+.438],venueCream,3,"garage");
    box(crates,[.07,.64,.03],[x+.25,y,z+.438],venueCream,3,"garage");
  }
  const diagram=box(garage,[1.53,.83,.025],[-2.17,1.34,-2.459],sign(["WORKSHOP","BEHIND THE BUILD"],"#253d5a","#bfddff",512,242,47),4,"garage");
  crosswalk(scene,"z",17.19,-11.18,11,blueEm);
  pool(scene,6.6,[17.18,-.141,-11.33],0x79a7ff,.24);
  const garageLight=point(0x8cb6ff,23,10,[17.1,3.24,-13.28]);
  anchor("garage",[16.7,4.25,-14.1]);


return (t,motion)=>{
    hoist.position.x=.66+(motion?Math.sin(t*.74)*.51:0);
    hook.rotation.z=.68+(motion?Math.sin(t*1.33)*.17:0);
    if(garageLight)garageLight.intensity=23+(motion?Math.sin(t*.55)*2.5:0);
  };
  });
  define("radio",[19.3, 35, -5, 7],()=>{
direction(21.47,2.60,0,guidePink,.82);
    waypost("RADIO // 04",21.83,4.39,1.71,"#ffc1b5");
  // East Radio Booth: a giant receiver with moving meter, backlit talkback window and rooftop reflector.
  roof(29,1,12,12,roseEm,westDeck);
  span("x",21.45,2.60,3.74,4.10,roseEm);
  railZ(scene,23.05,-4.9,.48);railZ(scene,23.05,4.73,6.91);
  railX(scene,23.05,26.57,-4.93);railX(scene,31.07,34.95,-4.93);
  railX(scene,23.05,27.45,6.94);railX(scene,31.94,34.95,6.94);
  railZ(scene,34.95,-4.93,6.94);
  for(const x of [24.55,26.17])
    mark(scene,.67,.07,[x,-.151,2.6],roseEm);
  crosswalk(scene,"x",26.57,2.59,9,palette.dust);
  const booth=group([29.51,0,-.56],0,.035,0);
  box(booth,[6.38,.17,4.45],[0,-.066,0],concrete,0,"radio");
  box(booth,[6.04,2.90,3.60],[0,1.38,-.25],venueCream,1,"radio");
  box(booth,[6.23,.20,3.81],[0,2.93,-.25],copper,2,"radio");
  box(booth,[6.46,.13,4.04],[0,3.085,-.18],iron,3,"radio");
  box(booth,[5.83,2.57,.13],[0,1.40,1.60],palette.darkorange,2,"radio");
  box(booth,[3.11,1.11,.10],[-.9,1.87,1.683],iron,3,"radio");
  box(booth,[2.94,.94,.036],[-.9,1.87,1.744],sign(["NIGHT SHIFT RADIO","04 / TALKBACK"],"#24394b","#a5efe7",580,196,49),4,"radio");
  const bands=[];
  for(let i=0;i<7;i++){
    const h=.18+.07*(i%3);
    const meter=box(booth,[.16,h,.025],[-2.08+i*.33,1.27+h/2,1.769],i===6?red:teal,5,"radio");
    bands.push({meter,h,offset:i});
  }
  const receiverKnob=cyl(booth,.45,.45,.13,[1.84,1.52,1.75],palette.dark,4,"radio",software?10:16);
  receiverKnob.rotation.x=Math.PI/2;
  const dial=cyl(booth,.34,.34,.144,[1.84,1.52,1.78],venueCream,5,"radio",software?10:16);
  dial.rotation.x=Math.PI/2;
  const dialMark=box(booth,[.052,.25,.031],[1.84,1.64,1.868],copper,6,"radio");
  for(let i=0;i<4;i++)box(booth,[1.24,.048,.041],[1.44,.87-i*.12,1.68],palette.dark,4,"radio");
  box(booth,[5.80,.064,.078],[0,.24,1.67],teal,4,"radio");
  const flag=group([29.54,0,.94],0,.03,0);
  box(flag,[2.07,.59,.17],[0,3.54,0],roseEm,3,"radio");
  box(flag,[1.88,.47,.027],[0,3.54,.099],sign(["ON AIR"],"#582834","#ffc4ad",480,116,75),4,"radio");
  for(const x of [-.74,.74])beam(flag,[x,3.00,0],[x,3.37,0],.08,iron,2,"radio");
  const roofDish=new T.Group();roofDish.position.set(1.74,3.35,-.72);booth.add(roofDish);
  cyl(roofDish,.10,.22,.58,[0,.15,0],iron,2,"radio",8);
  const dishPivot=new T.Group();dishPivot.position.y=.52;roofDish.add(dishPivot);
  const R=[[0,0],[.28,.07],[.56,.18],[.83,.39],[.88,.44],[.85,.45],[.68,.31],[.42,.15],[0,.046]];
  const dish=mesh(dishPivot,new T.LatheGeometry(R.map(pos=>new T.Vector2(...pos)),software?11:22),[0,0,0],dishIvory,3,"radio");
  dishPivot.rotation.x=.89;
  const pickup=cyl(dishPivot,.04,.077,.60,[0,.36,0],copper,4,"radio",7);
  cyl(dishPivot,.08,.08,.10,[0,.66,0],eastLight,5,"radio",8);
  const mic=group([26.37,0,-2.72],0,.4,0);
  pillaredBadge(mic);
  function pillaredBadge(p){
    box(p,[1.36,.19,.82],[0,-.026,0],iron,0,"radio");
    cyl(p,.054,.10,2.35,[0,1.18,0],steelBlue,1,"radio",7);
    const head=mesh(p,new T.CapsuleGeometry(.214,.31,software?2:4,software?6:10),[0,2.46,0],venueCream,3,"radio");
    head.rotation.z=.28;
    for(const y of [2.42,2.51,2.60])box(p,[.30,.025,.025],[0,y,.154],steelBlue,4,"radio");
  }
  lamp(scene,25.35,4.68,2.91,copper,lemon);
  lamp(scene,33.45,4.73,2.91,venueBlue,teal);
  pool(scene,7.5,[29.26,-.139,2.41],0x70f2d8,.29);
  const radioLight=point(0x7effd7,23,10,[28.79,2.09,1.79]);
  const marqueeLight=point(0xff735b,13,6,[29.56,3.58,1.2]);
  anchor("radio",[29.5,4.45,-.2]);


return (t,motion)=>{
    roofDish.rotation.y=.31+(motion?Math.sin(t*.38)*.76:0);
    dialMark.rotation.z=-.25+(motion?Math.sin(t*1.11)*.44:0);
    for(const {meter,h,offset} of bands){
      const gain=motion?1.05+.46*Math.sin(t*2.85+offset*.77):1;
      meter.scale.y=gain;meter.position.y=1.27+h*gain/2;
    }
    if(radioLight)radioLight.intensity=23+(motion?Math.cos(t*.72)*3.3:0);
    if(marqueeLight)marqueeLight.intensity=13+(motion?Math.cos(t*1.6)*1.4:0);
  };
  });
  define("east-connector",[22.3, 31.1, -13.6, -4.3],()=>{
direction(28.83,-8.22,Math.PI*.5,guideBlue,.82);
  // The rear skyway closes the drive loop (east relay → radio → garage → east relay).
  // Its L-turn uses a broad turning pad. No station meshes intersect its lanes.
  roof(26.775,-11.5,7.95,4.2,blueEm,lane);
  roof(28.84,-7.02,4.24,4.72,blueEm,lane);
  railX(scene,22.86,26.66,-13.56);
  railX(scene,22.86,26.58,-9.42);
  railZ(scene,26.73,-9.39,-4.92);
  railZ(scene,30.89,-13.56,-4.92);
  for(const x of [23.7,25.18,26.66,28.11])
    mark(scene,.85,.065,[x,-.151,-11.5],blueEm);
  for(const z of [-10.41,-8.89,-7.37,-5.86])
    mark(scene,.065,.87,[28.84,-.151,z],blueEm);
  lamp(scene,30.09,-12.83,2.65,venueBlue,teal);
  lamp(scene,30.10,-6.03,2.58,venueBlue,teal);



  });
  define("field",[-39, -19.2, -8.9, 7.2],()=>{
waypost("FIELD LAB",-19.1,.54,1.82,"#a5ede2",.20);
  // Field Lab: two open benches around a larger-than-life terminal phone.
  // The lit display points to real published Termux notes and DSA work.
  const labDeck=m(0x384d58), labEdge=m(0x59697e);
  roof(-31.5,-.8,15,16,eastLight,labDeck);
  span("x",-21.975,2.55,4.55,4.20,mintEm);
  railZ(scene,-38.94,-8.72,7.10);
  railZ(scene,-24.06,-8.72,.34);railZ(scene,-24.06,4.75,7.10);
  railX(scene,-38.96,-32.56,-8.74);railX(scene,-27.07,-24.06,-8.74);
  railX(scene,-38.93,-24.07,7.12);
  for(const x of [-25.38,-27.13,-28.90,-30.65])direction(x,2.56,Math.PI,guideCyan,.78);
  direction(-22.02,2.55,Math.PI,guideCyan,.98);
  for(const z of [-.65,-2.8,-4.9,-7.14])direction(-29.72,z,Math.PI*.5,guideBlue,.78);
  mark(scene,7.65,2.98,[-31.48,-.147,2.55],m(0x3d625f));
  ring(scene,2.41,2.46,[-32.20,-.145,-.75],mintEm,-8,"field");
  ring(scene,2.86,2.89,[-32.20,-.145,-.75],guideCyan,-8);
  const lab=group([-32.22,0,-2.38],0,.12,0);
  box(lab,[4.98,.20,2.95],[0,-.06,.16],steelBlue,0,"field");
  box(lab,[3.72,.13,2.32],[0,.112,.32],iron,1,"field");
  const phone=new T.Group();phone.position.set(0,1.98,.25);phone.rotation.x=-.12;lab.add(phone);
  box(phone,[1.91,3.38,.38],[0,0,0],iron,2,"field");
  box(phone,[1.86,3.32,.061],[0,0,.206],labEdge,3,"field");
  box(phone,[1.62,2.79,.033],[0,.01,.25],sign(["TERMUX LAB","  $ learn","──────"," LINUX ON"," ANDROID"," FIELD NOTES"],"#183b2b","#b5efbf",300,540,36),4,"field");
  box(phone,[.56,.039,.025],[0,1.59,.255],palette.dark,5,"field");
  box(phone,[.54,.045,.025],[0,-1.54,.256],mintEm,5,"field");
  box(phone,[.095,.45,.06],[.976,.69,.02],palette.ice,3,"field");
  box(phone,[.065,.22,.03],[-.98,.30,.02],palette.ice,3,"field");
  const ledSweep=box(phone,[1.36,.031,.02],[0,-1.22,.274],guideCyan,5,"field");
  const cable=new T.Group();lab.add(cable);
  for(const [a,b] of [
    [[.67,.19,.38],[1.42,.19,.85]],
    [[1.42,.19,.85],[2.04,.19,.58]],
    [[2.04,.19,.58],[2.18,.18,-.62]],
    [[2.18,.18,-.62],[1.42,.18,-1.8]]
  ])beam(cable,a,b,.079,guideCyan,2,"field");
  badge(lab,"FIELD LAB",[0,.37,1.71],2.36,"#c0efde",4,"field");
  function rackModule(pos,yaw,label,lines,accent) {
    const station=group(pos,0,yaw,0);
    box(station,[2.38,.14,1.05],[0,.81,0],venueCream,0,"field");
    for(const x of [-1.0,1.0]){
      box(station,[.105,.91,.11],[x,.34,.37],iron,0,"field");
      box(station,[.105,.91,.11],[x,.34,-.39],iron,0,"field");
    }
    box(station,[1.79,1.07,.28],[0,1.39,-.21],labEdge,2,"field");
    box(station,[1.62,.82,.027],[0,1.42,-.054],sign(lines,"#26334a","#cbddf1",540,256,57),3,"field");
    box(station,[1.48,.063,.29],[0,.91,.32],accent,1,"field");
    badge(station,label,[0,2.11,-.07],1.63,"#bfe3de",4,"field");
  }
  rackModule([-35.9,0,-2.93],.21,"DATA STRUCT.",["DATA STRUCTURES","QUEUE / STACK"],mintEm);
  rackModule([-28.25,0,-2.95],-.18,"OPEN NOTES",["TERMINAL NOTES","TERMUX / LINUX"],goldEm);
  lamp(scene,-36.85,2.65,2.6,venueBlue,guideCyan);
  lamp(scene,-25.75,-5.67,2.8,venueBlue,guideCyan);
  pool(scene,6.9,[-32.25,-.139,-.34],0x67e4bb,.26);
  pool(scene,4.7,[-35.9,-.139,-2.2],0x91bdef,.16);
  const labLight=point(0x6cefc6,21,9,[-31.45,2.52,-.82]);
  anchor("field",[-32.25,4,-2.1]);


return (t,motion)=>{
    ledSweep.position.y=motion?-.89+.32*Math.sin(t*1.09):-1.22;
    if(labLight)labLight.intensity=21+(motion?Math.sin(t*.7)*3:0);
  };
  });
  define("west-connector",[-32.5, -27.1, -20.55, -8.3],()=>{

  span("z",-29.775,-14.425,5.25,11.75,blueEm);
  waypost("SIGNAL RUN", -31.84,-12.95,1.75,"#ccddff",.05);
  for(const z of [-10.35,-12.85,-15.35,-17.85,-20.35,-22.65])
    direction(-29.78,z,Math.PI*.5,guideBlue,z<-17?.86:.73);

  });
  define("skyway",[-14.7, 14.5, -24.1, -18.6],()=>{

  // Signal Run launch roof: a timing gantry, staging marks, and two course boards.
  // The northern skyway returns to the Garage, completing a long loop.
  roof(.05,-21.9,28.80,4.40,blueEm,lane);
  roof(12.325,-19.31,4.25,1.22,blueEm,lane);
  railX(scene,-14.24,.24,-24.03);railX(scene,5.76,14.40,-24.03);
  railX(scene,-14.24,10.11,-19.77);
  railZ(scene,14.42,-24.03,-18.82);
  railZ(scene,10.24,-19.72,-18.82);
  for(const x of [-12.67,-9.25,-5.84,-2.42,1,4.42,7.84,11.26]) {
    mark(scene,.83,.065,[x,-.149,-21.9],guideBlue);
    if(x===-9.25||x===1||x===11.26)direction(x,-21.90,0,guideBlue,.86);
  }
  crosswalk(scene,"z",12.22,-20.65,8,guideBlue);
  waypost("GARAGE ROUTE", -15.04,-23.92,1.79,"#d4ddff",0);


  });
  define("race",[-34.1, -13.9, -37.1, -20],()=>{

  roof(-24,-28.5,20,17,blueEm,skyDeck);
  railX(scene,-33.94,-32.56,-20.06);railX(scene,-27.03,-14.06,-20.06);
  railZ(scene,-33.94,-36.91,-20.07);
  railZ(scene,-14.06,-36.91,-24.18);
  railX(scene,-33.94,-14.06,-36.94);
  direction(-28.52,-24.83,0,guideBlue,.83);
  // Track markings and a backlit, pre-race gantry. The whole station opens the race menu.
  const skyline=group([-24.46,0,-31.35],0,-.03,0);
  mark(scene,9.5,5.38,[-24.46,-.147,-31.35],m(0x495369));
  ring(skyline,2.69,2.75,[0,-.144,.46],blueEm,-8,"lookout");
  ring(skyline,2.37,2.39,[0,-.144,.46],guideBlue,-8,"lookout");
  for(const x of [-2.43,2.43]) {
    box(skyline,[.66,.21,.73],[x,-.032,.14],skySteel,0,"lookout");
    box(skyline,[.18,3.74,.23],[x,1.73,.14],skyEdge,2,"lookout");
    box(skyline,[.071,3.46,.035],[x+.092,1.72,.265],blueEm,3,"lookout");
  }
  box(skyline,[5.09,.50,.32],[0,3.69,.14],skySteel,2,"lookout");
  box(skyline,[4.65,.39,.029],[0,3.69,.318],sign(["SIGNAL RUN"],"#2b3651","#dafaec",620,86,64),3,"lookout");
  box(skyline,[3.25,.072,.068],[0,3.36,.292],guideBlue,3,"lookout");
  box(skyline,[2.90,.46,.24],[0,2.84,.14],skySteel,2,"lookout");
  box(skyline,[1.44,.325,.025],[-.48,2.84,.277],sign(["TIME TRIAL"],"#263744","#d0f8ec",500,120,71),3,"lookout");
  const timerLamps=[];
  const timerColors=[roseEm,goldEm,mintEm];
  for(const [i,x] of [.47,.79,1.11].entries()) {
    const lit=box(skyline,[.18,.17,.034],[x,2.84,.277],timerColors[i],3,"lookout");
    timerLamps.push(lit);
  }
  // Checkered staging stripe and lane chevrons use flat geometry to keep the track smooth.
  for(let i=0;i<14;i++)for(let row=0;row<2;row++)
    if((i+row)%2===0)mark(skyline,.21,.21,[-1.385+i*.21,-.145,3.75+row*.21],guideCyan);
  for(const z of [-25.49,-24.65,-23.82])direction(-24.7,z,-Math.PI/2,guideCyan,.47);
  const boards=[
    [-29.72,-31.50,.22,"FIELD SPRINT","#a8e8d9",mintEm],
    [-24.46,-33.93,0,"TIME TRIALS","#c4d7ff",blueEm],
    [-19.32,-31.50,-.22,"NIGHT CIRCUIT","#ffd0ad",roseEm]
  ];
  for(const [x,z,yaw,title,ink,accent] of boards){
    const console3D=group([x,0,z],0,yaw,0);
    const action="lookout";
    box(console3D,[1.49,.13,1.09],[0,-.05,0],skySteel,0,action);
    box(console3D,[.42,1.01,.39],[0,.44,-.03],skySteel,1,action);
    box(console3D,[1.57,.71,.17],[0,1.21,-.035],accent,2,action);
    box(console3D,[1.42,.51,.024],[0,1.23,.063],sign([title],"#28374a",ink,680,190,82),3,action);
  }
  for(const x of [-32.46,-17.16])lamp(scene,x,-28.47,2.71,skySteel,guideBlue);
  pool(scene,7.8,[-24.46,-.138,-30.76],0x95b6ff,.31);
  const skylineLight=point(0x9db8ff,22,10,[-24.2,3.1,-30.75]);
  anchor("lookout",[-24.3,4.3,-30.9]);


return (t,motion)=>{
    for(const [i,led] of timerLamps.entries())led.scale.setScalar(motion?.94+Math.sin(t*.93+i*1.19)*.058:1);
    if(skylineLight)skylineLight.intensity=22+(motion?Math.cos(t*.55)*2.7:0);
  };
  });
  const iris=flat(0xb4b9ff), lime=flat(0xc9f287);
  const routeDeck=m(0x414856), pocketDeck=m(0x3d5359), chessDeck=m(0x564b51);
  function borders(cx,cz,w,d,northGap=null,southGap=null,westGap=null,eastGap=null){
    const x=cx-w/2,X=cx+w/2,z=cz-d/2,Z=cz+d/2;
    const broken=(fn,a,b,line,gap)=>{
      if(!gap)fn(a,b,line);
      else{fn(a,gap[0],line);fn(gap[1],b,line);}
    };
    broken(railAcross,x,X,z,northGap);broken(railAcross,x,X,Z,southGap);
    const along=(a,b,line)=>railZ(scene,line,a,b);
    broken(along,z,Z,x,westGap);broken(along,z,Z,X,eastGap);
  }
  // railX receives the parent first.
  function railAcross(a,b,z){railX(scene,a,b,z);}
  function exhibit(id,x,accent,ink,displayTitle,displayDetail){
    const g=group([x,0,-40.45]);
    const frame=m(id==="pocket"?0x515d81:0x815b4e);
    box(g,[5.02,.16,1.83],[0,-.076,0],palette.dark,0,id);
    box(g,[4.84,.094,.14],[0,-.03,.93],accent,1,id);
    for(const p of [-2.01,2.01])box(g,[.16,2.9,.18],[p,1.25,-.40],frame,2,id);
    box(g,[4.54,.65,.27],[0,2.75,-.39],frame,2,id);
    box(g,[4.25,.46,.025],[0,2.76,-.245],sign([displayTitle],"#253344",ink,670,92,65),3,id);
    box(g,[3.25,1.44,.35],[0,1.44,-.40],frame,2,id);
    box(g,[3.03,1.21,.023],[0,1.44,-.213],sign(id==="pocket"?["TERMUX  >  DEBIAN","OLLAMA  >  TINY LLAMA"]:["1. f3     e5","2. g4     ?"],"#172733",ink,590,230,49),4,id);
    box(g,[3.64,.11,.68],[0,.72,.19],frame,2,id);
    badge(g,displayDetail,[0,.47,.545],2.78,ink,3,id);
    if(id==="chess"){
      for(let i=0;i<64;i++){
        const row=Math.floor(i/8),col=i%8;
        if((col+row)%2===0)mark(g,.34,.34,[-1.24+col*.355,-.149,1.18+row*.355],accent);
      }
      const base=frame, height=1.03;
      for(const cx of [-2.12,2.12]){
        cyl(g,.30,.40,.16,[cx,-.07,1.65],base,1,id,8);
        cyl(g,.18,.25,.63,[cx,.31,1.65],base,1,id,8);
        cyl(g,.28,.19,.21,[cx,.72,1.65],accent,2,id,8);
        if(cx<0){box(g,[.1,.24,.10],[cx,height,1.65],accent,3,id);box(g,[.28,.09,.10],[cx,height,1.65],accent,3,id);}
        else{const top=mesh(g,new T.OctahedronGeometry(.155),[cx,.94,1.65],accent,3,id);top.rotation.y=.3;}
      }
    }else{
      for(const px of [-1.38,1.38])box(g,[.16,.61,.027],[px,1.37,-.188],accent,5,id);
      const phone=new T.Group();g.add(phone);phone.position.set(-2.14,.95,1.55);phone.rotation.set(-.22,.21,-.085);
      box(phone,[.84,1.58,.18],[0,0,0],frame,3,id);
      box(phone,[.71,1.28,.02],[0,0,.10],sign(["> DEBIAN","  TINY LLAMA"],"#182638",ink,240,420,30),4,id);
      box(phone,[.24,.04,.03],[0,-.72,.104],accent,5,id);
      for(let i=0;i<4;i++)mark(g,.16,1.7,[.72+i*.38,-.148,2],accent);
    }
    anchor(id,[x,3.45,-40.20]);
  }
  define("maker-entry",[.2,5.8,-29,-23.45],()=>{
    roof(3,-26.22,5.54,5.60,iris,routeDeck);
    direction(3,-26.3,Math.PI/2,iris,.76);
    for(const x of [.28,5.72])railZ(scene,x,-28,-24);
    waypost("MAKER MILE",.34,-23.75,1.76,"#dadaff");
  });
  define("pocket",[-4.1,10.16,-45.1,-27.8],()=>{
    roof(3,-36.5,14,17,iris,pocketDeck);
    borders(3,-36.5,14,17,null,[.24,5.76],null,[-38.77,-33.23]);
    for(const z of [-30.25,-33,-35.5])direction(3,z,Math.PI/2,iris,.76);
    direction(7.1,-36,0,iris,.76);
    exhibit("pocket",3,iris,"#c7d4ff","POCKET LAB","TINY LLAMA");
  });
  define("maker-span",[9.2,20.8,-38.8,-33.2],()=>{
    roof(15,-36,11.4,5.54,iris,routeDeck);
    for(const z of [-38.73,-33.27])railX(scene,10,20,z);
    for(const x of [11.5,14.9,18.4])direction(x,-36,0,iris,.76);
    waypost("CHESS ARCADE",13.4,-38.64,1.76,"#e5ffc3");
  });
  define("chess",[19.9,35.1,-45.1,-27.8],()=>{
    roof(27.5,-36.5,15,17,lime,chessDeck);
    borders(27.5,-36.5,15,17,null,[26.71,30.68],[-38.77,-33.23]);
    direction(22.5,-36,0,iris,.76);direction(28.7,-31,-Math.PI/2,lime,.76);
    exhibit("chess",27.5,lime,"#e6f7b7","CHESS ARCADE","PYTHON / PGN");
  });
  define("maker-return",[26.6,30.8,-28.75,-12.7],()=>{
    roof(28.7,-20.7,4.05,16.0,lime,routeDeck);
    for(const x of [26.71,30.69])railZ(scene,x,-28,-13.25);
    for(const z of [-26.8,-23.5,-20.2,-16.8])direction(28.7,z,-Math.PI/2,lime,.76);
    waypost("RADIO / RETURN",30.65,-16,1.76,"#e5ffc3");
  });
  define("far-skyline",[-43, 4, -49, -42],()=>{

  // A distant second skyline lies beyond the new roof; no collisions or personal claims.
  const slit=new T.PlaneGeometry(1.24,.08);
  for(let i=0;i<11;i++){
    const x=-43+i*4.4,h=1.9+((i*43)%17)*.42,z=-46-(i%3)*3.65;
    box(scene,[3.22,h,3.98],[x,h/2-3.08,z],i%3===1?steelBlue:stone,-21);
    for(let row=0;row<2;row++){
      const y=-1.04+row*1.2;
      if(y<h-3.21)mesh(scene,slit,[x+.24,y,z+2.01],i%4===0?guideGold:guideBlue,-20);
    }
  }



  });
  function setActive(layer,active){
    if(active===layer.active)return false;
    if(active){load(layer);worldScene.add(layer.root);}
    else if(layer.root)worldScene.remove(layer.root);
    layer.active=active;
    return true;
  }
  function animateDistrict(ms,motion=true){
    const seconds=Number.isFinite(ms)?ms*.001:0;
    for(const layer of layers.values())if(layer.active)layer.animate?.(seconds,motion);
  }
  if(!lazy){
    for(const layer of layers.values())setActive(layer,true);
    return animateDistrict;
  }
  return {layers,setActive,animate:animateDistrict};
}
