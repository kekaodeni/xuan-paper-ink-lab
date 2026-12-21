#version 300 es
precision highp float;
uniform highp sampler2D weave,foil;
uniform float sizing,seed;
layout(location=0) out vec4 paper;
layout(location=1) out vec2 axis;
layout(location=2) out float formation;
float pulp(vec2 cell){
 vec3 h=fract(vec3(cell.xyx+seed)*vec3(.1031,.11369,.13787));
 h+=dot(h,h.yzx+19.19);
 return fract((h.x+h.y)*h.z)-.5;
}
float floc(vec2 p){
 vec2 a=floor(p),w=smoothstep(vec2(0),vec2(1),fract(p));
 return mix(mix(pulp(a),pulp(a+vec2(1,0)),w.x),
            mix(pulp(a+vec2(0,1)),pulp(a+1.),w.x),w.y);
}
void main(){
 vec4 f=texelFetch(weave,ivec2(gl_FragCoord.xy),0);
 vec2 p=gl_FragCoord.xy;
 formation=floc(p/142.)+.65*floc(p/57.)+.32*floc(p/23.);
 f*=1.+.22*formation;
 float h=1.-exp(-f.x*1.4);
 float b=1.-exp(-f.y*1.35);
 paper=vec4(h,.035+.88*b,1.22-.55*b,min(.998,sizing*(.95+.1*h)));
 axis=f.zw/max(.16,f.y);
 paper.a=mix(paper.a,1.,texelFetch(foil,ivec2(p),0).x);
}
