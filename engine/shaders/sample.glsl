vec4 sampleGrid(highp sampler2D grid,vec2 p){
 ivec2 hi=textureSize(grid,0)-1;
 vec2 q=clamp(p-.5,vec2(0),vec2(hi));
 ivec2 a=ivec2(floor(q)),b=min(a+1,hi);
 vec2 t=fract(q);
 return mix(mix(texelFetch(grid,a,0),texelFetch(grid,ivec2(b.x,a.y),0),t.x),
            mix(texelFetch(grid,ivec2(a.x,b.y),0),texelFetch(grid,b,0),t.x),t.y);
}
