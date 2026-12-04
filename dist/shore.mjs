import {SHORE_CONNECTOR, SHORE_GROUND} from "./roam.mjs?v=garage2";

const grassLeft=23.8, grassRight=29.0, grassNorth=15.1, grassSouth=24.1;
const sandLeft=32.4;
const topped=(x,z,r)=>x>=r[0]&&x<=r[1]&&z>=r[2]&&z<=r[3];
const soil=(x,z)=>x>=grassLeft&&x<=grassRight&&z>=grassNorth&&z<=grassSouth;
export function shoreSpeed(x,z){
  if(!topped(x,z,SHORE_GROUND))return 1;
  if(x>=sandLeft)return .73;
  return soil(x,z)?.88:1;
}
export const SHORE_PROPS=[
  [26.38,24.67],[33.72,16.51],[34.10,24.5]
];
const NEAR=[20,40,11,31], GROW_WAIT=3300, GROW_FOR=520, REOPEN=3600, POP_FOR=520;
export function createShore({T,scene,box,mesh,flat,m,lowDetail=false}){
  const root=new T.Group(),pop=new T.Group(),sprigs=new T.Group();
  root.name="Lakeside Yard";scene.add(root);root.add(sprigs,pop);
  const edge=m(0x2f484d),asphalt=m(0x35434c),sand=m(0xa18759),grass=m(0x405842);
  const plank=m(0x755d46),pool=flat(0x244757),foam=flat(0x54858c),gold=flat(0xebbf74);
  const mutedGold=m(0xa89265),light=flat(0xffd994),trim=m(0x5d7473);
  const mint=m(0x639073),warm=m(0xc98656),tape=flat(0xe8cb8a);
  function slab(r){const [a,b,c,d]=r;box(root,[b-a,.47,d-c],[(a+b)/2,-.445,(c+d)/2],edge,-12);}
  function surface(r,mat,y=-.197,h=.077,layer=-10){
    const [a,b,c,d]=r;return box(root,[b-a,h,d-c],[(a+b)/2,y,(c+d)/2],mat,layer);
  }
  slab(SHORE_CONNECTOR);slab(SHORE_GROUND);
  surface(SHORE_CONNECTOR,asphalt);
  surface(SHORE_GROUND,plank);
  surface([29.20,32.28,13.96,26.23],asphalt,-.146,.022,-9);
  surface([grassLeft,grassRight,grassNorth,grassSouth],grass,-.143,.022,-9);
  surface([sandLeft,35.60,14.25,26.60],sand,-.145,.025,-9);
  // Water is a handful of opaque surfaces, not a shader, reflection pass,
  // or particle system. The slight coastline steps echo low-poly scenery.
  surface([35.69,41.10,12.3,28.2],pool,-.67,.22,-11);
  for(const [z,from,to] of [[14.5,35.75,40.2],[18.04,36.42,40.82],[22.05,35.77,39.72],[26.24,36.61,40.91]])
    surface([from,to,z,z+.12],foam,-.554,.025,-9);
  for(const x of [27.53,31.84]){
    box(root,[.08,.10,7.16],[x,.44,10.44],trim,0);
    for(const z of [7.16,10.55,13.73])box(root,[.12,.63,.12],[x,.15,z],edge,0);
  }
  // Amber bollards and dash markings guide the player to and from the shared road.
  for(const z of [7.8,9.5,11.2,12.9,15.2,17.2,19.2,21.2,23.2,25.2])
    box(root,[.075,.016,.78],[30.59,-.126,z],mutedGold,-9);
  for(const [x,z] of [[27.5,14.52],[31.96,14.51],[23.27,14.33],[23.29,26.83],[32.11,26.91],[35.55,26.87]]){
    box(root,[.17,.55,.17],[x,.15,z],edge,1);
    box(root,[.18,.13,.18],[x,.46,z],light,2);
  }
  for(const z of [15.2,18.25,21.3,24.35,26.5])
    box(root,[.12,.15,.47],[35.70,.001,z],gold,-5);
  for(const x of [25.4,28.45,31.5,34.55])
    box(root,[1.12,.19,.12],[x,-.054,27.11],trim,-3);

  // Stepped, sparse crossed tufts, all sharing one geometry. Only the small
  // cells near the tires can enter the timed restore table.
  const material=m(0x6d985b);material.side=T.DoubleSide;
  const spacing=lowDetail?1.25:.90;
  const cols=Math.floor((grassRight-grassLeft)/spacing),rows=Math.floor((grassSouth-grassNorth)/spacing);
  const verts=[];
  for(const [x,z] of [[-.28,-.18],[.24,-.24],[.27,.26],[-.27,.22],[0,.1]]){
    verts.push(x-.065,0,z,x+.065,0,z,x+.02,.25,z+.02,
      x,0,z-.060,x,0,z+.060,x+.014,.24,z-.015);
  }
  const grassGeo=new T.BufferGeometry();
  grassGeo.setAttribute("position",new T.Float32BufferAttribute(verts,3));grassGeo.computeVertexNormals();
  const tiles=[],cuts=new Map();
  for(let iz=0;iz<rows;iz++)for(let ix=0;ix<cols;ix++){
    const x=grassLeft+(ix+.54)*spacing,z=grassNorth+(iz+.54)*spacing;
    const tuft=mesh(sprigs,grassGeo,[x,-.126,z],material,-6);
    tuft.scale.set(1,.87+((ix*7+iz*5)%5)*.12,1);tuft.rotation.y=(ix*7+iz*11)%9;
    tiles.push({x,z,tuft,fullHeight:tuft.scale.y});
  }

  const crates=SHORE_PROPS.map(([x,z],i)=>{
    const standing=new T.Group();standing.position.set(x,-.12,z);pop.add(standing);
    const color=i%2?mint:warm;
    box(standing,[.69,.51,.62],[0,.255,0],color,1);
    for(const offset of [-.20,.20])box(standing,[.088,.52,.028],[offset,.26,.318],tape,2);
    box(standing,[.7,.07,.61],[0,.516,0],trim,2);
    const shards=[];
    for(let k=0;k<(lowDetail?4:6);k++){
      const bit=box(pop,[.14,.07,.17],[x,.18,z],k%2?color:tape,3);
      bit.visible=false;shards.push(bit);
    }
    return {x,z,standing,shards,brokenAt:null};
  });

  let previousX,previousZ;
  function update({x,z},now,moving=false){
    let changed=false,animating=false,nextAt=Infinity;
    const near=topped(x,z,NEAR);
    const dx=x-(previousX??x),dz=z-(previousZ??z);
    previousX=x;previousZ=z;
    if(near&&moving&&x>grassLeft-1&&x<grassRight+1&&z>grassNorth-1&&z<grassSouth+1){
      const ix=Math.floor((x-grassLeft)/spacing),iz=Math.floor((z-grassNorth)/spacing);
      for(let r=Math.max(0,iz-1);r<=Math.min(rows-1,iz+1);r++)
        for(let c=Math.max(0,ix-1);c<=Math.min(cols-1,ix+1);c++){
          const index=r*cols+c, tile=tiles[index];
          if((x-tile.x)**2+(z-tile.z)**2>(spacing*.65)**2)continue;
          if(tile.tuft.visible){tile.tuft.visible=false;changed=true;}
          cuts.set(index,now+GROW_WAIT);
        }
    }
    for(const [index,growAt] of cuts){
      const tile=tiles[index];
      if(now<growAt){nextAt=Math.min(nextAt,growAt);continue;}
      if(!near||lowDetail||now>=growAt+GROW_FOR){
        tile.tuft.visible=true;tile.tuft.scale.y=tile.fullHeight;cuts.delete(index);changed=near||changed;
      }else{
        tile.tuft.visible=true;
        tile.tuft.scale.y=tile.fullHeight*Math.max(.06,(now-growAt)/GROW_FOR);
        changed=true;animating=true;
      }
    }
    for(const crate of crates){
      const distance=(x-crate.x)**2+(z-crate.z)**2;
      if(near&&moving&&distance<.65&&crate.brokenAt===null){
        crate.brokenAt=now;crate.standing.visible=false;changed=true;
      }
      if(crate.brokenAt===null)continue;
      const age=now-crate.brokenAt;
      if(age<POP_FOR&&near){
        const ease=age/POP_FOR;
        for(let i=0;i<crate.shards.length;i++){
          const bit=crate.shards[i],angle=i*Math.PI*2/crate.shards.length;
          bit.visible=true;bit.position.set(crate.x+Math.cos(angle)*ease*.82+dx*.17,.11+Math.sin(ease*Math.PI)*.51,crate.z+Math.sin(angle)*ease*.82+dz*.17);
          bit.rotation.set(ease*5,angle,ease*4);bit.scale.setScalar(1-ease*.7);
        }
        changed=true;animating=true;
      }else{
        for(const bit of crate.shards)if(bit.visible){bit.visible=false;changed=near||changed;}
        if(age>=REOPEN&&distance>=1.69){crate.brokenAt=null;crate.standing.visible=true;changed=near||changed;}
        else if(age<REOPEN)nextAt=Math.min(nextAt,crate.brokenAt+REOPEN);
      }
    }
    return {changed,animating,nextAt};
  }
  return {update,root,sprigs,pop};
}
