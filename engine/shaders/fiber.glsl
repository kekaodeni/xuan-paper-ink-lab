#version 300 es
precision highp float;
precision highp int;
uniform float seed,rotation,segments,fines,coreCount,guard;
uniform vec3 shape;
#if WIDE_SHEET
uniform vec2 padding;
uniform float xLimit;
#endif
out vec4 strand;
out vec2 along;
uint hash(uint v){
 v^=v>>16; v*=0x7feb352du; v^=v>>15; v*=0x846ca68bu;return v^(v>>16);
}
float rnd(uint k){return float(hash(uint(gl_InstanceID)*31u+uint(seed)+k+uint(fines)*7000001u)>>8)*5.96046448e-8;}
void main(){
 int id=gl_InstanceID;
 bool skirt=float(id)>=coreCount;
 if(skirt)id=int(rnd(23u)*coreCount);
 bool small=fines>.5;
 float hemp=shape.z;
 // Bast ribbons, crossing bundles, straw, then short pulp fragments.
 vec3 spec=small?vec3(22.,1.85,.21):
           id<2600?vec3(194.,5.3,.43):id<12300?vec3(94.,3.5,.35):vec3(45.,2.3,.30);
 float len=spec.x*(.48+1.04*rnd(2u))*mix(shape.x,1.,.62*fines);
 float width=spec.y*(.58+.84*rnd(3u))*shape.y;
 vec2 c=vec2(rnd(0u),rnd(1u))*2380.-166.;
 if(skirt){
#if WIDE_SHEET
  // Two non-overlapping pairs of strips cover the rotated preimage.
  vec2 a=vec2(rnd(0u),rnd(1u));
  if(float(gl_InstanceID)<xLimit){
   c=vec2(1190.+padding.x*a.x,(2.*a.y-1.)*1190.);
   if((gl_InstanceID&1)!=0)c.x=-c.x;
  }else{
   c=vec2((2.*a.x-1.)*(1190.+padding.x),1190.+padding.y*a.y);
   if((gl_InstanceID&1)!=0)c.y=-c.y;
  }
  c+=1024.;
#else
  vec2 band=vec2(1190.+guard*rnd(0u),c.y-1024.);
  if((gl_InstanceID&1)!=0)band.x=-band.x;
  if((gl_InstanceID&2)!=0)band=band.yx;
  c=band+1024.;
#endif
 }
 float angle=(rnd(4u)-.5)*3.141593;
 if(rnd(5u)<.24)angle*=.5;
 if(hemp>.5){
  float bias=rnd(10u)<.13?.97:.12+.22*fines;
  angle=angle*bias+.13*sin(11.*rnd(0u)+7.*rnd(1u))+.16;
  if(id<2600&&!small){width*=1.48;len*=1.34;}
 }
 vec2 d=vec2(cos(angle),sin(angle)),n=vec2(-d.y,d.x);
 float t=float(gl_VertexID/2)/segments,s=float(gl_VertexID%2)*2.-1.;
 float bend=(rnd(6u)-.5)*.45,phase=6.283*rnd(7u);
 float slack=1.-.55*hemp;
 // Analytic tangent includes both fibre curl and a shorter crimp. A folded
 // ribbon presents a narrower face when it rolls edge-on.
 vec3 frequency=vec3(7.+rnd(13u)*6.,17.+rnd(12u)*8.,small?19.:36.+rnd(14u)*17.);
 vec3 amp=vec3(.027,.011,.004)*slack;
 vec3 arg=frequency*t+vec3(phase,6.283*rnd(15u),6.283*rnd(16u));
 float curve=bend*slack*4.*t*(1.-t)+dot(amp,sin(arg));
 vec2 a=normalize(d+n*(bend*slack*(4.-8.*t)+dot(amp*frequency,cos(arg))));
 float roll=cos((12.+18.*rnd(17u))*t+phase);
 float spread=.48+.38*roll*roll+.16*sin(arg.z);
 float cut=sin(3.14159*t);
 vec2 p=c+len*((t-.5)*d+curve*n)+vec2(-a.y,a.x)*s*width*spread*(.32+.52*cut);
 float exposure=clamp(.71+.39*sin(arg.y)+.22*sin(arg.z)+.18*roll,.13,1.35);
 strand=vec4(a.x*a.x-a.y*a.y,2.*a.x*a.y,spec.z*(.71+.78*rnd(8u))*exposure,rnd(9u));
 along=vec2(t,s);
 mat2 rot=mat2(cos(rotation),sin(rotation),-sin(rotation),cos(rotation));
 strand.xy=rot*(rot*strand.xy);
#if WIDE_SHEET
 gl_Position=vec4((rot*(p-1024.))/SHEET,0.,1.);
#else
 gl_Position=vec4(rot*(p/1024.-1.),0.,1.);
#endif
}
