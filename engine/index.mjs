import {brush} from './brush-physics.mjs'
import {device} from './gpu.mjs'
import {paperGenerator} from './paper-gen.mjs'
import {solver} from './lbm-solver.mjs'
import {optics} from './optical-render.mjs'
import {inkLayers} from './ink.mjs'
import {pigments} from './presets.mjs'
export {papers,pigments} from './presets.mjs'
export async function createInkEngine(canvas,options={}){
 if(options.evaporation!==undefined&&(!Number.isFinite(options.evaporation)||options.evaporation<0))
  throw RangeError('evaporation')
 const g=device(canvas)
 const paper=await paperGenerator(g,options.seed??1701,options.fiberAngle??0)
 const flow=await solver(g,paper.grid,options)
 const {show,archive}=await optics(g)
 const ink=options.waterOnly?null:await inkLayers(g,paper.grid,flow,options,archive)
 const pen=ink?await brush(g,paper.grid,ink,options.auditBrush):null
 let id,pigment,frames=0
 const guard=options.installGuard?.(g)
 let n=3,acc=0
 const api={
  caps:g.caps,
  setPaper(name,angle){paper.set(name,angle);id=name;api.clear()},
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
  clear(){pen?.cancel();acc=0;flow.clear();ink?.clear(id)},
  set substeps(v){if(!Number.isInteger(v)||v<1||v>8)throw RangeError('1–8');n=v},
  get substeps(){return n},
  dropWater(x=512,y=512,r=30){
   if(!(x>=0&&x<=1024&&y>=0&&y<=1024&&r>0&&r<=1024))throw RangeError('drop')
   pen?.flush()
   if(ink)ink.drop(x,y,r,1,0,-1)
   else flow.run([x,y,r])
  },
  dropInk(x=512,y=512,r=30,load=1,water=1){
   if(!ink||![x,y,r,load,water].every(Number.isFinite)||x<0||y<0||x>1024||y>1024||r<=0||r>1024||load<0||water<=0)throw RangeError('ink drop')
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
  read(i=2,layer='water',rect=[0,0,1024,1024]){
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
