import {canDrive,DRIVE_FLOORS,DRIVE_OBSTACLES} from "./roam.mjs?v=nitro2";

// A compact, lazily allocated navigation grid derived from the cart's actual
// collision map. Drawn arrows and the map share the same ordered route.
const STEP=.5;
const x0=Math.floor(Math.min(...DRIVE_FLOORS.map(r=>r[0]))),z0=Math.floor(Math.min(...DRIVE_FLOORS.map(r=>r[2])));
const W=1+Math.ceil((Math.max(...DRIVE_FLOORS.map(r=>r[1]))-x0)/STEP);
const H=1+Math.ceil((Math.max(...DRIVE_FLOORS.map(r=>r[3]))-z0)/STEP);
const at=i=>({x:x0+(i%W)*STEP,z:z0+Math.floor(i/W)*STEP});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
let grid;
const boundaries=[...DRIVE_FLOORS,...DRIVE_OBSTACLES];

export function clearSegment(a,b){
  const dx=b.x-a.x,dz=b.z-a.z, cuts=[0,1];
  const lowX=Math.min(a.x,b.x),highX=Math.max(a.x,b.x);
  const lowZ=Math.min(a.z,b.z),highZ=Math.max(a.z,b.z);
  for(const [x1,x2,z1,z2] of boundaries){
    if(x2<lowX||x1>highX||z2<lowZ||z1>highZ)continue;
    if(dx)for(const x of [x1,x2])if(x>lowX&&x<highX)cuts.push((x-a.x)/dx);
    if(dz)for(const z of [z1,z2])if(z>lowZ&&z<highZ)cuts.push((z-a.z)/dz);
  }
  cuts.sort((x,y)=>x-y);
  for(let i=0;i<cuts.length;i++){
    const t=cuts[i], mid=i?(t+cuts[i-1])/2:t;
    if(!canDrive(a.x+dx*t,a.z+dz*t)||!canDrive(a.x+dx*mid,a.z+dz*mid))return false;
  }
  return true;
}
function makeGrid(){
  const open=new Uint8Array(W*H),edges=Array(W*H);
  for(let i=0;i<open.length;i++){const p=at(i);open[i]=Number(canDrive(p.x,p.z));}
  for(let i=0;i<open.length;i++){
    if(!open[i])continue;
    const x=i%W,z=Math.floor(i/W),p=at(i),neighbors=[];
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
      const a=x+dx,b=z+dz,j=b*W+a;
      if(a>=0&&a<W&&b>=0&&b<H&&open[j]&&clearSegment(p,at(j)))neighbors.push([j,dx&&dz?Math.SQRT1_2:STEP]);
    }
    edges[i]=neighbors;
  }
  return {open,edges};
}
function attach(p){
  const x=Math.round((p.x-x0)/STEP),z=Math.round((p.z-z0)/STEP),candidates=[];
  for(let a=Math.max(0,x-2);a<=Math.min(W-1,x+2);a++)for(let b=Math.max(0,z-2);b<=Math.min(H-1,z+2);b++){
    const i=b*W+a;
    if(!grid.open[i])continue;
    const q=at(i);
    if(clearSegment(p,q))candidates.push([i,dist(p,q)]);
  }
  return candidates.sort((a,b)=>a[1]-b[1]);
}
class Heap{
  data=[];
  push(v){
    const a=this.data;let i=a.length;a.push(v);
    while(i){const p=Math.floor((i-1)/2);if(a[p][1]<=v[1])break;a[i]=a[p];i=p;}
    a[i]=v;
  }
  pop(){
    const a=this.data,root=a[0],end=a.pop();if(!a.length)return root;
    let i=0;while(i*2+1<a.length){
      let c=i*2+1;if(c+1<a.length&&a[c+1][1]<a[c][1])c++;
      if(a[c][1]>=end[1])break;a[i]=a[c];i=c;
    }
    a[i]=end;return root;
  }
}
export function findRoute(start,goal){
  return searchRoute(start,goal,dist);
}

// Reuse exactly the production graph and search. The zero-heuristic baseline
// keeps all other choices (including endpoint attachments and direct paths).
export function measureRouteSearch(start,goal,{dijkstra=false}={}){
  const stats={cost:null,expansions:0,direct:false};
  const route=searchRoute(start,goal,dijkstra?()=>0:dist,stats);
  return {...stats,route};
}

function searchRoute(start,goal,heuristic,stats){
  if(!start||!goal||!canDrive(start.x,start.z)||!canDrive(goal.x,goal.z))return null;
  if(clearSegment(start,goal)){
    if(stats){stats.direct=true;stats.cost=dist(start,goal);}
    return [{x:start.x,z:start.z},{x:goal.x,z:goal.z}];
  }
  grid??=makeGrid();
  const starts=attach(start),finishes=new Map(attach(goal));
  if(!starts.length||!finishes.size)return null;
  const costs=new Float64Array(W*H);costs.fill(Infinity);
  const previous=new Int32Array(W*H);previous.fill(-1);
  const heap=new Heap();
  for(const [i,cost] of starts){costs[i]=cost;heap.push([i,cost+heuristic(at(i),goal),cost]);}
  let best=Infinity,end=-1;
  while(heap.data.length){
    const [i,score,cost]=heap.pop();
    if(score>=best)break;
    if(cost!==costs[i])continue;
    if(stats)stats.expansions++;
    const finalStep=finishes.get(i);
    if(finalStep!==undefined&&cost+finalStep<best){best=cost+finalStep;end=i;}
    for(const [j,moveCost] of grid.edges[i]){
      const next=cost+moveCost;
      if(next>=costs[j])continue;
      costs[j]=next;previous[j]=i;heap.push([j,next+heuristic(at(j),goal),next]);
    }
  }
  if(end<0)return null;
  if(stats)stats.cost=best;
  const route=[{x:goal.x,z:goal.z}];
  for(let i=end;i>=0;i=previous[i])route.push(at(i));
  route.push({x:start.x,z:start.z});route.reverse();
  const reduced=[route[0]];
  for(let i=0;i<route.length-1;){
    let j=Math.min(route.length-1,i+38);
    while(j>i+1&&!clearSegment(route[i],route[j]))j--;
    if(dist(route[i],route[j])>.015)reduced.push(route[j]);
    i=j;
  }
  return reduced.length>=2?reduced:[route[0],route.at(-1)];
}
export function traceRoute(route,pos){
  let closest=Infinity,length=0,progress=0;
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],dx=b.x-a.x,dz=b.z-a.z,l=dist(a,b);
    if(l===0)continue;
    const s=Math.max(0,Math.min(1,((pos.x-a.x)*dx+(pos.z-a.z)*dz)/(l*l)));
    const gap=dist(pos,{x:a.x+dx*s,z:a.z+dz*s});
    if(gap<closest){closest=gap;progress=length+l*s;}
    length+=l;
  }
  return {offset:closest,progress,length};
}
export function atDistance(route,d){
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],l=dist(a,b);
    if(l===0)continue;
    if(d<=l){const t=Math.max(0,d/l);return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,dx:(b.x-a.x)/l,dz:(b.z-a.z)/l};}
    d-=l;
  }
  return null;
}
