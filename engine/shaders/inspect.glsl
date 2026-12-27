#version 300 es
precision highp float;
uniform highp sampler2D state,paper,pulp;
uniform float view,zoom,split;
uniform vec2 size,center;
uniform vec3 white;
out vec4 color;
// SAMPLER
// OPTICS
float lineDist(vec2 p,vec2 a,vec2 b){
 vec2 v=b-a;
 return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));
}
void main(){
 vec2 xy=gl_FragCoord.xy;
#if WIDE_SHEET
 float scale=1./min(size.x/SHEET.x,size.y/SHEET.y)/zoom;
#else
 float scale=1024./min(size.x,size.y)/zoom;
#endif
 vec2 p=center+(xy-size*.5)*scale;
 if(any(lessThan(p,vec2(0)))||any(greaterThan(p,SHEET))){color=vec4(.13,.15,.15,1);return;}
 vec4 b=sampleGrid(paper,p*2.);
 vec4 m=sampleGrid(state,p);
 float w=max(m.y,0.),ink=1.-exp(-5.*w);
 float light=sampleGrid(paper,p*2.+vec2(1,-1)).x-b.x;
 float mode=xy.x<size.x*split?0.:view;
 float detail=smoothstep(1.,5.,zoom);
 float grain=sampleGrid(pulp,p*2.).r;
 vec3 ivory=white;
 vec3 c=ivory+mix(.43,1.,detail)*(.063*light-.032*b.x)
        -.036*grain-.007*(1.-detail);
#ifdef INK
 if(mode!=1.&&mode!=2.)c=optics(p,b,c,w,mode);
#else
 c=mix(c,vec3(.045,.072,.078),ink);
#endif
 if(mode==1.){
  c=mix(vec3(.085,.147,.15),vec3(1.,.883,.65),.68*b.x+.32*b.y)+.23*light+.04*b.z;
  c=mix(c,vec3(.02,.43,.54),.72*ink);
#ifdef INK
  c=optics(p,b,c,w,mode);
#endif
 }else if(mode==2.){
  float v=length(m.zw);
  c=mix(vec3(.035,.09,.125),vec3(.035,.42,.48),sqrt(ink));
  c=mix(c,vec3(.98,.52,.18),smoothstep(.002,.044,v)*smoothstep(0.,.04,w));
  vec2 cell=(floor(xy/25.)+.5)*25.;
  vec4 field=sampleGrid(state,center+(cell-size*.5)*scale);
  float speed=length(field.zw);
  if(speed>.001&&field.y>.002){
   vec2 d=field.zw/speed;
   vec2 q=vec2(dot(xy-cell,d),dot(xy-cell,vec2(-d.y,d.x)));
   float s=3.+6.*min(1.,speed/.024);
   float dist=min(lineDist(q,vec2(-s,0),vec2(s,0)),lineDist(vec2(q.x,abs(q.y)),vec2(s,0),vec2(s-3.,3.)));
   c=mix(c,vec3(1.,.965,.79),1.-smoothstep(.25,1.3,dist));
  }
 }
 color=vec4(c,1);
}
