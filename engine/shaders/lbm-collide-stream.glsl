#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D axial,diag,state,paper,axis;
uniform vec3 drop;
uniform float init,capillary,resistance,omega,uniformSheet;
#ifdef INK
uniform highp sampler2D film,network,pressureMap;
uniform float anisotropy,edgeBoost,evap;
#endif
layout(location=0) out vec4 A;
layout(location=1) out vec4 D;
layout(location=2) out vec4 M;
const ivec2 E[8]=ivec2[8](ivec2(1,0),ivec2(0,1),ivec2(-1,0),ivec2(0,-1),
 ivec2(1,1),ivec2(-1,1),ivec2(-1,-1),ivec2(1,-1));
vec4 props(ivec2 p){
 vec4 a=texelFetch(paper,p,0);
 a.y=min(1.,a.y*resistance);
 return mix(a,vec4(.3,.36,1.,a.w),uniformSheet);
}
float threshold(vec4 a){return .005+.67*a.y*a.y*a.y+.018*a.w;}
vec4 round16(vec4 a){
#ifdef HALF
 return vec4(unpackHalf2x16(packHalf2x16(a.xy)),unpackHalf2x16(packHalf2x16(a.zw)));
#else
 return a;
#endif
}
void main(){
 ivec2 x=ivec2(gl_FragCoord.xy);
 vec4 m=texelFetch(state,x,0);
#ifdef INK
 // Inspect exact neighboring cells only. Empty blocks cannot receive mass.
 if(m.y==0.&&texelFetch(film,x,0).z==0.){
  float adjacent=0.;
  for(int i=0;i<8;i++)adjacent+=texelFetch(state,clamp(x+E[i],ivec2(0),LAST_CELL),0).y;
  if(adjacent==0.){A=vec4(0);D=vec4(0);M=vec4(0);return;}
 }
#endif
 vec4 a=texelFetch(axial,x,0), d=texelFetch(diag,x,0);
 if(init>.5){
  float z=clamp(drop.z+.5-distance(gl_FragCoord.xy,drop.xy),0.,1.);
  A=round16(a+vec4(z/9.)); D=round16(d+vec4(z/36.));
  M=m+vec4(z-dot(A-a+D-d,vec4(1)),z,0.,0.);return;
 }
 vec4 b=props(x);
 vec2 dir=texelFetch(axis,x,0).xy;
 float h=m.y/b.z,r=m.x;
 vec2 momentum=vec2(0),force=vec2(0);
#ifdef INK
 vec4 net=mix(texelFetch(network,x,0),vec4(0.,0.,.65,.4),uniformSheet);
 float raw=pow(1.-b.a,3.);
 vec2 replenish=vec2(0);
 float exposed=0.;
 float head=texelFetch(pressureMap,x,0).x;
 if(b.w>=.9999){A=vec4(0);D=vec4(0);M=vec4(0);return;}
#endif
 float f[8];
 for(int i=0;i<8;i++){
  ivec2 y=x-E[i];
  vec2 e=vec2(E[i]);
  int j=(i+2)%4;
  float back=i<4?a[j]:d[j], value=back;
  if(all(equal(y,clamp(y,ivec2(0),LAST_CELL)))){
   float rho=texelFetch(state,y,0).y;
   if(rho>0.||m.y>0.){
    vec4 c=props(y);
    float l=rho/c.z;
    // Symmetric link mobility: no binary wet flag or diagonal threshold jump.
    float gate=smoothstep(0.,1.25*(threshold(b)+threshold(c)),h+l);
    vec2 pair=(dir+texelFetch(axis,y,0).xy)*.5;
    float align=dot(pair,vec2(e.x*e.x-e.y*e.y,e.x*e.y))*(1.-uniformSheet);
    // Filled pores connect across the local fiber direction.
    float filled=smoothstep(.11,.65,h+l);
    // In series the narrowest throat dominates resistance. Reduce the
    // sensitivity to orientation as pressure fills the surrounding voids.
    float neck=mix(.5*(b.y+c.y),max(b.y,c.y),.61);
    float porous=(1.-neck)*(1.+1.19*align);
    float T=gate*(1.-max(b.w,c.w))*mix(clamp(porous,0.,1.),.72,.52*filled);
#ifdef INK
    vec4 link=.5*(net+mix(texelFetch(network,y,0),vec4(0.,0.,.65,.4),uniformSheet));
    float free=pow(1.-max(b.w,c.w),1.65);
    vec2 tensor=link.xy/max(.32,length(link.xy));
    float along=dot(tensor,vec2(e.x*e.x-e.y*e.y,e.x*e.y));
    float patency=mix(1.,clamp(.026+1.04*link.z+.54*align+.29*along,.035,1.),free);
    float entry=mix(1.25,.075+.96*(1.-patency),free);
    float access=smoothstep(0.,entry*(threshold(b)+threshold(c)),h+l);
    float conduct=clamp(.82+.38*align-.32*(b.y+c.y)+.48*link.z,.08,1.);
    T=access*(1.-max(b.w,c.w))*mix(mix(clamp(porous,0.,1.),.72,.76*filled),conduct,free);
    T*=mix(1.,patency,.92*(1.-.84*filled));
    T=clamp(T*max(.018,1.+anisotropy*1.25*along),0.,1.);
    // Dry-edge access follows aligned capillary grooves on each pair of
    // crossing fibres. In a filled pore, bulk pressure takes over.
    float filament=smoothstep(.11,.74,.81*align+.58*along);
    float edge=free*(1.-smoothstep(.035,.3,l+h));
    float capillaryLink=filament*smoothstep(.003,.054,l+h)*(.25+.69*link.z);
    T=mix(T,max(T,capillaryLink),.79*edge);
    float contact=max(0.,h-l)/(h+.02);
    float weight=i<4?1./3.:1./12.;
    exposed+=weight*contact;
    replenish-=weight*e*T*contact;
#endif
    float incoming=i<4?texelFetch(axial,y,0)[i%4]:texelFetch(diag,y,0)[i%4];
    value=back*(1.-T)+incoming*T;
#ifdef INK
    float pressure=mix(l-h,rho-m.y,free*.79);
    pressure+=1.35*(texelFetch(pressureMap,y,0).x-head);
    force+=e*(i<4?1./3.:1./12.)*T*pressure/(l+h+.25);
#else
    force+=e*(i<4?1./3.:1./12.)*T*(l-h)/(l+h+.42);
#endif
   }
  }
  f[i]=value;r+=value;momentum+=value*e;
 }
#ifdef INK
 // EVAPORATE
#endif
 // Immobile pore storage damps ballistic momentum in nearly empty cells.
 vec2 u=(.31-.15*b.y-.12*b.w)*momentum/(r+.36)+capillary*(1.-b.w)*force;
#ifdef INK
 vec2 tangent=net.xy/max(.32,length(net.xy));
 mat2 fabric=mat2(tangent.x,tangent.y,tangent.y,-tangent.x);
 u+=raw*(.48*force+anisotropy*.45*(fabric*force));
 u*=inversesqrt(1.+dot(u,u)/.0225);
#endif
 u*=.16/max(.16,length(u));
 u*=smoothstep(0.,.0001,r);
 float base=1.-1.5*dot(u,u);
 float q0=4./9.*base,total=q0,q[8];
 for(int i=0;i<8;i++){
  float v=dot(u,vec2(E[i]));
  q[i]=max(0.,base+3.*v+4.5*v*v)*(i<4?1./9.:1./36.);
  total+=q[i];
 }
#ifdef INK
 // Distribute an even fraction of rest mass across opposite pairs.
 // D2Q9 quadrature cancels the traceless part of the local tensor.
 for(int k=0;k<8;k++){
  vec2 v=vec2(E[k]);
  float proj=dot(tangent,vec2(v.x*v.x-v.y*v.y,v.x*v.y));
  q[k]+=.86*raw*q0*(k<4?.2:.05)*(1.+anisotropy*proj);
 }
#endif
 for(int i=0;i<8;i++){
  float val=mix(f[i],r*q[i]/total,omega);
  f[i]=val;
 }
 A=round16(vec4(f[0],f[1],f[2],f[3]));D=round16(vec4(f[4],f[5],f[6],f[7]));
 // Absorb directional rounding in the resting population.
 float moving=dot(A+D,vec4(1));
 M=vec4(max(0.,r-moving),r,u);
}
