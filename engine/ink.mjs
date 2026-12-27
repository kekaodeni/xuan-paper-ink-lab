import {shader} from './gpu.mjs'
import {pigments} from './presets.mjs'

export async function inkLayers(g,grid,flow,options,archive){
 const {gl}=g
 const surface=g.program(await shader('surface'))
 const half=options.precision!=='fp32'
 const advect=g.program((await shader('advect-pigment')).replace('#version 300 es','#version 300 es'+(half?'\n#define HALF':'')))
 const scan=g.program(await shader('active'))
 const nx=g.width/16,ny=g.height/16
 const mask=g.plane([gl.RGBA8],1/16)
 const rgba=gl.RGBA32F
 const makeFilm=()=>g.plane([rgba,rgba,rgba,gl.RG32F])
 const makeBase=()=>g.plane([rgba,rgba,rgba,gl.RG32F])
 let base=makeBase(),nextBase=makeBase()
 const makeMass=()=>g.plane([half?gl.RGBA16F:rgba,half?gl.R16F:gl.R32F,rgba,gl.R32F])
 let film=makeFilm(),nextFilm=makeFilm(),mass=makeMass(),nextMass=makeMass()
 let sizes=Object.values(pigments).map(p=>p.size)
 const params={retention:Object.values(pigments).slice(0,4).map(p=>p.climb??1),evap:options.evaporation??1,edgeBoost:+(options.edgeEvaporation!==false),
  filtering:+(options.filtering!==false),uniformSheet:+!!options.uniformSheet,anisotropy:0}
 let box=null,age=0,gap=null,settled=true
 const paper=grid.tex[0],axis=grid.tex[1]
 function clear(id){
  params.anisotropy=id==='hemp-bark'?.97:.06
  for(const t of [film,nextFilm,mass,nextMass,base,nextBase]){
   gl.bindFramebuffer(gl.FRAMEBUFFER,t.f)
   gl.clear(gl.COLOR_BUFFER_BIT)
  }
  box=null;age=0;gap=null;settled=true
 }
 function area(){
  const [l,b,r,t]=box
  if(gap){
   const [axis,lo,hi]=gap
   if(axis===1)return [[l,b,r-l,lo-b],[l,hi,r-l,t-hi]]
   return [[l,b,lo-l,t-b],[hi,b,r-hi,t-b]]
  }
  return [l,b,r-l,t-b]
 }
 function applySurface(args,stroke=paper){
  g.draw(surface,nextFilm,{stroke,oldA:film.tex[0],oldH:film.tex[1],oldHead:film.tex[3],
    state:flow.current.tex[2],paper,network:grid.tex[2]},{...args,uniformSheet:params.uniformSheet},0,area())
  ;[film,nextFilm]=[nextFilm,film]
 }
 function saveBase(){
  if(box){
   g.draw(archive,nextBase,{fixed4:mass.tex[2],fixed5:mass.tex[3],film:film.tex[1],
    state:flow.current.tex[2],base4:base.tex[0],front:base.tex[1],back:base.tex[2],loss:base.tex[3]})
   ;[base,nextBase]=[nextBase,base]
  }
 }
 function paint(bounds,texture,{body,tip},first){
  settled=false
  if(first&&(body<5||tip<5))saveBase()
  gap=null
  box=box?bounds.map((v,i)=>i<2?Math.min(v,box[i]):Math.max(v,box[i])):bounds
  const mask=k=>sizes.slice(0,4).map((_,i)=>+(i===k))
  applySurface({inject:2,limits:bounds,dose:mask(body),fifth:+(body===4),tipDose:mask(tip),tip5:+(tip===4)},texture)
 }
 function drop(x,y,r,water,load,index){
  gap=null
  settled=false
  if(load>0)saveBase()
  const [l,b,u,v]=box??[g.width,1024,0,0]
  const extent=r+2
  box=[Math.max(0,Math.floor(Math.min(l,x-extent))),Math.max(0,Math.floor(Math.min(b,y-extent))),
       Math.min(g.width,Math.ceil(Math.max(u,x+extent))),Math.min(1024,Math.ceil(Math.max(v,y+extent)))]
  const dose=sizes.map((_,i)=>i===index?load:0)
  applySurface({inject:1,drop:[x,y,r],water,dose:dose.slice(0,4),fifth:dose[4]})
 }
 // A conservative domain: keep all nonempty tiles, including the other ping
 // buffer, plus one lattice cell per subsequent step. Never truncate a tail.
 function tighten(){
  g.draw(scan,mask,{coat:film.tex[0],mobile:mass.tex[0],heavy:mass.tex[1],state:flow.current.tex[2],older:flow.older.tex[2],film:film.tex[1],
   oldFilm:nextFilm.tex[1],pressure:film.tex[3],oldHead:nextFilm.tex[3],fixed4:mass.tex[2],fixed5:mass.tex[3]})
  const data=new Uint8Array(nx*ny*4)
  gl.readPixels(0,0,nx,ny,gl.RGBA,gl.UNSIGNED_BYTE,data)
  const occupied=[new Uint8Array(nx),new Uint8Array(ny)]
  let l=nx,b=ny,r=0,t=0
  settled=true
  for(let i=0;i<nx*ny;i++)if(data[4*i]){
   if(data[4*i+1])settled=false
   const x=i%nx,y=Math.floor(i/nx)
   occupied[0][x]=occupied[1][y]=1
   l=Math.min(l,x);b=Math.min(b,y);r=Math.max(r,x+1);t=Math.max(t,y+1)
  }
  if(r>0)box=[16*l,16*b,16*r,16*t]
  // A verified empty strip can split the work into two disjoint rectangles.
  // Shrink its safe interior every step, even when no liquid is moving.
  gap=null
  let saved=0
  for(let k=0;k<2;k++){
   const lines=occupied[k]
   let last=-1
   for(let i=0;i<lines.length;i++)if(lines[i]){
    const width=i-last-1,benefit=width*(k?r-l:t-b)
    if(last>=0&&width>=12&&benefit>saved){
     gap=[k,16*(last+1),16*i];saved=benefit
    }
    last=i
   }
  }
 }
 function run(flash=false){
  if(!box||settled)return
  if(++age%128===0||age===1&&(box[2]-box[0])*(box[3]-box[1])>262144)tighten()
  if(settled)return
  if(gap){
   gap[1]++;gap[2]--
   if(gap[1]>=gap[2])gap=null
  }
  if(flash)flow.clear()
  flow.setBounds(box)
  box=box.map((v,i)=>i<2?Math.max(0,v-1):Math.min(i%2?g.height:g.width,v+1))
  applySurface({inject:0,flash:+flash,evap:params.evap,anisotropy:params.anisotropy})
  flow.run(null,{film:film.tex[1],pressure:film.tex[3],params,area:area()})
  g.draw(advect,nextMass,{paper,axis,network:grid.tex[2],pressure:film.tex[3],state:flow.current.tex[2],film:film.tex[1],released:film.tex[2],
    mobile:mass.tex[0],heavy:mass.tex[1],fixed4:mass.tex[2],fixed5:mass.tex[3]},
    {...params,sizes:sizes.slice(0,4),size5:sizes[4]},0,area())
  ;[mass,nextMass]=[nextMass,mass]
 }
 function tune(evap,weight){
  params.evap=evap
  sizes=Object.values(pigments).map(p=>Math.min(1.2,p.size*weight))
 }
 return {paint,drop,clear,run,tune,get settled(){return settled},get mass(){return mass},get film(){return film},get base(){return base}}
}
