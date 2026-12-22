// Project the actual arch along the late-afternoon sun, once at load.
// A light ray is described by its (x,y) intercept with the d=40 m plane.
// Looking in from the ocean, the highest d is the first obstruction.
'use strict';
window.keyholeAperture=(()=> {
  const slopeX=.122, slopeY=.031, extent=6.4;
  const centerX=.52,centerY=1.46;
  function bake(T,meshes,mobile) {
    const N=mobile?256:512, k=N/extent;
    const depth=new Float32Array(N*N);
    const {min,max,ceil,floor,abs}=Math;
    for(const obj of meshes) {
      const g=obj.geometry, indices=g.index.array, pos=g.attributes.position.array;
      const points=new Float32Array(pos.length);
      for(let i=0;i<pos.length;i+=3) {
        const d=-pos[i+2];
        points[i]=(pos[i]-centerX+(40-d)*slopeX)*k+N/2-.5;
        points[i+1]=(pos[i+1]-centerY+(40-d)*slopeY)*k+N/2-.5;
        points[i+2]=d;
      }
      for(let j=0;j<indices.length;j+=3){
        const a=3*indices[j],b=3*indices[j+1],c=3*indices[j+2];
        const ax=points[a],ay=points[a+1],bx=points[b],by=points[b+1],cx=points[c],cy=points[c+1];
        const x0=max(0,ceil(min(ax,bx,cx))),x1=min(N-1,floor(max(ax,bx,cx)));
        const y0=max(0,ceil(min(ay,by,cy))),y1=min(N-1,floor(max(ay,by,cy)));
        if(x0>x1||y0>y1)continue;
        const dx=bx-ax,dy=by-ay,u=cx-ax,v=cy-ay,det=dx*v-dy*u;
        if(abs(det)<1e-9)continue;
        const z=points[a+2],dz=points[b+2]-z,dw=points[c+2]-z;
        for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
          const e=((x-ax)*v-(y-ay)*u)/det,h=((y-ay)*dx-(x-ax)*dy)/det;
          if(e>=-1e-5&&h>=-1e-5&&e+h<=1.00001){
            const l=y*N+x;
            depth[l]=max(depth[l],z+e*dz+h*dw);
          }
        }
      }
    }
    // Filter visibility instead of depth. Each of the first three channels
    // answers a different plane along the passage. A is the nearest rock.
    const data=new Uint8Array(4*N*N);
    for(let i=0;i<depth.length;i++){
      const z=depth[i],x=(i%N+.5-N*.5)/k+centerX,y=(floor(i/N)+.5-N*.5)/k+centerY;
      // Close the map below the submerged feet and outside the recess.
      const valid=x>-1.86&&x<1.94&&y>-.91&&y<3.48;
      data[4*i]=valid&&z<37?255:0;
      data[4*i+1]=valid&&z<42.4?255:0;
      data[4*i+2]=valid&&z<46.6?255:0;
      data[4*i+3]=min(255,max(0,Math.round(255*(z-35)/22)));
    }
    const texture=new T.DataTexture(data,N,N,T.RGBAFormat);
    texture.generateMipmaps=true;
    texture.minFilter=T.LinearMipmapLinearFilter;
    texture.magFilter=T.LinearFilter;
    texture.needsUpdate=true;
    return texture;
  }
  const glsl=`
    uniform sampler2D aperture;
    const vec2 sunSlope=vec2(${slopeX},${slopeY});
    const vec2 mouth=vec2(${centerX},${centerY});
    vec2 lightPlane(vec3 p){return p.xy+(40.+p.z)*sunSlope;}
    vec4 apertureSample(vec2 pt,float radius){
      vec2 uv=(pt-mouth)/${extent}+.5;
      float px=float(textureSize(aperture,0).x)*radius/${extent};
      return textureLod(aperture,uv,log2(max(1.,px)));
    }
    float sunlit(vec3 p){
      vec2 pt=lightPlane(p);
      return apertureSample(pt,.047+.013*abs(40.+p.z)).r;
    }
    vec3 sunRay(){return normalize(vec3(sunSlope,-1.));}
    float beamX(float d){return mouth.x-(40.-d)*sunSlope.x;}
  `;
  return {bake,glsl,slopeX,slopeY};
})();
