export const START={x:-.4,z:4.45};
export const STATIONS=[
 {id:"projects",name:"Workbench",x:.45,z:1.65},
 {id:"writing",name:"Bookshelf",x:-4.9,z:.47},
 {id:"about",name:"Observatory",x:-14.2,z:1.65},
 {id:"contact",name:"Relay Terrace",x:12.1,z:2.6},
 {id:"links",name:"Links Yard",x:0,z:13.45},
 {id:"garage",name:"Build Garage",x:15.2,z:-10.15},
 {id:"radio",name:"Radio Booth",x:27.6,z:2.65},
 {id:"field",name:"Field Lab",x:-30.2,z:2.65},
 {id:"lookout",name:"Signal Run",x:-24.7,z:-27},
 {id:"pocket",name:"Pocket Lab",x:3,z:-34.3},
 {id:"chess",name:"Chess Arcade",x:27.5,z:-34.3},
 {id:"chat",name:"AI Terminal",x:-4.55,z:4.1}
];
export const SHORE_CONNECTOR=[27.50,31.90,6.46,14.10];
export const SHORE_GROUND=[23.00,35.80,13.95,27.20];
export const DRIVE_FLOORS=[
 // Workshop, originally shipped west/east bridges, and the adjoining roofs.
 [-7.65,7.65,-4.82,5.84],[-10.55,-7.35,1.10,4.15],[7.35,10.55,1.10,4.15],
 [-19.62,-10.12,-3.62,5.62],[10.12,19.62,-3.62,5.62],
 // Links Yard southbound bridge and roof.
 [-2.38,2.38,5.68,9.48],[-8.25,8.25,9.32,20.56],
 // Garage northbound span and roof.
 [13.25,17.04,-7.45,-3.48],[11.40,22.59,-18.60,-7.32],
 // Radio Booth eastbound span and roof.
 [19.45,23.46,.91,4.30],[23.38,34.58,-4.60,6.57],
 // Back roadway between Garage and Radio: an L-shaped loop.
 [22.40,30.46,-13.22,-9.79],[27.02,30.53,-10.10,-4.48],
 // West road to Field Lab, the northern ascent, and Signal Run.
 [-24.52,-19.38,.81,4.28],[-38.58,-24.41,-8.41,6.78],
 [-32.01,-27.54,-20.53,-8.19],[-33.58,-14.42,-36.57,-20.40],
 // Outer cross-town loop: Signal Run to the Garage north gate.
 [-14.62,14.10,-23.79,-20.05],[10.54,14.13,-20.22,-18.46],
 // Maker Mile: a northbound loop between the Skyway and Radio approach.
 [.62,5.38,-28.65,-23.55],[-3.62,9.62,-44.62,-28.35],
 [9.46,20.64,-38.38,-33.62],[20.38,34.62,-44.62,-28.35],
 [27.05,30.35,-28.55,-12.86],
 // Radio south entrance, boardwalk and waterside turnaround. Water is not drivable.
 SHORE_CONNECTOR, SHORE_GROUND
];
export const DRIVE_OBSTACLES=[
 [-2.45,3.3,-1.78,1.28],[-6.36,-3.55,-2.36,-.79],[-4.48,-2.95,.81,2.32],
 [3.48,6.05,1.21,2.95],[4.40,6.1,-4.12,-2.96],[-7.22,-6.39,1.01,1.87],
 [12.35,14.75,2.14,2.98],[-18.69,-16.11,1.44,2.94],[-17.1,-14.3,-2.4,.65],
 [14.5,17.65,-1.9,.24],[16.76,18.88,2.75,3.74],[16.65,19.10,4,4.9],
 // The AI kiosk stands behind its arrival point; the cross-workshop lane stays open.
 [-6.39,-5.03,4.73,6.24],
 // The Links Yard sculpture, sign plinths and lamps.
 [-1.87,1.87,15.36,19.07],[-5.68,-3.40,14.66,15.91],[3.40,5.68,14.66,15.91],
 [-5.78,-3.45,17.33,18.82],[3.45,5.78,17.33,18.82],
 [-6.10,-5.62,11.80,12.28],[5.21,5.69,11.80,12.28],
 [-6.10,-5.62,19.37,19.85],[5.21,5.69,19.37,19.85],
 // New profile plinths: Bluesky / X at the north corners; YouTube / email to the south.
 [-7.73,-6.47,12.49,13.71],[6.47,7.73,12.49,13.71],
 [-7.73,-6.47,16.94,18.16],[6.47,7.73,16.94,18.16],
 // LeetCode and Reddit plinths flank the entry without blocking the through lane.
 [-4.18,-2.42,10.84,12.12],[2.42,4.18,10.84,12.12],
 // Garage equipment and fixed structure; the loading frame itself stays open.
 [13.05,13.77,-12.40,-11.61],[20.68,21.39,-12.80,-12.01],
 [13.04,13.76,-17.47,-16.72],[20.67,21.40,-17.88,-17.12],
 [13.01,21.48,-17.73,-16.81],[15.43,17.49,-15.14,-12.44],
 [19.51,21.77,-15.58,-14.37],
 // Radio building and exterior lamps.
 [26.00,32.98,-2.90,1.71],[25.57,27.15,-3.28,-2.15],
 [25.11,25.59,4.44,4.92],[33.21,33.69,4.49,4.97],
 [29.85,30.32,-13.07,-12.59],[29.86,30.34,-6.27,-5.79],
 // Field Lab equipment. The phone plinth is low; the upright body cannot be driven through.
 [-33.39,-31.02,-2.92,-1.34],[-37.27,-34.54,-3.75,-2.18],
 [-29.61,-26.93,-3.78,-2.21],[-37.09,-36.61,2.41,2.89],[-25.99,-25.51,-5.91,-5.43],
 // Timing boards and gantry on the Signal Run roof; the elevated arch is open at the center.
 [-27.27,-26.52,-31.37,-30.63],[-22.40,-21.64,-31.49,-30.76],
 [-30.65,-28.78,-32.23,-30.74],[-25.39,-23.52,-34.64,-33.22],
 [-20.25,-18.38,-32.23,-30.74],[-32.71,-32.20,-28.73,-28.22],
 [-17.41,-16.90,-28.73,-28.22],[-19.29,-18.91,.32,.76],
 [2.15,2.56,8.22,8.64],[-32.08,-31.59,-13.17,-12.72],
 [.48,5.52,-41.30,-39.52],[24.98,30.02,-41.30,-39.52],
 [.32,1.40,-39.45,-38.31],[24.90,25.86,-39.34,-38.33],[29.14,30.09,-39.34,-38.33]
];
const contains=(r,x,z)=>x>=r[0]&&x<=r[1]&&z>=r[2]&&z<=r[3];
export function canDrive(x,z) {
 return Number.isFinite(x)&&Number.isFinite(z)&&
  DRIVE_FLOORS.some(r=>contains(r,x,z))&&!DRIVE_OBSTACLES.some(r=>contains(r,x,z));
}
export function stepCart(p,dx,dz,blocked) {
 // Axis-separated movement slides along the walls rather than sticking to a corner.
 if(!Number.isFinite(dx)||!Number.isFinite(dz))return p;
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.17));
 for(let i=0;i<n;i++){
   if(canDrive(p.x+dx/n,p.z)&&!blocked?.(p.x+dx/n,p.z))p.x+=dx/n;
   if(canDrive(p.x,p.z+dz/n)&&!blocked?.(p.x,p.z+dz/n))p.z+=dz/n;
 }
 return p;
}
export function moveVector(actions,az) {
 const lateral=Number(actions.has("right"))-Number(actions.has("left"));
 const advance=Number(actions.has("forward"))-Number(actions.has("back"));
 const length=Math.hypot(lateral,advance)||1;
 return {x:(lateral*Math.cos(az)-advance*Math.sin(az))/length,
         z:(-lateral*Math.sin(az)-advance*Math.cos(az))/length};
}
export function nearestStation(p,radius=3.3) {
 let best=null,bestDistance=radius;
 for(const s of STATIONS) {
  const d=Math.hypot(s.x-p.x,s.z-p.z);
  if(d<=bestDistance){best=s;bestDistance=d;}
 }
 return best||undefined;
}

// Only loose, marked crates can break. Keep the station collision boxes intact.
export const NITRO_PROPS=[
 {id:"launch-crate",x:-.92,z:2.42,radius:.61},
 {id:"east-crate",x:5.15,z:4.48,radius:.60},
 {id:"west-crate",x:-5.5,z:3.23,radius:.57},
];
export const NITRO_WINDOW=410, NITRO_TIME=940;
export function createNitro() {
 let press=null, tap=null, burst=0, lockedUntil=-Infinity;
 return {
  press(id,kind,now) {
   if(press || !Number.isFinite(now))return false;
   press={id,kind,at:now};
   const pair=tap && tap.kind===kind && now-tap.at<=NITRO_WINDOW && now>=tap.released;
   tap=null;
   if(!pair||burst>0||now<lockedUntil)return false;
   press.fired=true;burst=NITRO_TIME;lockedUntil=now+NITRO_TIME+430;return true;
  },
  release(id,now,cancelled=false) {
   if(press?.id!==id)return;
   if(cancelled && press.fired)burst=0;
   tap=!cancelled&&!press.fired&&now-press.at<=260&&now>=press.at
     ? {kind:press.kind,at:press.at,released:now} : null;
   press=null;
  },
  // Count drive simulation time, not wall time: a backed-up GPU must not
  // consume the burst before the truck has had a chance to move.
  advance(ms){if(Number.isFinite(ms)&&ms>0)burst=Math.max(0,burst-ms);},
  active(){return burst>0;},
  cancel(){press=tap=null;burst=0;},
  reset(){press=tap=null;burst=0;lockedUntil=-Infinity;}
 };
}

export function hitsLooseProp(prop,x,z,radius=prop.radius) {
 return (x-prop.x)**2+(z-prop.z)**2<=radius**2;
}

// Sweep through small steps so rapid movement never tunnels through a fixed object.
// A boost can cross an open deck edge, but not a wall. The caller handles recovery.
export function stepBoost(p,dx,dz,visit) {
 if(!Number.isFinite(dx)||!Number.isFinite(dz))return null;
 const parts=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.115));
 for(let i=0;i<parts;i++){
  const x=p.x+dx/parts,z=p.z+dz/parts;
  if(DRIVE_OBSTACLES.some(r=>contains(r,x,z)))return "impact";
  const onDeck=DRIVE_FLOORS.some(r=>contains(r,x,z));
  p.x=x;p.z=z;
  if(!onDeck)return "fall";
  visit?.(x,z);
 }
 return null;
}
