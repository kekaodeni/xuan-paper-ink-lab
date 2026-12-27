#version 300 es
precision highp float;
uniform highp sampler2D stroke,oldA,oldH,paper,network,oldHead,state;
uniform vec3 drop;
uniform vec4 dose,tipDose,limits;
uniform float tip5;
uniform float fifth,water,evap,flash,inject,anisotropy,uniformSheet;
layout(location=0)out vec4 A;
layout(location=1)out vec4 H; // fifth, film, water source, fifth released
layout(location=2)out vec4 release4;
layout(location=3)out vec2 head;
const ivec2 offsets[8]=ivec2[8](ivec2(1,0),ivec2(-1,0),ivec2(0,1),ivec2(0,-1),
 ivec2(1,1),ivec2(-1,-1),ivec2(-1,1),ivec2(1,-1));
// Reciprocal weights, sum w_i d_ix² = 2, sum w_i d_ix^4 = 3 sum w_i d_ix² d_iy².
float weight(int i){return i<4?2./3.:1./6.;}
float doseAt(ivec2 p){
 float dist=distance(vec2(p)+.5,drop.xy);
 return clamp(drop.z+.5-dist,0.,1.)*(1.26-.52*min(1.,dist*dist/(drop.z*drop.z)));
}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 vec4 b=texelFetch(paper,p,0);
 vec4 h=texelFetch(oldH,p,0),mass=texelFetch(oldA,p,0);
 A=mass;H=vec4(h.xy,0,0);release4=vec4(0);
 float prior=texelFetch(oldHead,p,0).x;
 head=texelFetch(oldHead,p,0).xy;
 if(b.a>=.9999)return;
 if(inject>1.5){
  if(all(greaterThanEqual(gl_FragCoord.xy,limits.xy))&&all(lessThan(gl_FragCoord.xy,limits.zw))){
   vec3 v=texelFetch(stroke,p,0).xyz;
   A+=v.x*dose+v.y*tipDose;
   H.xy+=vec2(v.x*fifth+v.y*tip5,v.z);
   // Only excess solvent on an already wet sheet produces a backrun.
   // A continuation of the same inky stroke must not pulse at frame rate.
   float solvent=1.-smoothstep(.005,.08,(v.x+v.y)/max(.00001,v.z));
   // Brush contact pins a fraction of the film to the fiber crowns.
   // Mix by actual film volume to avoid counting the number of packets.
   float pin=1.-smoothstep(.09,.63,v.z/max(.0001,v.x+v.y));
   if(v.z>0.)head.y=(head.y*h.y+v.z*(.38+.62*pin)*(1.-solvent))/H.y;
   head.x+=v.z*solvent*smoothstep(.045,.24,texelFetch(state,p,0).y);
  }
  return;
 }
 if(inject>.5){
  // Finite contact during injection. Transfer a fraction of the fresh
  // dose along eight downhill capillary links, without aging older marks.
  float original=doseAt(p),z=original;
  for(int i=0;i<8;i++){
   ivec2 q=p+offsets[i];
   if(any(notEqual(q,clamp(q,ivec2(0),LAST_CELL))))continue;
   vec4 c=texelFetch(paper,q,0);
   float gain=weight(i)*.058*(1.-max(b.w,c.w));
   float fraction=clamp(.5+.75*(b.x-c.x)*(1.-uniformSheet),0.,1.);
   z+=gain*((1.-fraction)*doseAt(q)-fraction*original);
  }
  A+=z*dose;
  H.xy+=z*vec2(fifth,water);
  // A new application on saturated fibers creates transient excess pore
  // pressure. It carries no mass and sees neither pigment identity nor color.
  if(z>0.)head.y*=h.y/max(H.y,.000001);
  head.x+=z*water*smoothstep(.01,.18,texelFetch(state,p,0).y);
  return;
 }
 if(prior>0.)head.x*=.986;
 vec4 pore=mix(texelFetch(network,p,0),vec4(0.,0.,.65,.4),uniformSheet);
 for(int i=0;i<8;i++){
  ivec2 d=offsets[i],q=p+d;
  if(any(notEqual(q,clamp(q,ivec2(0),LAST_CELL))))continue;
  vec4 n=texelFetch(oldH,q,0);
  float other=texelFetch(oldHead,q,0).x;
  if(n.y+h.y+prior+other==0.)continue;
  vec4 c=texelFetch(paper,q,0);
  if(c.a>=.9999)continue;
  head.x+=weight(i)*.115*(1.-max(b.w,c.w))*(other-prior);
  // Symmetric leveling of the free surface, plus weak downward gravity.
  float mobility=mix(.022,.0015,max(b.w,c.w));
  if(max(b.w,c.w)>.9)mobility*=.35;
  vec2 link=.5*(pore.xy+texelFetch(network,q,0).xy);
  float alignment=dot(link,vec2(d.x*d.x-d.y*d.y,d.x*d.y));
  mobility*=max(.04,1.+anisotropy*alignment*2.*(1.-uniformSheet));
  mobility*=1.-.93*max(head.y,texelFetch(oldHead,q,0).y);
  float flux=mobility*(n.y-h.y+.022*(c.x-b.x)*(1.-uniformSheet)+.001*float(d.y)*(h.y+n.y));
  flux=weight(i)*clamp(flux,-.12*h.y,.12*n.y);
  float f=flux/max(1.e-12,flux>0.?n.y:h.y);
  H.y+=flux;
  H.x+=f*(flux>0.?n.x:h.x);
  A+=f*(flux>0.?texelFetch(oldA,q,0):mass);
 }
 float before=max(0.,H.y);
 if(head.x>0.&&before+texelFetch(state,p,0).y==0.)head.x=0.;
 if(before==0.)head.y=0.;
 // The surface gives up water progressively across a distribution of
 // pore mouths. Closed channels keep a deeper residual meniscus.
 float accessible=(1.-b.a)*clamp(.79+.34*pore.z+.11*(b.z-1.),.58,1.19);
 float excess=before-(.196-.045*pore.z);
 float entry=max(0.,excess)*smoothstep(-.01,.062,excess);
 H.z=before*(.0016+.0005*accessible)+.095*accessible*entry;
 H.y=max(0.,before-H.z-(.000125+.000155*b.a)*evap);
 if(flash>0.){H.yz=vec2(0);head=vec2(0);}
 // Capillary filtration of a concentrated brush film: the tuft
 // presses solids into exposed pores before mobile water can level.
 // A freely dropped wash has no contact head and keeps its backrun.
 float rate=H.y<=0.?1.:H.z/max(before,1.e-12);
 float contact=head.y*(1.-b.a)*smoothstep(.25,1.65,
   (dot(A,vec4(1))+H.x)/max(before,.00001));
 rate+=.012*contact*(1.-rate);
 release4=rate*A;H.w=rate*H.x;
 A-=release4;H.x-=H.w;
}
