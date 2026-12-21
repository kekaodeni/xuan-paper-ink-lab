#version 300 es
precision highp float;
uniform highp sampler2D paper;
in vec4 transfer;
out vec4 dose;
void main(){
 vec4 b=texelFetch(paper,ivec2(gl_FragCoord.xy),0);
 float gap=transfer.w;
 float touch=smoothstep(gap-.105,gap+.105,b.x);
 // Raised fibers and pore volume vary the local brush exchange.
 float uptake=clamp(.87+.52*b.x-.12*b.y,.76,1.24);
 // Sizing limits adhesion on a fast, smooth surface. The carbon
 // load varies with pore openings and fiber contact, water stays mobile.
 float alum=smoothstep(.71,.94,b.a);
 float adhesion=mix(1.,.79+.115*b.y+.065*b.x,alum);
 dose=b.a>=.9999?vec4(0):vec4(transfer.xyz*touch*uptake*vec3(adhesion,adhesion,1.),0);
}
