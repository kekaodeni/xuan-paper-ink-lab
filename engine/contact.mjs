import {papers} from './presets.mjs'

// A small dry friction field shared by the brush mechanics and the sound engine.
// Reduce over physical pores when the sheet changes, never on a pointer event.
// The optical height and the transfer gate still use their native resolutions.
export function contactField(g,grid){
 const {gl}=g,n=g.width/4,rows=g.height/4
 const pixels=new Uint8Array(n*rows*4)
 const target=g.plane([gl.RGBA8],.25)
 const bake=g.program(`#version 300 es
 precision highp float;
 uniform highp sampler2D sheet,network;
 out vec4 cell;
 void main(){
  ivec2 p=ivec2(gl_FragCoord.xy)*4;
  vec4 fabric=vec4(0);
  float h=0.,peak=0.;
  for(int y=0;y<4;y++)for(int x=0;x<4;x++){
   ivec2 q=p+ivec2(x,y);
   float z=texelFetch(sheet,q,0).x;
   h+=z;peak=max(peak,z);
   fabric+=texelFetch(network,q,0);
  }
  cell=vec4(.68*h/16.+.32*peak,fabric.z/16.,.5+.5*fabric.xy/16.);
 }`)
 let stock
 function set(id){
  stock=papers[id]
  g.draw(bake,target,{sheet:grid.tex[0],network:grid.tex[2]})
  gl.readPixels(0,0,n,rows,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  if(gl.getError())throw Error('Could not read the paper contact field')
 }
 function lookup(x,y,c=0){
  const a=Math.max(0,Math.min(n-1.0001,x*.25-.5)),b=Math.max(0,Math.min(rows-1.0001,y*.25-.5))
  const i=((a|0)+(b|0)*n)*4+c,dx=a%1,dy=b%1,j=i+4*n
  return ((1-dy)*(pixels[i]*(1-dx)+pixels[i+4]*dx)+dy*(pixels[j]*(1-dx)+pixels[j+4]*dx))/255
 }
 // Projection of the local, headless fibre tensor along the moving shaft.
 function drag(x,y,dx,dy){
  const along=(2*lookup(x,y,2)-1)*(dx*dx-dy*dy)+(2*lookup(x,y,3)-1)*2*dx*dy
  return stock.grip*(1-.39*along+.54*(lookup(x,y)-stock.crown))
 }
 return {set,lookup,drag,get stock(){return stock}}
}
