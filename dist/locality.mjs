// Bounds use world X/Z coordinates. Hysteresis avoids flicker at a seam.
const CELL=12, NONE=[], states=new WeakMap();
const cell=n=>Math.floor(n/CELL);

function distanceSquared(x,z,[left,right,north,south]){
  const dx=Math.max(left-x,0,x-right),dz=Math.max(north-z,0,z-south);
  return dx*dx+dz*dz;
}
export function boxDistance(x,z,bounds){
  return Math.sqrt(distanceSquared(x,z,bounds));
}

// Index each district into every grid cell its padded bounds touch. Looking
// up two cells gives a conservative shortlist; circles are tested exactly.
export function indexDistricts(layers,padding){
  const columns=new Map();
  for(const layer of layers){
    const [left,right,north,south]=layer.bounds;
    for(let ix=cell(left-padding);ix<=cell(right+padding);ix++){
      if(!columns.has(ix))columns.set(ix,new Map());
      const column=columns.get(ix);
      for(let iz=cell(north-padding);iz<=cell(south+padding);iz++){
        if(!column.has(iz))column.set(iz,[]);
        column.get(iz).push(layer);
      }
    }
  }
  return (x,z)=>columns.get(cell(x))?.get(cell(z))??NONE;
}

export function updateLocality(district,{x,z},{x:lookX,z:lookZ},{radius=10,margin=4}={}){
  const exit=radius+margin;
  let state=states.get(district);
  if(!state||state.padding!==exit||state.size!==district.layers.size){
    const layers=[...district.layers.values()];
    state={padding:exit,size:layers.length,near:indexDistricts(layers,exit),active:new Set(layers.filter(l=>l.active))};
    states.set(district,state);
  }
  const {near,active}=state;
  let changed=false;
  // Existing layers may be outside both cells after a teleport or camera cut.
  for(const layer of active){
    if(distanceSquared(x,z,layer.bounds)>exit*exit&&distanceSquared(lookX,lookZ,layer.bounds)>exit*exit){
      changed=district.setActive(layer,false)||changed;
      active.delete(layer);
    }
  }
  const a=near(x,z),b=near(lookX,lookZ),threshold=radius*radius;
  function enter(layer){
    if(active.has(layer))return;
    if(distanceSquared(x,z,layer.bounds)<=threshold||distanceSquared(lookX,lookZ,layer.bounds)<=threshold){
      changed=district.setActive(layer,true)||changed;
      active.add(layer);
    }
  }
  for(const layer of a)enter(layer);
  if(b!==a)for(const layer of b)if(!a.includes(layer))enter(layer);
  return changed;
}
