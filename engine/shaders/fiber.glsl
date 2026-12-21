#version 300 es
precision highp float;
uniform float seed,rotation;
uniform vec3 shape;
out vec4 strand;
out vec2 along;
uint hash(uint v){
 v^=v>>16; v*=0x7feb352du; v^=v>>15; v*=0x846ca68bu;return v^(v>>16);
}
float rnd(uint k){return float(hash(uint(gl_InstanceID)*19u+uint(seed)+k)>>8)*5.96046448e-8;}
void main(){
 int id=gl_InstanceID;
 vec3 spec=id<2600?vec3(314.,5.1,.53):id<12300?vec3(146.,2.8,.39):vec3(53.,1.45,.29);
 float len=spec.x*(.54+.92*rnd(2u)), width=spec.y*(.6+.8*rnd(3u));
 float angle=(rnd(4u)-.5)*3.141593;
 if(rnd(5u)<.32)angle*=.38;
 len*=shape.x;
 width*=shape.y;
 // Long laid bundles interspersed with crossing fibers and fine frayed ends.
 if(shape.z>.5){
  float bias=rnd(10u)<.14?.96:.14;
  angle=angle*bias+.17*sin(11.*rnd(0u)+7.*rnd(1u))+.19;
  if(id<2600)width*=1.48;
 }
 vec2 d=vec2(cos(angle),sin(angle)), n=vec2(-d.y,d.x);
 float t=float(gl_VertexID/2)/16., s=float(gl_VertexID%2)*2.-1.;
 float bend=(rnd(6u)-.5)*.36,phase=6.28*rnd(7u);
 bend*=1.-.54*shape.z;
 float curve=bend*4.*t*(1.-t)+.026*sin(7.*t+phase)+.008*sin(18.*t+phase);
 if(shape.z>.5){
  curve+=.004*sin(24.*t+phase);
  width*=.85+.22*sin(t*18.+phase);
 }
 vec2 c=vec2(rnd(0u),rnd(1u))*2400.-176.;
 vec2 p=c+len*((t-.5)*d+n*curve)+n*s*width*(.22+.45*sin(3.14159*t));
 vec2 a=normalize(d+n*(bend*(4.-8.*t)+.182*cos(7.*t+phase)+.144*cos(18.*t+phase)+shape.z*.096*cos(24.*t+phase)));
 strand=vec4(a.x*a.x-a.y*a.y,2.*a.x*a.y,spec.z*(.6+.8*rnd(8u)),rnd(9u));
 along=vec2(t,s);
 mat2 rot=mat2(cos(rotation),sin(rotation),-sin(rotation),cos(rotation));
 strand.xy=rot*(rot*strand.xy);
 gl_Position=vec4(rot*(p/1024.-1.),0.,1.);
}
