import {contactField} from './contact.mjs'
import {brush} from './brush-physics.mjs'
import {device,shader} from './gpu.mjs'
import {paperGenerator} from './paper-gen.mjs'
import {solver} from './lbm-solver.mjs'
import {optics} from './optical-render.mjs'
import {inkLayers} from './ink.mjs'
import {pigments} from './presets.mjs'
export {papers,pigments} from './presets.mjs'
export async function createInkEngine(canvas,options={}){
 if(options.evaporation!==undefined&&(!Number.isFinite(options.evaporation)||options.evaporation<0))
  throw RangeError('evaporation')
 const g=device(canvas,options.gridWidth)
 try{
  const files=['paper','paper-grid','fiber','leaf','leaf-vertex','lbm-collide-stream',
   'evaporate-fix','sample','inspect','render-km','archive']
  if(!options.waterOnly)files.push('surface','advect-pigment','active','brush-deposit','brush-vertex')
  await Promise.all(files.map(shader))
  return await assemble(g,options)
 }catch(err){g.dispose();throw err}
}
async function assemble(g,options){
 const paper=await paperGenerator(g,options.seed??1701,options.fiberAngle??0)
 const flow=await solver(g,paper.grid,options)
 const {show,archive}=await optics(g)
 const ink=options.waterOnly?null:await inkLayers(g,paper.grid,flow,options,archive)
 const contact=ink?contactField(g,paper.grid):null
 const pen=ink?await brush(g,paper.grid,ink,options.auditBrush,contact):null
 let id,pigment,frames=0
 const guard=options.installGuard?.(g)
 await g.ready()
 let n=3,acc=0
 const api={
  caps:g.caps,
  get gridWidth(){return g.width},
  get gridHeight(){return g.height},
  get textureStorage(){return g.storage()},
  setPaper(name,angle){paper.set(name,angle);id=name;api.clear();contact?.set(name)},
  paperDrag(x,y,dx=1,dy=0){
   if(![x,y,dx,dy].every(Number.isFinite))throw RangeError('contact')
   const d=Math.hypot(dx,dy)||1
   return contact?.drag(x,y,dx/d,dy/d)??0
  },
  setPigment(name){
   if(!Object.hasOwn(pigments,name))throw Error('未知颜料')
   pigment=Object.keys(pigments).indexOf(name)
  },
  beginStroke(point,settings={}){
   if(!pen)throw Error('Brush requires ink layers')
   pen.begin(point,{belly:Object.keys(pigments)[pigment],...settings})
  },
  moveStroke(point){pen.move(point)},
  endStroke(){pen?.end()},
  dip(){pen?.dip()},
  setPhysics({capillary=.18,resistance=1,evaporation=1,weight=1}={}){
   for(const [v,max] of [[capillary,2],[resistance,2],[evaporation,4],[weight,2]]){
    if(!Number.isFinite(v)||v<0||v>max)throw RangeError('physics')
   }
   flow.tune(capillary,resistance)
   ink?.tune(evaporation,weight)
  },
  // Instant desiccation: release all film pigment into dry pores in one tick.
  dry(){pen?.end();if(ink)ink.run(true);else flow.clear()},
  get reservoir(){return pen?.stock},
  get settled(){return !!ink?.settled&&!pen?.active},
  clear(){pen?.cancel();acc=0;flow.clear();ink?.clear(id)},
  set substeps(v){if(!Number.isInteger(v)||v<1||v>8)throw RangeError('1–8');n=v},
  get substeps(){return n},
  dropWater(x=g.width/2,y=512,r=30){
   if(!(x>=0&&x<=g.width&&y>=0&&y<=1024&&r>0&&r<=1024))throw RangeError('drop')
   pen?.flush()
   if(ink)ink.drop(x,y,r,1,0,-1)
   else flow.run([x,y,r])
  },
  dropInk(x=g.width/2,y=512,r=30,load=1,water=1){
   if(!ink||![x,y,r,load,water].every(Number.isFinite)||x<0||y<0||x>g.width||y>1024||r<=0||r>1024||load<0||water<=0)throw RangeError('ink drop')
   pen.flush()
   ink.drop(x,y,r,water,load,pigment)
  },
  advance(count=1){
   if(!Number.isSafeInteger(count)||count<0)throw RangeError('count')
   pen?.flush()
   for(let i=0;i<count;i++){
    if(ink)ink.run()
    else flow.run()
    guard?.inspect(flow.current.tex)
   }
  },
  step(dt=1/60){
   if(!Number.isFinite(dt)||dt<0)throw RangeError('dt')
   acc+=dt*60
   const ticks=Math.floor(acc+1e-8)
   acc-=ticks
   api.advance(ticks*n)
   return ticks*n
  },
  render(view={}){pen?.flush();show(paper.map,flow.current,view,ink,id,pen?.preview());frames++},
  get frames(){return frames},
  read(i=2,layer='water',rect=[0,0,g.width,1024]){
   pen?.flush()
   const {gl}=g
   const t=({water:flow.current,paper:paper.grid,film:ink?.film,mass:ink?.mass})[layer]
   const data=new Float32Array(rect[2]*rect[3]*4)
   gl.bindFramebuffer(gl.FRAMEBUFFER,t.f)
   gl.readBuffer(gl.COLOR_ATTACHMENT0+i)
   gl.readPixels(...rect,gl.RGBA,gl.FLOAT,data)
   const err=gl.getError()
   if(err)throw Error('WebGL '+err)
   return data
  },
  dispose(){pen?.dispose();g.dispose()}
 }
 api.substeps=options.substeps??3
 api.setPigment(options.pigment??'pine-soot')
 api.setPaper(options.paper??'raw-xuan')
 return api
}
