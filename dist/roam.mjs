export const START={x:-.4,z:4.45};
export const STATIONS=[
 {id:"projects",name:"Workbench",x:.45,z:1.65},
 {id:"writing",name:"Bookshelf",x:-4.9,z:.47},
 {id:"about",name:"Observatory",x:-14.2,z:1.65},
 {id:"contact",name:"Relay Terrace",x:12.1,z:2.6},
 {id:"links",name:"Links Yard",x:0,z:13.45},
 {id:"garage",name:"Build Garage",x:15.2,z:-10.15},
 {id:"radio",name:"Radio Booth",x:27.6,z:2.65}
];
export const DRIVE_FLOORS=[
 // Workshop, originally shipped west/east bridges, and the adjoining roofs.
 [-7.65,7.65,-4.82,5.84],[-10.55,-7.35,1.10,4.15],[7.35,10.55,1.10,4.15],
 [-19.62,-10.12,-3.62,5.62],[10.12,19.62,-3.62,5.62],
 // Links Yard southbound bridge and roof.
 [-2.38,2.38,5.68,9.48],[-6.61,6.61,9.32,20.56],
 // Garage northbound span and roof.
 [13.25,17.04,-7.45,-3.48],[11.40,22.59,-18.60,-7.32],
 // Radio Booth eastbound span and roof.
 [19.45,23.46,.91,4.30],[23.38,34.58,-4.60,6.57],
 // Back roadway between Garage and Radio: an L-shaped loop.
 [22.40,30.46,-13.22,-9.79],[27.02,30.53,-10.10,-4.48]
];
export const DRIVE_OBSTACLES=[
 [-2.45,3.3,-1.78,1.28],[-6.36,-3.55,-2.36,-.79],[-4.48,-2.95,.81,2.32],
 [3.48,6.05,1.21,2.95],[4.40,6.1,-4.12,-2.96],[-7.22,-6.39,1.01,1.87],
 [12.35,14.75,2.14,2.98],[-18.69,-16.11,1.44,2.94],[-17.1,-14.3,-2.4,.65],
 [14.5,17.65,-1.9,.24],[16.76,18.88,2.75,3.74],[16.65,19.10,4,4.9],
 // The Links Yard sculpture, sign plinths and lamps.
 [-1.87,1.87,15.36,19.07],[-5.68,-3.40,14.66,15.91],[3.40,5.68,14.66,15.91],
 [-5.78,-3.45,17.33,18.82],[3.45,5.78,17.33,18.82],
 [-6.10,-5.62,11.80,12.28],[5.21,5.69,11.80,12.28],
 [-6.10,-5.62,19.37,19.85],[5.21,5.69,19.37,19.85],
 // Garage equipment and fixed structure; the loading frame itself stays open.
 [13.05,13.77,-12.40,-11.61],[20.68,21.39,-12.80,-12.01],
 [13.04,13.76,-17.47,-16.72],[20.67,21.40,-17.88,-17.12],
 [13.01,21.48,-17.73,-16.81],[15.43,17.49,-15.14,-12.44],
 [19.51,21.77,-15.58,-14.37],
 // Radio building and exterior lamps.
 [26.00,32.98,-2.90,1.71],[25.57,27.15,-3.28,-2.15],
 [25.11,25.59,4.44,4.92],[33.21,33.69,4.49,4.97],
 [29.85,30.32,-13.07,-12.59],[29.86,30.34,-6.27,-5.79]
];
const contains=(r,x,z)=>x>=r[0]&&x<=r[1]&&z>=r[2]&&z<=r[3];
export function canDrive(x,z) {
 return Number.isFinite(x)&&Number.isFinite(z)&&
  DRIVE_FLOORS.some(r=>contains(r,x,z))&&!DRIVE_OBSTACLES.some(r=>contains(r,x,z));
}
export function stepCart(p,dx,dz) {
 // Axis-separated movement slides along the walls rather than sticking to a corner.
 if(!Number.isFinite(dx)||!Number.isFinite(dz))return p;
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.17));
 for(let i=0;i<n;i++){
   if(canDrive(p.x+dx/n,p.z))p.x+=dx/n;
   if(canDrive(p.x,p.z+dz/n))p.z+=dz/n;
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
