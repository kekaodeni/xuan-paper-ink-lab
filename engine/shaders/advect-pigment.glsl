#version 300 es
precision highp float;
uniform highp sampler2D paper,axis,network,state,film,released,mobile,heavy,fixed4,fixed5,pressure;
uniform float edgeBoost,evap,filtering,anisotropy,uniformSheet;
uniform vec4 sizes,retention;
uniform float size5;
layout(location=0)out vec4 flow4;
layout(location=1)out float flow5;
layout(location=2)out vec4 fixture4;
layout(location=3)out float fixture5;
const ivec2 offsets[8]=ivec2[8](ivec2(1,0),ivec2(-1,0),ivec2(0,1),ivec2(0,-1),
 ivec2(1,1),ivec2(-1,-1),ivec2(-1,1),ivec2(1,-1));
vec4 material(ivec2 p){
 return mix(texelFetch(network,p,0),vec4(0.,0.,.65,.4),uniformSheet);
}
vec4 quantize(vec4 x){
#ifdef HALF
 return vec4(unpackHalf2x16(packHalf2x16(x.xy)),unpackHalf2x16(packHalf2x16(x.zw)));
#else
 return x;
#endif
}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 vec4 m=texelFetch(state,p,0),b=texelFetch(paper,p,0);
 b.xyz=mix(b.xyz,vec3(.3,.36,1.),uniformSheet);
 vec4 a=texelFetch(mobile,p,0);
 float a5=texelFetch(heavy,p,0).x;
 vec4 f=texelFetch(film,p,0);
 vec4 fresh=texelFetch(released,p,0);
 vec4 mass=a+fresh;
 float mineral=a5+f.w;
 fixture4=texelFetch(fixed4,p,0);
 fixture5=texelFetch(fixed5,p,0).x;
 flow4=vec4(0);flow5=0.;
 // Transport is local to one lattice link. In a pigment-free water
 // region the immutable fixture is already copied above. Neighbours
 // can only donate their previous mobile mass, never fresh release.
 if(mineral+dot(mass,vec4(1))==0.){
  if(m.y+f.y==0.)return;
  vec4 nearby=vec4(0);
  for(int j=0;j<8;j++){
   ivec2 q=clamp(p+offsets[j],ivec2(0),LAST_CELL);
   nearby+=texelFetch(mobile,q,0);
   nearby.x+=texelFetch(heavy,q,0).x;
  }
  if(dot(nearby,vec4(1))==0.)return;
 }
 vec4 net=material(p);
 float wet=m.y+.14*f.y;
 float raw=pow(1.-b.a,3.);
 float trap=0.,front=0.;
 vec2 dir=texelFetch(axis,p,0).xy;
 vec2 contact=texelFetch(pressure,p,0).xy;
 float pulse=contact.x;
 // Direct fiber capture during film release. Coarse red earth and
 // carbon with more binder leave more pigment at the contact site.
 vec4 bound=fresh*min(vec4(.94),contact.y*vec4(.66,.94,.42,1.32)*(.91+.16*b.x));
 fixture4+=bound;
 mass-=bound;
 // Coarse cinnabar released from a compressed film binds on first
 // contact too. Only the suspended remainder travels with the water.
 float caught=f.w*min(.96,contact.y*(.47+.35*net.w));
 fixture5+=caught;
 mineral-=caught;
 // Reciprocal octagonal stencil. A diagonal has 1/4 axial flux in
 // the diffusive limit (fourth moment isotropy). Both ends use the same cap.
 for(int i=0;i<8;i++){
  float weight=i<4?.8:.2;
  ivec2 d=offsets[i],q=p+d;
  if(any(notEqual(q,clamp(q,ivec2(0),LAST_CELL))))continue;
  vec4 c=texelFetch(paper,q,0);
  c.xyz=mix(c.xyz,vec3(.3,.36,1.),uniformSheet);
  if(c.a>=.9999){trap+=weight;continue;}
  vec4 n=texelFetch(state,q,0);
  vec4 otherFilm=texelFetch(film,q,0);
  float other=n.y+.14*otherFilm.y;
  if(min(wet,other)<=0.)continue;
  float slope=(wet-other)/(wet+other+.025);
  vec2 basis=vec2(d.x*d.x-d.y*d.y,d.x*d.y);
  float align=dot(basis,.5*(dir+texelFetch(axis,q,0).xy));
  vec4 adj=material(q),link=.5*(adj+net);
  float free=pow(1.-max(b.a,c.a),2.);
  float access=mix(.215,.119+.251*(1.-link.z),free);
  float gate=smoothstep(0.,mix(.009,access,filtering),min(wet,other));
  float strain=.5*(b.y+c.y);
  align*=1.-uniformSheet;
  float open=gate*pow(1.-max(b.a,c.a),1.7)*(1.+.65*align);
  vec2 channel=link.xy/max(.32,length(link.xy));
  float along=dot(channel,basis);
  open*=max(.018,1.+(1.35*anisotropy+.31*free)*along);
  open*=mix(.91,.19+1.78*link.z,free);
  float filament=smoothstep(.11,.74,.81*align+.58*along);
  open*=1.+free*filament*(1.-smoothstep(.05,.29,min(wet,other)))*.91;
  float speed=dot(.5*(m.zw+n.zw),vec2(d));
  // Positive drift transports mass toward the neighbor. Each reverse link
  // evaluates the same coefficients with the opposite sign.
  float drying=edgeBoost*evap*(1.-smoothstep(.03,.42,min(wet,other)));
  // A sudden rise in liquid head displaces mobile pigment in adjacent wet pores.
  float head=(m.y+f.y-n.y-otherFilm.y)/(wet+other+.13);
  float refill=smoothstep(.16,.8,max(f.y,otherFilm.y));
  // The dried film eventually breaks hydraulic continuity. The outward
  // drive is strongest just behind the exposed edge, not at the last site.
  float pull=1.18*drying*(1.-.54*(1.-smoothstep(.052,.218,min(wet,other))));
  float drift=.89*speed+(.071+.023*free+pull)*slope+refill*head*1.65;
  drift+=5.*(pulse-texelFetch(pressure,q,0).x);
  // A dilute front follows small connected menisci instead of a single
  // arrest isoline. Dispersion is a symmetric flux, never an image filter.
  float disperse=.039+.027*free*(1.-smoothstep(.035,.35,min(wet,other)))*(.41+link.z);
  // A thin wall film remains connected even when the main throat pins.
  // Limit this parallel path by water availability and adsorption capacity
  // rather than transporting an arbitrary fraction of a dense suspension.
  float pos=weight*min(.233,open*(disperse+max(0.,drift)));
  float neg=weight*min(.233,open*(disperse+max(0.,-drift)));
  float rim=smoothstep(.0003,.012,min(wet,other))*(1.-smoothstep(.081,.215,min(wet,other)));
  float wick=min(.233*weight-max(pos,neg),weight*filtering*free*.2*rim*(.2+.66*link.z+.69*filament));
  float resistance=filtering*(.48*strain+.18*(1.-align));
  vec4 mobility=max(vec4(.025),(1.-resistance)*(1.-.89*sizes*filtering));
  float mobility5=max(.025,(1.-resistance)*(1.-.89*size5*filtering));
  // Coarse particles drop into hollows and resist climbing out.
  float stepUp=clamp((net.w-adj.w)*.27,-.3,.3)*filtering;
  // A binder-retained fraction of red earth can remain on fiber crowns.
  vec4 climb=sizes*sizes*stepUp*retention;
  vec4 otherPigment=texelFetch(mobile,q,0);
  vec4 small=max(vec4(0),1.-1.74*sizes);
  vec4 thinner=min(otherPigment,vec4(min(.004,.42*other)))-min(a,vec4(min(.004,.42*wet)));
  mass+=mobility*((1.+climb)*neg*otherPigment-(1.-climb)*pos*a+wick*small*thinner);
  mineral+=mobility5*((1.+stepUp)*neg*texelFetch(heavy,q,0).x-(1.-stepUp)*pos*a5);
  front+=weight*max(0.,slope);
 }
 // Deposition only acts on incoming + mobile pigment. Fixed mass is immutable.
 // Filter over a range of throat sizes. Keep a slowly moving fringe
 // in connected channels instead of arresting every particle at one level.
 float retain=mix(.156,.046+.098*(1.-net.z),raw);
 float dry=1.-smoothstep(.0,mix(.009,retain,filtering),wet);
 float stall=1.-smoothstep(.0,.024,length(m.zw));
 float settling=.00034+.00039*stall+.0013*b.y*filtering;
 // Retention by the receding meniscus is stronger at narrow throats.
 float meniscus=smoothstep(.019,.042,wet)*(1.-smoothstep(.058,.086,wet));
 float wall=.021*raw*filtering*meniscus*(1.45-net.z)+edgeBoost*evap*(.002*front+.002*trap);
 float valley=net.w*net.w;
 vec4 rate=clamp(vec4(dry+settling+wall)+sizes*sizes*(.003+.034*valley),0.,1.);
 float rate5=clamp(dry+settling+wall+size5*size5*(.009+.06*valley),0.,1.);
 // Fine particles can spend longer in the wetting film on a pore wall.
 // Defer at most a fraction of *this* step's dry capture. Fixed pigment
 // never re-enters the fluid. A dry pore has zero wall capacity.
 float limit=min(.00048*(.6+.72*net.z),.52*wet);
 vec4 hold=.94*filtering*pow(1.-b.a,1.5)*clamp(1.37-2.12*sizes,0.,1.)*
           smoothstep(.0004,.012,wet)*min(mass*dry,vec4(limit));
 flow4=quantize(max(vec4(0),mass*(1.-rate)+hold));
 flow5=quantize(vec4(max(0.,mineral*(1.-rate5)))).x;
 fixture4+=max(vec4(0),mass-flow4);
 fixture5+=max(0.,mineral-flow5);
}
