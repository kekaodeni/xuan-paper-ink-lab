#version 300 es
precision highp float;
uniform highp sampler2D weave,foil;
uniform float sizing,seed,rotation,hemp;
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
 // Flocs, fine pulp and the shallow laid impression live in the material
 // coordinates. Rotate them together with the network, including on hemp.
 vec2 q=mat2(cos(rotation),-sin(rotation),sin(rotation),cos(rotation))*(p-SHEET)+1024.;
 float sheet=floc(q/166.)+.54*floc((q+22.)/56.);
 mat2 turn=mat2(.8,.6,-.6,.8);
 float tufts=floc(turn*q/15.)+.63*floc(turn*turn*q/6.6);
 float micro=floc(turn*q/2.9)+.46*floc(turn*turn*q/1.73);
 float groove=q.y/14.6+.14*floc(q/117.)+.035*floc(q/34.);
 float wire=pow(max(0.,cos(6.283*groove)),8.)-.1367;
 float laid=wire*(.58+.7*sheet+.28*tufts);
 formation=sheet+.68*tufts+.58*micro+.28*laid;
 float fluff=clamp(.115+.06*tufts+.086*micro+.027*sheet,.017,.24);
 f*=max(.38,1.+.21*sheet+.34*tufts+.17*micro-.14*laid);
 float h=clamp(fluff+(1.-exp(-f.x*1.52))*(.93-.17*sizing)-.046*laid,.008,.99);
 float b=clamp(1.-exp(-1.27*(f.y+.43*fluff))+.096*sheet+.18*tufts+.081*micro,.008,.98);
 paper=vec4(h,.031+.87*b,1.24-.57*b+.057*tufts,min(.998,sizing*(.965+.062*h+.026*sheet)));
 axis=f.zw/max(.12,f.y);
 paper.a=mix(paper.a,1.,texelFetch(foil,ivec2(p),0).x);
}
