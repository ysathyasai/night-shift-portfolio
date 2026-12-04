// A deterministic city under the playable roofs. Collision and station data
// remain in the existing driving map; these are visual meshes only.
const STREET=-13.5;
const COLORS=[0x243c4a,0x304750,0x394c55,0x354358,0x3a525b];
const WINDOWS=[0xc39d65,0xe4b876,0x75b6bd];
function random(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
export function skylinePlan(light){
  const rng=random(0x2340),blocks=[];
  // Real gaps between blocks create parallax. Keep the entire playable core clear.
  for(const [x0,z0,count,dx,dz,depth] of [
    [-51,-52,11,10,0,0],[-63,-65,12,11,0,1],[-74,-82,13,12,0,2],
    [-48,-47,7,0,10,0],[43,-47,7,0,10,0],[-60,-49,5,0,14,1],[56,-46,5,0,14,1]
  ]){
    for(let i=0;i<count;i++){
      const skip=light&&depth>0&&i%2!==0;
      const x=x0+i*dx+(rng()-.5)*2,z=z0+i*dz+(rng()-.5)*2;
      const w=4.0+rng()*3.7,d=3.7+rng()*4.0,h=5+rng()*(depth===0?18:25),tone=Math.floor(rng()*COLORS.length);
      if(!skip)blocks.push({x,z,w,d,h,tone,depth});
    }
  }
  return blocks;
}
function setUpBatch(T, root, materials, paintLayer){
  // Six faces per cuboid, indexed and grouped by material, not one draw call per building.
  const source=new T.BoxGeometry(1,1,1);
  const xyz=source.attributes.position, normals=source.attributes.normal, index=source.index;
  const groups=materials.map(()=>({positions:[],normals:[],indices:[]}));
  return {
    box(x,y,z,w,h,d,tone=0){
      const a=groups[tone],start=a.positions.length/3;
      for(let i=0;i<xyz.count;i++){
        a.positions.push(x+w*xyz.getX(i),y+h*xyz.getY(i),z+d*xyz.getZ(i));
        a.normals.push(normals.getX(i),normals.getY(i),normals.getZ(i));
      }
      for(let i=0;i<index.count;i++)a.indices.push(start+index.getX(i));
    },
    pane(x,y,z,w,h,tone,side=false){
      const a=groups[tone],base=a.positions.length/3;
      for(const [u,v] of [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]){
        a.positions.push(side?x:x+w*u,y+h*v,side?z-w*u:z);
        a.normals.push(side?1:0,0,side?0:1);
      }
      a.indices.push(base,base+1,base+2,base,base+2,base+3);
    },
    finish(){
      for(let i=0;i<groups.length;i++){
        const g=groups[i];if(!g.indices.length)continue;
        const geo=new T.BufferGeometry();
        geo.setAttribute("position",new T.Float32BufferAttribute(g.positions,3));
        geo.setAttribute("normal",new T.Float32BufferAttribute(g.normals,3));
        geo.setIndex(g.indices);geo.computeBoundingSphere();
        const mesh=new T.Mesh(geo,materials[i]);mesh.userData.paintLayer=paintLayer;root.add(mesh);
      }
      source.dispose();
    }
  };
}
const chunkId=(x,z)=>Math.floor(x/24)+":"+Math.floor(z/24);
const bridgePoints=[
  [-9,2.6,0],[9,2.6,0],[0,7.4,1],[-22,2.6,0],[15.2,-5.2,1],
  [-29.8,-14,1],[0,-22,0],[15,-36,0],[28.7,-22,1]
];
export function addCity(T,scene,floors,{light=false}={}){
  const skyline=new T.Group(), detailRoot=new T.Group(), beacons=new T.Group();
  scene.add(skyline,detailRoot,beacons);
  const plain=color=>new T.MeshBasicMaterial({color});
  const wall=color=>new T.MeshStandardMaterial({color,roughness:1});
  const walls=COLORS.map(wall), windows=WINDOWS.map(plain);
  const groups=new Map(), detailCache=new Map();
  for(const tower of skylinePlan(light)){
    const id=chunkId(tower.x,tower.z);
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id).push(tower);
  }
  // Street bed and block spacing show that the roofs are elevated, even
  // when the device is using the Canvas fallback.
  const ground=setUpBatch(T,skyline,[plain(0x17313b),plain(0x213e48),plain(0x7e7759)],-18);
  ground.box(0,STREET-.32,-24,167,.45,134);
  for(const x of [-42,-19,10,40])ground.box(x,STREET-.06,-23,3.4,.035,130,1);
  for(const z of [-49,-23,9,25])ground.box(0,STREET-.061,z,165,.035,3.8,1);
  for(const x of [-42,-19,10,40])for(const z of [-49,-23,9,25])ground.box(x,STREET-.025,z,.19,.04,1.9,2);
  ground.finish();

  const supports=setUpBatch(T,skyline,walls,-16);
  for(const [l,r,n,s] of floors){
    if(Math.min(r-l,s-n)<7)continue;
    const x=(l+r)/2,z=(n+s)/2,w=r-l,d=s-n;
    supports.box(x,(STREET-.8)/2,z,w*.77,-STREET-.8,d*.76,0);
    supports.box(x,-3.45,z,w*.79,.19,d*.78,2);
    supports.box(x,-8.65,z,w*.79,.16,d*.78,1);
  }
  supports.finish();

  for(const towers of groups.values()){
    const body=setUpBatch(T,skyline,walls,-13), lights=setUpBatch(T,skyline,windows,-8);
    for(const {x,z,w,d,h,tone,depth} of towers){
      const roof=STREET+h;
      body.box(x,STREET+h*.5,z,w,h,d,tone);
      body.box(x,roof+.12,z,w*1.035,.24,d*1.035,(tone+2)%walls.length);
      if(!depth&&h>=15){
        body.box(x-w*.12,roof+1.35,z,w*.58,2.7,d*.62,(tone+1)%walls.length);
        lights.box(x-w*.12,roof+2.74,z,.23,.13,.23,1);
      }
      // A handful of brighter windows survive the very wide welcome shot.
      for(let row=0;row<(light?2:4);row++){
        const y=roof-1.35-row*1.33;
        lights.pane(x+((row%2)*2-1)*w*.20,y,z+d*.5+.02,w*.23,.18,row%3);
        if(!light||row===0)lights.pane(x+w*.5+.02,y,z-d*.15,d*.27,.18,(row+1)%3,true);
      }
    }
    body.finish();lights.finish();
  }

  // Original silhouettes: the four-tower arcade and the radio spire are
  // local orientation cues, not interactive structures or new roads.
  const landmarks=setUpBatch(T,skyline,[wall(0x61605b),wall(0x385863),wall(0x576965)],-12);
  const crowns=setUpBatch(T,skyline,[plain(0xe1b26d),plain(0x82ccd0)],0);
  const arcade={x:-36,z:-59};
  landmarks.box(arcade.x,-4.8,arcade.z,10,5.7,7,0);
  for(const x of [arcade.x-4.4,arcade.x+4.4])for(const z of [arcade.z-3,arcade.z+3]){
    landmarks.box(x,-.2,z,1.36,20,1.36,0);
    landmarks.box(x,6.95,z,2.06,.47,2.06,2);
    landmarks.box(x,10.55,z,1.82,1.46,1.82,0);
    landmarks.box(x,11.6,z,.88,.81,.88,0);
    crowns.box(x,12.12,z,.31,.21,.31);
  }
  landmarks.box(40,1,-58,4.4,29,4.4,1);
  landmarks.box(40,11.8,-58,7.5,2.1,7.5,2);
  landmarks.box(40,16.8,-58,.35,9.5,.35,2);
  crowns.box(40,21.6,-58,.42,.4,.42,1);
  crowns.box(40,13.0,-58,5,.25,.18,1);
  landmarks.finish();crowns.finish();

  function detailFor(towers){
    const group=new T.Group(), additions=setUpBatch(T,group,windows,-7);
    for(const b of towers){
      const rng=random(Math.round((b.x+104)*513+(b.z+104)*170));
      const rows=Math.min(light?4:7,Math.floor(b.h/1.35));
      for(let row=0;row<rows;row++)for(let col=0;col<(light?3:5);col++){
        if(rng()>.52)continue;
        const y=STREET+b.h-2.1-row*1.09,x=b.x+(col-(light?1:2))*b.w*.16;
        additions.pane(x,y,b.z+b.d*.5+.025,.26,.27,Math.floor(rng()*3));
      }
    }
    additions.finish();
    return group;
  }
  const spark=new T.BoxGeometry(.20,.035,.13), calm=plain(0x88a079),bright=plain(0xd9fda6);
  const rows=bridgePoints.map(([x,z,axis])=>{
    return Array.from({length:5},(_,i)=>{
      const a=new T.Mesh(spark,calm),offset=(i-2)*.53;
      a.position.set(x+(axis?.78:offset),-.141,z+(axis?offset:-.78));
      a.userData.paintLayer=-7;beacons.add(a);
      return a;
    });
  });
  let detailCell="";
  function update(x,z,{overview,motion,now}){
    const id=overview?"":chunkId(x,z);
    if(id!==detailCell){
      detailCell=id;detailRoot.clear();
      if(id){
        const [a,b]=id.split(":").map(Number);
        for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
          if(light&&Math.abs(dx)+Math.abs(dz)>1)continue;
          const key=(a+dx)+":"+(b+dz), towers=groups.get(key);
          if(!towers)continue;
          if(!detailCache.has(key))detailCache.set(key,detailFor(towers));
          detailRoot.add(detailCache.get(key));
        }
      }
    }
    for(let j=0;j<bridgePoints.length;j++){
      const [cx,cz]=bridgePoints[j],distSq=(x-cx)**2+(z-cz)**2;
      const near=!overview&&distSq<56;
      const active=motion&&near?Math.floor(now/145)%5:2;
      for(let i=0;i<5;i++){
        const lamp=rows[j][i];lamp.visible=near;lamp.material=i===active?bright:calm;
      }
    }
  }
  return {update,skyline,detailRoot,beacons};
}
