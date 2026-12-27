#version 300 es
precision highp float;
precision highp int;
uniform float seed;
#ifdef DISPLAY
uniform vec2 center,size;
uniform float zoom;
out vec2 uv;
#endif
out vec2 local;
flat out vec4 shape;
float sampleID(uint group,uint n){
 uint h=group*127u+uint(seed)+n;
 h^=h>>16;h*=0x7feb352du;h^=h>>15;h*=0x846ca68bu;h^=h>>16;
 return float(h>>8)/16777216.;
}
void main(){
 uint i=uint(gl_InstanceID);
 // A broad scatter plus satellite tears around independently thrown parents.
 uint group=i/9u;
 vec2 origin=vec2(sampleID(group,1u),sampleID(group,2u))*1024.;
#if WIDE_SHEET
 // Retain the central sheet's flecks. Give the wings fresh parent IDs.
 float wing=.5*(SHEET.x-1024.);
 if(group<512u)origin.x+=wing;
 else{
  origin.x*=wing/1024.;
  if((group&1u)!=0u)origin.x+=1024.+wing;
 }
#endif
 float phi=6.283*sampleID(i,3u);
 float radius=.48+6.9*pow(sampleID(i,4u),3.3);
 if(i%9u!=0u){
  origin+=vec2(cos(phi),sin(phi))*(4.+55.*pow(sampleID(i,5u),2.));
  radius*=.18+.43*sampleID(i,6u);
 }
 float angle=sampleID(i,7u)*6.283;
 float aspect=.31+.69*sampleID(i,8u);
 shape=vec4(radius,aspect,sampleID(i,9u),angle);
 int v=gl_VertexID;
 local=(vec2(v&1,v>>1)*2.-1.)*(1.6*radius+1.);
 vec2 p=origin+mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*local;
#ifdef DISPLAY
 uv=p;
 gl_Position=vec4((p-center)*(zoom*min(size.x/SHEET.x,size.y/SHEET.y)*2.)/size,0.,1.);
#else
 gl_Position=vec4(p/(.5*SHEET)-1.,0.,1.);
#endif
}
