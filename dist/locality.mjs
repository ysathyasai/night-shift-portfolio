// Bounds use world X/Z coordinates. Rent render time only for the blocks around
// the cart or camera target. A wider removal radius avoids flicker at a seam.
export function boxDistance(x,z,[left,right,north,south]){
  return Math.hypot(Math.max(left-x,0,x-right),Math.max(north-z,0,z-south));
}
export function updateLocality(district,{x,z},{x:lookX,z:lookZ},{radius=10,margin=4}={}){
  let changed=false;
  for(const layer of district.layers.values()){
    const distance=Math.min(boxDistance(x,z,layer.bounds),boxDistance(lookX,lookZ,layer.bounds));
    if(district.setActive(layer,distance<=radius+(layer.active?margin:0)))changed=true;
  }
  return changed;
}
