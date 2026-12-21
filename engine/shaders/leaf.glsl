#version 300 es
precision highp float;
in vec2 local;
flat in vec4 shape;
layout(location=0)out vec2 foil;
void main(){
 vec2 p=local/vec2(1.,shape.y);
 float t=6.28*shape.z;
 float side=max(abs(p.x+.24*p.y),abs(p.y-.11*p.x));
 float cut=max(.86*p.x+.72*p.y,-.78*p.x+.53*p.y);
 float tear=.12*sin(p.x*3.+t)*sin(p.y*4.2)+.24*cos(p.x+t+p.y*1.9);
 float d=shape.x-max(side,cut)+tear*min(1.,shape.x);
 if(d<-.48)discard;
 float fold=sin(.95*p.x+.47*p.y+t)+.32*sin(4.*p.y-t);
 float facet=.5+.29*cos(shape.w)+.25*fold+.07*cos(p.x*7.-p.y*4.);
 foil=vec2(clamp(.5+d,0.,1.),clamp(facet,0.,1.));
}
