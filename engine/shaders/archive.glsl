#version 300 es
precision highp float;
uniform highp sampler2D fixed4,fixed5,film,state,old4,old5;
layout(location=0)out vec4 first;
layout(location=1)out float last;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 bool dry=texelFetch(film,p,0).y==0.&&texelFetch(state,p,0).y==0.;
 first=dry?texelFetch(fixed4,p,0):texelFetch(old4,p,0);
 last=dry?texelFetch(fixed5,p,0).x:texelFetch(old5,p,0).x;
}
