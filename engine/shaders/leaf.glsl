#version 300 es
precision highp float;
in vec2 local;
flat in vec4 shape;
#ifdef DISPLAY
in vec2 uv;
uniform highp sampler2D sheet;
out vec4 metal;
#else
layout(location=0)out vec2 foil;
#endif
void main(){
 vec2 p=local/vec2(1.,shape.y);
 float t=6.28*shape.z;
 float side=max(abs(p.x+.24*p.y),abs(p.y-.11*p.x));
 float cut=max(.86*p.x+.72*p.y,-.78*p.x+.53*p.y);
 float tear=.12*sin(p.x*3.+t)*sin(p.y*4.2)+.24*cos(p.x+t+p.y*1.9);
 float d=shape.x-max(side,cut)+tear*min(1.,shape.x);
#ifdef DISPLAY
 // Resolve the same torn edge in display pixels. Projected pixel width,
 // rather than the transport lattice, sets the antialiasing footprint.
 // Use the affine local coordinate differentials. fwidth of a folded
 // distance changes with pixel-quad parity when the camera moves one pixel.
 vec2 grad=abs(p.x+.24*p.y)>abs(p.y-.11*p.x)?vec2(1.,.24):vec2(-.11,1.);
 if(cut>side)grad=.86*p.x+.72*p.y>-.78*p.x+.53*p.y?vec2(.86,.72):vec2(-.78,.53);
 float px=max(.001,abs(dot(grad,dFdx(p)))+abs(dot(grad,dFdy(p))));
 if(d<-.65*px||any(lessThan(uv,vec2(0)))||any(greaterThanEqual(uv,SHEET)))discard;
 vec2 q=p/shape.x;
 vec2 axis=vec2(cos(t),sin(t)),crossing=vec2(-axis.y,axis.x);
 float fold1=dot(q,axis)+.13*sin(3.1*q.y+t)+.38*cos(t+1.);
 float fold2=dot(q,crossing)+.38*q.x*q.y-.21-.14*sin(t);
 float fold3=abs(fold1)-.62*fold2-.15;
 float a=shape.w+t;
 vec2 face=vec2(cos(a),sin(a));
 vec2 slope=.18*face+.172*tanh(12.*fold1)*axis+.124*tanh(13.*fold2)*crossing
            +.076*tanh(23.*fold3)*vec2(.82,-.57);
 // Fine creases take a weak imprint of the supporting pulp.
 vec2 f=fract(uv*2.-.5);
 ivec2 k=ivec2(floor(uv*2.-.5));
 vec4 h=vec4(texelFetch(sheet,clamp(k,ivec2(0),LAST_FIBRE),0).x,
             texelFetch(sheet,clamp(k+ivec2(1,0),ivec2(0),LAST_FIBRE),0).x,
             texelFetch(sheet,clamp(k+ivec2(0,1),ivec2(0),LAST_FIBRE),0).x,
             texelFetch(sheet,clamp(k+1,ivec2(0),LAST_FIBRE),0).x);
 float fibre=mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
 slope+=(fibre-.36)*.19*crossing;
 vec3 n=normalize(vec3(slope,1.));
 float irradiance=dot(n,normalize(vec3(-.42,.57,.7)));
 float broad=smoothstep(.34,1.,irradiance);
 float glint=pow(max(0.,dot(n,normalize(vec3(-.2,.25,1.)))),42.);
 vec3 albedo=mix(vec3(.73,.426,.115),vec3(1.,.85,.418),broad);
 metal=vec4(mix(albedo,vec3(1.,.982,.796),glint),smoothstep(-.62*px,.62*px,d));
#else
 if(d<-.48)discard;
 foil=vec2(clamp(.5+d,0.,1.),0.);
#endif
}
