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
Stack fixedStack(ivec2 p){
 float fifth;
 Stack s=loadStack(p,fifth);
 vec4 delta=texelFetch(fixed4,p,0)-texelFetch(base4,p,0);
 return appendLayer(s,max(delta,vec4(0)),max(0.,texelFetch(fixed5,p,0).x-fifth));
}
vec3 dryAt(ivec2 p,vec3 paperColor){
 Stack s=fixedStack(p);
 return s.top+(1.-s.lost)*paperColor/(1.-s.bottom*paperColor);
}
// Compose before filtering. Adjacent cells can have different dry boundaries.
uniform highp sampler2D poreSheet;
uniform float gold;
vec4 support;
ivec2 ll,ur;
void substrate(vec2 p){
 vec2 q=clamp(p-.5,vec2(0),vec2(LAST_CELL)),w=fract(q);
 ll=ivec2(floor(q));ur=min(ll+1,LAST_CELL);
 support=vec4(1.-w.x,w.x,1.-w.x,w.x)*vec4(1.-w.y,1.-w.y,w.y,w.y);
 if(gold<.5)return;
 vec4 sizing=vec4(texelFetch(poreSheet,ll,0).a,texelFetch(poreSheet,ivec2(ur.x,ll.y),0).a,
                  texelFetch(poreSheet,ivec2(ll.x,ur.y),0).a,texelFetch(poreSheet,ur,0).a);
 // A sealed texel contains no substrate sample. Interpolate over real
 // pores only. The foil boundary itself is resolved by the vector pass.
 vec4 weights=(1.-step(vec4(.9999),sizing))*support;
 float sum=dot(weights,vec4(1));
 if(sum>1.e-5&&sum<.99999)support=weights/sum;
}
vec4 onPaper(highp sampler2D tex){
 return texelFetch(tex,ll,0)*support.x+texelFetch(tex,ivec2(ur.x,ll.y),0)*support.y+
        texelFetch(tex,ivec2(ll.x,ur.y),0)*support.z+texelFetch(tex,ur,0)*support.w;
}
vec3 dryColor(vec3 base){
 return dryAt(ll,base)*support.x+dryAt(ivec2(ur.x,ll.y),base)*support.y+
        dryAt(ivec2(ll.x,ur.y),base)*support.z+dryAt(ur,base)*support.w;
}
uniform highp sampler2D coat,film,mobile,heavy;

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

float heightAt(vec2 p){return sampleGrid(paper,p*2.).r;}
// Local optical column in the ordered layer. A microscopic column
// sees an effective path h. For F(x)=Rtop+T^2 x/(1-Rback*x), compute F^h
// via the two eigenvalues of its 2x2 transfer matrix. No inverse or log
// of an opaque layer. The limit of coincident roots is h / lambda.
vec3 inColumn(Stack s,vec3 base,float h){
 vec3 z=s.lost+s.top*s.bottom;
 vec3 d=sqrt(max(vec3(0),z*z-4.*s.top*s.bottom));
 vec3 a=1.+.5*(d-z);
 vec3 ratio=clamp((1.-s.lost)/(a*a),0.,1.);
 vec3 t=pow(ratio,vec3(h));
 vec3 u=mix(vec3(h)/a,(1.-t)/max(d,vec3(.000001)),step(.0003,d));
 return ((1.-u*(.5*(z+d)))*base+u*s.top)/(1.+u*(.5*(z-d)-s.bottom*base));
}
// Project a unit hat onto a finite interval about x. Weights sum to
// one, preserve the first moment and are continuous at every pore.
vec3 aperture(float x,float halfSpan){
 vec2 v=vec2(-x,x);
 vec2 u=clamp(.5+.5*v/halfSpan,0.,1.);
 vec2 w=u*(v+halfSpan*(1.-u));
 return vec3(w.x,1.-w.x-w.y,w.y);
}
float localRise(highp sampler2D image,vec2 p){
 vec3 x=aperture(fract(p.x)-.5,.5),y=aperture(fract(p.y)-.5,.5);
 ivec2 last=textureSize(image,0)-1;
 float h=0.;
 for(int j=0;j<9;j++){
  ivec2 d=ivec2(j%3,j/3);
  ivec2 c=clamp(ivec2(floor(p))+d-1,ivec2(0),last);
  h+=x[d.x]*y[d.y]*dot(texelFetch(image,c,0).xy,vec2(.78,.22));
 }
 return h;
}
float column(vec2 p,vec4 surface,float grain,float detail,out float crown){
 // Relative relief in excess of what the flow grid already represents.
 // A fibre crown shortens the path. A mineral-filled hollow lengthens it.
 float dh=localRise(paper,p*2.)-localRise(poreSheet,p);
 crown=detail*dh*(1.-surface.w);
 return max(.24,1.-detail*mix(.76,1.03,grain)*dh*(1.-.8*surface.w));
}
vec3 resolved(vec2 p,vec3 base,vec4 surface,float grain,float detail){
 vec2 q=fract(p)-.5;
 // Sizing keeps the deposit near the top, reducing the lateral path.
 // Keep a small contact aperture for thin outlines on highly sized paper.
 float reach=.48*detail*(1.-.86*surface.w);
 float crown;
 float h=column(p,surface,grain,detail,crown);
 // The same raised filaments that catch the outer hairs cover more of a
 // pore at the paper surface. Resolve the uncovered part between them.
 // Weight measured reflectances only, with non-negative, normalized
 // support. No new footprint, and no edge term for a uniform deposit.
 float absorb=1.-smoothstep(.65,.94,surface.w);
 float coverage=clamp(crown*10.*absorb,-.82,2.);
 // At microscope scale the fibre ends occupy compact patches. Taper
 // the projected basis towards its support boundary, without negative
 // lobes at a paper/ink transition. Full sizing keeps the thin contact.
 float compact=.83*absorb*smoothstep(.18,.94,detail);
 vec3 x=aperture(q.x,reach),y=aperture(q.y,reach);
 vec3 light=vec3(0);
 float sum=0.;
 for(int j=0;j<9;j++){
  ivec2 d=ivec2(j%3,j/3);
  ivec2 c=clamp(ivec2(floor(p))+d-1,ivec2(0),LAST_CELL);
  float w=x[d.x]*y[d.y];
  if(gold>.5&&texelFetch(poreSheet,c,0).a>=.9999)w=0.;
  Stack stack=fixedStack(c);
  w*=mix(1.,w,compact)*(1.+coverage*stack.lost.g);
  light+=w*inColumn(stack,base,h);
  sum+=w;
 }
 return sum>.0001?light/sum:base;
}

vec3 optics(vec2 p,vec4 b,vec3 base,float water,float mode){
 substrate(p);
 vec4 a=onPaper(coat),h=onPaper(film);
 if(nibRect.z>nibRect.x){
  vec3 dose=contactAt(p);
  for(int i=0;i<2;i++){
   int channel=int(nibIds[i]);
   if(channel<4)a[channel]+=dose[i];
   if(channel==4)h.x+=dose[i];
  }
  h.y+=dose.z;
 }
 vec4 m=onPaper(mobile),f=onPaper(fixed4);
 float mn=onPaper(heavy).x,fn=onPaper(fixed5).x;
 float fixedMass=dot(f,vec4(1))+fn;
 float total=dot(a+m,vec4(1))+h.x+mn+fixedMass;
 if(mode==0.&&total+h.y+water==0.)return base;
 if(mode==3.)return vec3(1.-exp(-h.y*4.),1.-exp(-water*3.),1.-exp(-fixedMass*3.));
 if(mode==4.)return vec3(1.-exp(-total*4.),.62*(1.-exp(-water*6.)),1.-exp(-water*6.));
 if(mode==5.)return mix(vec3(.97,.92,.82),vec3(.07,.1,.13),1.-exp(-fixedMass*3.));
 if(mode==1.)return mix(base,vec3(.025,.055,.095),1.-exp(-total*3.));
 vec3 r=pow(clamp(base,0.,1.),vec3(2.2));
 if(fixedMass>0.){
  // The aperture is resolved only when a pore spans several pixels.
  // Keep the support of the actual stain. Unloaded pores are never inked.
  float detail=smoothstep(1.08,3.8,min(size.x/SHEET.x,size.y/SHEET.y)*zoom)*smoothstep(0.,.008,fixedMass);
  if(detail<.0001)r=dryColor(r);
  else r=resolved(p,r,b,clamp((f.w*.77+fn)/fixedMass,0.,1.),detail);
 }
 r=glaze(r,m,mn);
 r=glaze(r,a,h.x);
 // Air returning to the pores restores diffuse scattering. Use local fixed
 // mass for the weak dry veil. No correction driven by global pigment choice.
 float wet=smoothstep(0.,.123,h.y);
 float swollen=1.-exp(-7.5*water);
 float damp=1.-exp(-9.*water-3.9*h.y);
 vec3 scatter=f.x*vec3(.00056,.00058,.00085)+f.y*vec3(.00020,.00019,.00026)
             +f.z*vec3(.00035,.00062,.00072)+(f.w+fn)*vec3(.0019,.0012,.00075);
 r+=(1.-damp)*scatter/(1.+fixedMass)*(.62+.72*b.x);
 r*=1.-damp*(.23+.062*(1.-b.a));
 if(wet+swollen==0.)return pow(max(r,vec3(0)),vec3(1./2.2));
 vec2 relief=vec2(heightAt(p+vec2(.5,0))-heightAt(p-vec2(.5,0)),
                  heightAt(p+vec2(0,.5))-heightAt(p-vec2(0,.5)));
 vec2 slope=vec2(sampleGrid(film,p+vec2(.7,0)).y-sampleGrid(film,p-vec2(.7,0)).y,
                 sampleGrid(film,p+vec2(0,.7)).y-sampleGrid(film,p-vec2(0,.7)).y);
 if(nibRect.z>nibRect.x)slope+=vec2(contactAt(p+vec2(.7,0)).z-contactAt(p-vec2(.7,0)).z,
                 contactAt(p+vec2(0,.7)).z-contactAt(p-vec2(0,.7)).z);
 // Wet paper suppresses relief and broadens the highlight. Limit steep
 // meniscus slopes so a one-cell contact line cannot act like a mirror.
 // Fibre swelling changes slope at a longer scale than the film. Use
 // neighbouring stored pore water; saturation bounds the differential.
 vec2 swell=vec2(sampleGrid(state,p+vec2(1.6,0)).y-sampleGrid(state,p-vec2(1.6,0)).y,
                 sampleGrid(state,p+vec2(0,1.6)).y-sampleGrid(state,p-vec2(0,1.6)).y);
 vec2 arch=.066*swell/(.21+length(swell))*(1.-b.w)*swollen;
 vec2 micro=.028*relief/(1.+2.6*h.y);
 vec3 N=normalize(vec3(-.134*slope/(.26+length(slope))-micro-arch,1.));
 float binder=(a.y+m.y+f.y)/max(.001,total);
 float smoothness=clamp(.23+.43*b.a+.19*binder+.19*wet-.2*b.y,0.,1.);
 float spec=pow(max(0.,dot(N,normalize(vec3(-.26,.198,1.)))),mix(25.,45.,smoothness));
 float pool=1.-exp(-5.2*h.y);
 r*=1.+dot(arch,vec2(-.69,.43));
 r+=wet*vec3(.93,.96,1.)*(.00082+(.014+.027*smoothness)*spec)*(.56+.44*pool);
 return pow(max(r,vec3(0)),vec3(1./2.2));
}
