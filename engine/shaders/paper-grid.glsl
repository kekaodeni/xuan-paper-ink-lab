#version 300 es
precision highp float;
uniform highp sampler2D sheet,orientation,pulp;
uniform float gold;
layout(location=0) out vec4 material;
layout(location=1) out vec2 direction;
layout(location=2) out vec4 network;
void main(){
 ivec2 p=2*ivec2(gl_FragCoord.xy);
 vec4 a=vec4(0);
 vec2 d=vec2(0);
 for(int j=0;j<2;j++)for(int i=0;i<2;i++){
  ivec2 q=p+ivec2(i,j);
  a+=texelFetch(sheet,q,0);
  d+=texelFetch(orientation,q,0).xy;
 }
 material=.25*a;
 // Double-angle vectors cancel for crossed fibers. Keep their magnitude.
 direction=.25*d;
 if(gold>.5&&material.w>.54)material.w=1.;
 // Neighborhood structure: coherent direction, capillary conductance and basin depth.
 vec2 tangent=direction*4.;
 float h=0.,density=0.;
 for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
  ivec2 q=clamp(p+ivec2(i,j)*3,ivec2(0),LAST_FIBRE);
  tangent+=texelFetch(orientation,q,0).xy;
  vec2 s=texelFetch(sheet,q,0).xy;
  h+=s.x; density+=s.y;
 }
 float hollow=clamp(.48+.83*(h/25.-material.x)-.26*material.x
                    +.38*(material.z-1.)-.18*length(tangent/29.),0.,1.);
 // Correlated bottlenecks persist along the flocs, punctuated by open pores.
 float local=texelFetch(pulp,p,0).r;
 float free=1.44-2.21*density/25.-.69*local-.28*(material.y-density/25.);
 float channel=mix(.04,1.,smoothstep(-.08,1.22,free));
 network=vec4(.68*tangent/29.+.32*direction,channel,hollow);
}
