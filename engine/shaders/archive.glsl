#version 300 es
precision highp float;
// STACK
uniform highp sampler2D film,state;
layout(location=0)out vec4 first;
layout(location=1)out vec4 top;
layout(location=2)out vec4 bottom;
layout(location=3)out vec2 lost;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 float fifth;
 Stack s=loadStack(p,fifth);
 first=texelFetch(base4,p,0);
 if(texelFetch(film,p,0).y==0.&&texelFetch(state,p,0).y==0.){
  vec4 f=texelFetch(fixed4,p,0);
  float h=texelFetch(fixed5,p,0).x;
  s=appendLayer(s,max(f-first,vec4(0)),max(h-fifth,0.));
  first=f;fifth=h;
 }
 top=vec4(s.top,fifth);
 bottom=vec4(s.bottom,s.lost.r);
 lost=s.lost.gb;
}
