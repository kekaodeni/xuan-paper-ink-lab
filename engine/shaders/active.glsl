#version 300 es
precision highp float;
uniform highp sampler2D state,film,older,oldFilm,fixed4,fixed5,pressure,oldHead,coat,mobile,heavy;
out vec4 activeTile;
void main(){
 ivec2 origin=ivec2(gl_FragCoord.xy)*16;
 float peak=0.,transient=0.;
 for(int y=0;y<16;y++)for(int x=0;x<16;x++){
  ivec2 q=origin+ivec2(x,y);
  // Include the previous wet front and every mobile pigment. An empty
  // surface film alone is insufficient to certify a motionless sheet.
  vec4 h=texelFetch(film,q,0);
  transient=max(transient,texelFetch(state,q,0).y+h.y+h.x);
  transient=max(transient,texelFetch(older,q,0).y+texelFetch(oldFilm,q,0).y);
  transient=max(transient,texelFetch(pressure,q,0).x+texelFetch(oldHead,q,0).x);
  transient=max(transient,dot(texelFetch(coat,q,0)+texelFetch(mobile,q,0),vec4(1))+texelFetch(heavy,q,0).x);
  peak=max(peak,dot(texelFetch(fixed4,q,0),vec4(1))+texelFetch(fixed5,q,0).x);
 }
 activeTile=vec4(peak+transient>0.?1.:0.,transient>0.?1.:0.,0.,1.);
}
