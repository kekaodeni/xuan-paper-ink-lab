import {shader} from './gpu.mjs'
import {papers} from './presets.mjs'
export async function paperGenerator(g,seed,rotation=0){
 const {gl}=g
 const fiber=g.program(`#version 300 es
 precision highp float;
 in vec4 strand;
 in vec2 along;
 out vec4 density;
 void main(){
  float ridge=1.-along.y*along.y;
  float mass=strand.z*ridge*smoothstep(0.,.17,min(along.x,1.-along.x));
  density=mass*vec4(ridge*(.7+.6*strand.w),1.,strand.xy);
 }`,await shader('fiber'))
 const leaf=g.program(await shader('leaf'),await shader('leaf-vertex'))
 const goldMap=g.target(2048,[gl.RG16F])
 const bake=g.program(await shader('paper'))
 const downsample=g.program(await shader('paper-grid'))
 const map=g.target(2048,[gl.RGBA16F,gl.RG16F,gl.R16F])
 map.foil=goldMap.tex[0]
 const grid=g.target(1024,[gl.RGBA16F,gl.RG16F,gl.RGBA16F])
 return {map,grid,set(id,angle=rotation){
  if(!Object.hasOwn(papers,id))throw Error('未知纸张')
  const {sizing,count,length,width}=papers[id]
  const weave=g.target(2048,[gl.RGBA16F])
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE,gl.ONE)
  g.draw(fiber,weave,{}, {seed,rotation:angle,shape:[length,width,+(id==='hemp-bark')]},count)
  gl.disable(gl.BLEND)
  gl.bindFramebuffer(gl.FRAMEBUFFER,goldMap.f)
  gl.clear(gl.COLOR_BUFFER_BIT)
  if(id==='gold-flecked')g.draw(leaf,goldMap,{}, {seed},4608,null,4)
  g.draw(bake,map,{weave:weave.tex[0],foil:map.foil},{seed,sizing})
  weave.free()
  g.draw(downsample,grid,{sheet:map.tex[0],orientation:map.tex[1],pulp:map.tex[2]},{gold:+(id==='gold-flecked')})
 }}
}
