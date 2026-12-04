// Use the same Three.js scene and raycasting when WebGL is unavailable.
// The fallback projects geometry into Canvas 2D; controls remain identical.
export function createCanvasRenderer(T) {
  const canvas=document.createElement("canvas"), ctx=canvas.getContext("2d");
  if(!ctx)throw new Error("Canvas not available");
  let scale=1, width=1, height=1, sky=null;
  let points=new Float64Array(0);
  const tint=new T.Color();
  const light=new T.Vector3(-.45,1,.8).normalize();
  const point=new T.Vector3(), normal=new T.Vector3(), faceA=new T.Vector3(), faceB=new T.Vector3(), faceC=new T.Vector3();
  const mvp=new T.Matrix4(), viewProjection=new T.Matrix4(), normalMatrix=new T.Matrix3();
  const frustum=new T.Frustum();
  function textureTriangle(image, uv, p) {
    const u=uv.map(t=>[t[0]*image.width,(1-t[1])*image.height]);
    const ax=u[1][0]-u[0][0], ay=u[1][1]-u[0][1], bx=u[2][0]-u[0][0], by=u[2][1]-u[0][1];
    const den=ax*by-ay*bx;
    if(Math.abs(den)<.0001)return;
    const px=p[1][0]-p[0][0], py=p[1][1]-p[0][1], qx=p[2][0]-p[0][0], qy=p[2][1]-p[0][1];
    const a=(px*by-qx*ay)/den,b=(py*by-qy*ay)/den,c=(qx*ax-px*bx)/den,d=(qy*ax-py*bx)/den;
    ctx.save();ctx.clip();ctx.transform(a,b,c,d,p[0][0]-a*u[0][0]-c*u[0][1],p[0][1]-b*u[0][0]-d*u[0][1]);ctx.drawImage(image,0,0);ctx.restore();
  }
  return {
    domElement:canvas,
    setPixelRatio(value){scale=value;},
    setSize(w,h){
      width=w;height=h;sky=null;const px=Math.floor(w*scale),py=Math.floor(h*scale);
      if(canvas.width!==px || canvas.height!==py){canvas.width=px;canvas.height=py;}
    },
    render(scene,camera){
      scene.updateMatrixWorld(true);
      ctx.setTransform(scale,0,0,scale,0,0);
      ctx.imageSmoothingQuality="high";
      if(!sky){sky=ctx.createLinearGradient(0,0,0,height);sky.addColorStop(0,"#101b28");sky.addColorStop(.62,"#2f5756");sky.addColorStop(1,"#1b3738");}
      ctx.fillStyle=sky;ctx.fillRect(0,0,width,height);
      const tris=[];
      viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(viewProjection);
      scene.traverseVisible(obj=>{
        if(!obj.isMesh||!obj.visible||(obj.frustumCulled && !frustum.intersectsObject(obj)))return;
        const g=obj.geometry, a=g.attributes.position, uv=g.attributes.uv, index=g.index;
        mvp.multiplyMatrices(viewProjection,obj.matrixWorld);
        const material=obj.material,image=material.map?.image,fixed=material.userData.paintColor||
          (material.isMeshBasicMaterial?material.color.getStyle():"");
        if(!fixed)normalMatrix.getNormalMatrix(obj.matrixWorld);
        // Indexed meshes share corners. Reuse scratch memory and project each vertex once.
        if(points.length<a.count*3)points=new Float64Array(a.count*3);
        for(let j=0;j<a.count;j++){
          point.fromBufferAttribute(a,j).applyMatrix4(mvp);
          const o=j*3;points[o]=(point.x*.5+.5)*width;points[o+1]=(.5-point.y*.5)*height;points[o+2]=point.z;
        }
        for(let i=0, count=index?index.count:a.count;i<count;i+=3){
          const ia=index?index.getX(i):i,ib=index?index.getX(i+1):i+1,ic=index?index.getX(i+2):i+2;
          const u=ia*3,v=ib*3,w=ic*3;
          const ax=points[u],ay=points[u+1],bx=points[v],by=points[v+1],cx=points[w],cy=points[w+1];
          if((bx-ax)*(cy-ay)-(by-ay)*(cx-ax)>=0)continue;
          if(Math.max(ax,bx,cx)<-1||Math.min(ax,bx,cx)>width+1||Math.max(ay,by,cy)<-1||Math.min(ay,by,cy)>height+1)continue;
          const depth=(points[u+2]+points[v+2]+points[w+2])/3;
          if(!Number.isFinite(depth)||depth>1||depth< -1)continue;
          let color=fixed;
          if(!color){
            faceA.fromBufferAttribute(a,ia);faceB.fromBufferAttribute(a,ib).sub(faceA);faceC.fromBufferAttribute(a,ic).sub(faceA);
            normal.crossVectors(faceB,faceC).applyNormalMatrix(normalMatrix);
            color=tint.copy(material.color).multiplyScalar(.59+.44*Math.max(normal.dot(light),0)).getStyle();
          }
          const projected=[[ax,ay],[bx,by],[cx,cy]];
          tris.push({depth,layer:obj.userData.paintLayer??1,projected,color,image,transparent:material.transparent,opacity:material.opacity,
            uv:image&&uv?[[uv.getX(ia),uv.getY(ia)],[uv.getX(ib),uv.getY(ib)],[uv.getX(ic),uv.getY(ic)]]:null});
        }
      });
      tris.sort((a,b)=>a.layer-b.layer||b.depth-a.depth);
      for(const tri of tris){
        const [a,b,c]=tri.projected;
        ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();
        if(tri.transparent){
          ctx.globalAlpha=tri.opacity;
          if(tri.uv)textureTriangle(tri.image,tri.uv,tri.projected);
          else {ctx.fillStyle=tri.color;ctx.fill();}
          ctx.globalAlpha=1;
          continue;
        }
        ctx.fillStyle=tri.color;ctx.fill();
        ctx.strokeStyle=tri.color;ctx.lineWidth=.65;ctx.stroke();
        if(tri.uv)textureTriangle(tri.image,tri.uv,tri.projected);
      }
    }
  };
}
