uniform highp sampler2D fixed4,fixed5,base4,front,back,loss;
void layer(out vec3 R,out vec3 T2,vec4 mass,float fifth){
 if(dot(mass,vec4(1))+fifth<=0.){R=vec3(0);T2=vec3(1);return;}
 vec3 K=// ABSORB
 vec3 S=// SCATTER
 vec3 a=1.+K/max(S,vec3(1.e-12));
 vec3 b=sqrt(max(a*a-1.,vec3(1.e-10)));
 vec3 t=exp(-b*S),v=1.-t*t;
 vec3 den=a*v+b*(1.+t*t);
 R=v/den;vec3 T=2.*b*t/den;
 T2=T*T;
}
// Ordered diffuse two-port. Store 1-T^2 so a cleared buffer is transparent.
// front.a is the fifth mass checkpoint. back.a and loss.rg hold 1-T^2.
struct Stack { vec3 top; vec3 bottom; vec3 lost; };
Stack loadStack(ivec2 p,out float fifth){
 vec4 f=texelFetch(front,p,0),b=texelFetch(back,p,0);
 fifth=f.a;
 return Stack(f.rgb,b.rgb,vec3(b.a,texelFetch(loss,p,0).rg));
}
Stack appendLayer(Stack s,vec4 mass,float fifth){
 if(dot(mass,vec4(1))+fifth<=0.)return s;
 vec3 R,T2;
 layer(R,T2,mass,fifth);
 vec3 inv=1./(1.-R*s.top),pass=1.-s.lost;
 return Stack(R+T2*s.top*inv,s.bottom+pass*R*inv,1.-pass*T2*inv*inv);
}
// END STACK
vec3 glaze(vec3 base,vec4 mass,float fifth){
 vec3 R,T2;
 layer(R,T2,mass,fifth);
 return R+T2*base/(1.-R*base);
}
vec3 dryAt(ivec2 p,vec3 paperColor){
 float fifth;
 Stack s=loadStack(p,fifth);
 vec4 delta=texelFetch(fixed4,p,0)-texelFetch(base4,p,0);
 s=appendLayer(s,max(delta,vec4(0)),max(0.,texelFetch(fixed5,p,0).x-fifth));
 return s.top+(1.-s.lost)*paperColor/(1.-s.bottom*paperColor);
}
// Compose before filtering. Adjacent cells can have different dry boundaries.
vec3 dryColor(vec2 p,vec3 base){
 vec2 q=clamp(p-.5,vec2(0),vec2(textureSize(fixed4,0)-1));
 ivec2 a=ivec2(floor(q)),b=ivec2(ceil(q));
 vec2 t=fract(q);
 return mix(mix(dryAt(a,base),dryAt(ivec2(b.x,a.y),base),t.x),
            mix(dryAt(ivec2(a.x,b.y),base),dryAt(b,base),t.x),t.y);
}
uniform highp sampler2D coat,film,mobile,heavy;
uniform float gold;
uniform highp sampler2D nib;
uniform vec4 nibRect;
uniform vec2 nibIds;
vec3 contactAt(vec2 p){
 if(nibRect.z<=nibRect.x||any(lessThan(p,nibRect.xy-.5))||any(greaterThan(p,nibRect.zw+.5)))return vec3(0);
 vec2 v=p-.5;
 ivec2 q=ivec2(floor(v));
 vec2 f=fract(v);
 vec3 value=vec3(0);
 for(int i=0;i<4;i++){
  ivec2 off=ivec2(i&1,i>>1),s=q+off;
  if(any(lessThan(s,ivec2(nibRect.xy)))||any(greaterThanEqual(s,ivec2(nibRect.zw))))continue;
  vec2 w=mix(1.-f,f,vec2(off));
  value+=w.x*w.y*texelFetch(nib,s,0).xyz;
 }
 return value;
}
uniform highp sampler2D foilMap;
float heightAt(vec2 p){return sampleGrid(paper,p*2.).r;}
vec3 optics(vec2 p,vec4 b,vec3 base,float water,float mode){
 vec4 a=sampleGrid(coat,p),h=sampleGrid(film,p);
 if(nibRect.z>nibRect.x){
  vec3 dose=contactAt(p);
  for(int i=0;i<2;i++){
   int channel=int(nibIds[i]);
   if(channel<4)a[channel]+=dose[i];
   if(channel==4)h.x+=dose[i];
  }
  h.y+=dose.z;
 }
 vec4 m=sampleGrid(mobile,p),f=sampleGrid(fixed4,p);
 float mn=sampleGrid(heavy,p).x,fn=sampleGrid(fixed5,p).x;
 float fixedMass=dot(f,vec4(1))+fn;
 float total=dot(a+m,vec4(1))+h.x+mn+fixedMass;
 if(mode==0.&&total+h.y+water==0.)return base;
 if(mode==3.)return vec3(1.-exp(-h.y*4.),1.-exp(-water*3.),1.-exp(-fixedMass*3.));
 if(mode==4.)return vec3(1.-exp(-total*4.),.62*(1.-exp(-water*6.)),1.-exp(-water*6.));
 if(mode==5.)return mix(vec3(.97,.92,.82),vec3(.07,.1,.13),1.-exp(-fixedMass*3.));
 if(mode==1.)return mix(base,vec3(.025,.055,.095),1.-exp(-total*3.));
 vec3 r=pow(clamp(base,0.,1.),vec3(2.2));
 if(fixedMass>0.)r=dryColor(p,r);
 r=glaze(r,m,mn);
 r=glaze(r,a,h.x);
 float wet=smoothstep(0.,.065,h.y);
 float damp=1.-exp(-15.*water-4.*h.y);
 r*=1.-.31*damp;
 if(wet==0.)return pow(max(r,vec3(0)),vec3(1./2.2));
 vec2 relief=vec2(heightAt(p+vec2(.5,0))-heightAt(p-vec2(.5,0)),
                  heightAt(p+vec2(0,.5))-heightAt(p-vec2(0,.5)));
 vec2 slope=vec2(sampleGrid(film,p+vec2(.7,0)).y-sampleGrid(film,p-vec2(.7,0)).y,
                 sampleGrid(film,p+vec2(0,.7)).y-sampleGrid(film,p-vec2(0,.7)).y);
 if(nibRect.z>nibRect.x)slope+=vec2(contactAt(p+vec2(.7,0)).z-contactAt(p-vec2(.7,0)).z,
                 contactAt(p+vec2(0,.7)).z-contactAt(p-vec2(0,.7)).z);
 // Wet paper suppresses relief and broadens the highlight. Limit steep
 // meniscus slopes so a one-cell contact line cannot act like a mirror.
 vec3 N=normalize(vec3(-.19*slope/(.28+length(slope))-.013*relief,1.));
 float spec=pow(max(0.,dot(N,normalize(vec3(-.24,.18,1.)))),35.);
 float roughness=.85-.32*b.y+.14*b.x;
 r+=wet*vec3(.93,.96,1.)*(.001+.032*spec)*roughness;
 return pow(max(r,vec3(0)),vec3(1./2.2));
}
