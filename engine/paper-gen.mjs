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
  float ridge=max(0.,1.-along.y*along.y);
  ridge*=.91+.09*cos(10.*along.y+3.*strand.w);
  float mass=strand.z*ridge*smoothstep(0.,.17,min(along.x,1.-along.x));
  density=mass*vec4(ridge*(.7+.6*strand.w),1.,strand.xy);
 }`,await shader('fiber'))
 const [frag,vert]=await Promise.all([shader('leaf'),shader('leaf-vertex')])
 const leaf=g.program(frag,vert)
 // The transport mask and the visible sheet share the same vector fragments.
 const display=src=>src.replace('#version 300 es','#version 300 es\n#define DISPLAY')
 const facet=g.program(display(frag),display(vert))
 const leaves=g.width*9/2
 const goldMap=g.plane([gl.R16F],2)
 const bake=g.program(await shader('paper'))
 const downsample=g.program(await shader('paper-grid'))
 const map=g.plane([gl.RGBA16F,gl.RG16F,gl.R16F],2)
 map.showMetal=(center,zoom,size)=>{
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
  g.draw(facet,null,{sheet:map.tex[0]},{seed,center,zoom,size},leaves,null,4)
  gl.disable(gl.BLEND)
 }
 const grid=g.plane([gl.RGBA16F,gl.RG16F,gl.RGBA16F])
 map.solid=grid.tex[0]
 return {map,grid,set(id,angle=rotation){
  if(!Object.hasOwn(papers,id))throw Error('未知纸张')
  const {sizing,count,length,width}=papers[id]
  const weave=g.plane([gl.RGBA16F],2)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE,gl.ONE)
  const shape=[length,width,+(id==='hemp-bark')]
  // The rotated sheet has a larger bounding square. Add off-sheet
  // fibres at the same areal density, retaining all original centre IDs.
  const c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle)),reach=c+s
  const padding=[g.width*c+g.height*s,g.width*s+g.height*c].map(n=>Math.ceil(Math.max(0,n-1024-1e-9)))
  const guard=Math.ceil(Math.max(0,1024*(reach-1)))
  function ribbons(coreCount,segments,fines){
   const horizontal=Math.ceil(coreCount*padding[0]/1190)
   const vertical=Math.ceil(coreCount*(1190+padding[0])*padding[1]/1190**2)
   const xLimit=coreCount+horizontal
   const extras=g.width===g.height?Math.ceil(4*coreCount*guard/2380):horizontal+vertical
   g.draw(fiber,weave,{}, {seed,rotation:angle,shape,segments,fines,coreCount,guard,padding,xLimit},
    coreCount+extras,null,2*(segments+1))
  }
  ribbons(count,32,0)
  ribbons(Math.round(count*3.75),9,1)
  gl.disable(gl.BLEND)
  gl.bindFramebuffer(gl.FRAMEBUFFER,goldMap.f)
  gl.clear(gl.COLOR_BUFFER_BIT)
  if(id==='gold-flecked')g.draw(leaf,goldMap,{}, {seed},leaves,null,4)
  g.draw(bake,map,{weave:weave.tex[0],foil:goldMap.tex[0]},{seed,sizing,rotation:angle,hemp:shape[2]})
  weave.free()
  g.draw(downsample,grid,{sheet:map.tex[0],orientation:map.tex[1],pulp:map.tex[2]},{gold:+(id==='gold-flecked')})
 }}
}
