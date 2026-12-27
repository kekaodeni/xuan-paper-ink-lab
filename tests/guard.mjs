// Write only failures. Successful fragments discard so a later step cannot erase an error.
export function installGuard(g){
 const {gl}=g
 const faults=g.plane([gl.RGBA8])
 const check=g.program(`#version 300 es
 precision highp float;
 uniform highp sampler2D A,D,M;
 out vec4 flag;
 bool bad(vec4 v){return any(isnan(v))||any(isinf(v));}
 void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec4 a=texelFetch(A,p,0),d=texelFetch(D,p,0),m=texelFetch(M,p,0);
  if(bad(a)||bad(d)||bad(m)||any(lessThan(min(a,d),vec4(0)))||
     min(m.x,m.y)<0.||length(m.zw)>=.15999)flag=vec4(1);
  else discard;
 }`)
 return {
  inspect([A,D,M]){g.draw(check,faults,{A,D,M})},
  count(){
   const pixels=new Uint8Array(g.width*g.height*4)
   gl.bindFramebuffer(gl.FRAMEBUFFER,faults.f)
   gl.readBuffer(gl.COLOR_ATTACHMENT0)
   gl.readPixels(0,0,g.width,g.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   if(gl.getError())throw Error('guard readback')
   return pixels.reduce((n,x)=>n+(x>0),0)/4
  }
 }
}
