import {mouseNib} from './mouse-nib.mjs'
import {shader} from './gpu.mjs'
import {pigments} from './presets.mjs'

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const mix=(a,b,t)=>a+(b-a)*t
const N=24
const ids=[...Object.keys(pigments),'water']
function color(id){
 if(!ids.includes(id))throw RangeError('brush pigment')
 return ids.indexOf(id)
}
function sample(p,prev){
 const t=p.time??(prev?prev.time+16:0)
 const a=[p.x,p.y,t,p.tiltX??0,p.tiltY??0,p.pressure??0]
 if(!a.every(Number.isFinite))throw RangeError('stroke sample')
 const x=clamp(p.x,0,1024),y=clamp(p.y,0,1024)
 const dt=prev?clamp(t-prev.time,1,150):16
 const v=prev?Math.hypot(x-prev.x,y-prev.y)/dt:0
 const speed=prev?mix(prev.speed,v,1-Math.exp(-dt/32)):0
 return {x,y,time:t,speed,force:clamp(p.pressure??.035),tx:Math.tan(clamp(a[3],-75,75)*Math.PI/180),
  ty:-Math.tan(clamp(a[4],-75,75)*Math.PI/180)}
}
export async function brush(g,grid,ink,audit){
 const {gl}=g
 const pass=g.program(await shader('brush-deposit'),await shader('brush-vertex'))
 const target=g.target(1024,[gl.RGBA16F])
 const vao=gl.createVertexArray(),buffer=gl.createBuffer()
 gl.bindVertexArray(vao)
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
 for(let i=0;i<3;i++){
  gl.enableVertexAttribArray(i)
  gl.vertexAttribPointer(i,i?2:4,gl.FLOAT,false,32,i===0?0:8+8*i)
 }
 gl.bindVertexArray(null)
 let vertices=new Float32Array(48*N*128),used=0
 let config,last,previous,angle,drag=0,first,travel,entry,turn
 let mouse,stock
 function dip(){stock={water:1,belly:1,tip:1}}
 dip()
 const bundles=Array.from({length:N},(_,i)=>({
  u:(2*i+1)/N-1,flex:.5+.5*Math.sin(i*4.23+1.3+.112*i*i),
  lift:.5+.5*Math.cos(i*2.65+.2-.075*i*i),bend:0
 }))
 function begin(p,o){
  if(last)end()
  const {size=48,water=.55,load=1,supply='continuous',tip=null,belly}=o
  if(![size,water,load].every(Number.isFinite)||size<1||size>240||water<0||water>1||load<0||load>3||
    !['continuous','finite'].includes(supply))throw RangeError('brush')
  config={size,water,load,supply,body:color(belly),tip:color(tip??belly)}
  last=sample(p)
  previous=null;drag=travel=turn=0;first=true
  mouse=p.pressure==null?mouseNib(last,size,sweep):null
  entry=mouse?0:last.force*size*.78
  for(const b of bundles)b.bend=0
 }
 // The shaft axis is (tx, ty, 1). A cone section at the compressed
 // height widens laterally and its tip trails under paper friction.
 function section(p,dx,dy,ds){
  const {size,load,supply,body,tip}=config
  // Enter on a point and splay progressively, even for a saturated
  // first tablet sample. Low initial pressure already supplies the taper.
  const t=entry>0?clamp((travel+ds)/entry):1
  const attack=1-t*t*(3-2*t)
  const roll=mouse?0:clamp(.67-.47*(-dy*p.tx+dx*p.ty),-.85,.85)
  const force=p.force*(.018+.982*(1-attack)),finite=supply==='finite'
  const z=1/Math.hypot(1,p.tx,p.ty)
  const lateral=(-dy*p.tx+dx*p.ty)*z
  const fore=(dx*p.tx+dy*p.ty)*z
  const r=size*.5
  // A 3r cone compressed along the paper normal intersects the
  // paper farther up its axis when tilted. Limit deep side contact.
  const compression=3*r*Math.pow(force,.72)*(.7+.3*z)
  const depth=Math.min(1.12,compression/(3*r*Math.max(.66,z)))
  // During a fold the trailing tuft compresses on the inside. Shift
  // the pressure centre inward and keep the outside reach bounded.
  const fold=clamp(turn,-1,1)*clamp(force*3)*(mouse?1:.45)
  const width=.36+r*depth*(1+.67*Math.abs(lateral)+.16*force+.13*Math.abs(fold))
  const water=config.water*(finite?stock.water:1)
  const dry=clamp(1.02-2.6*water+.17*Math.min(p.speed,3)+.46*(.38-force))
  // A fine converged point retains lateral cohesion at lower water loads.
  const cohesion=clamp((32-size)/25)*clamp(water*12)
  const split=dry*clamp((.5-water)*4.6)*(1-.94*cohesion)*(mouse?1-.84*clamp(water*2):1)
  const length=r*depth*(1-split)*(.56+.28*Math.abs(fore))
  const twist=clamp(turn,-1,1)*(mouse?.15:1)
  const stiffness=1-Math.exp(-ds/(1+r*.42))
  drag=mix(drag,r*depth*(.25+.18*Math.min(2,p.speed)-.35*fore),stiffness)
  if(mouse)drag=Math.min(drag,r*depth*.27)
  // Start on the leading corner of the tuft and roll onto the belly.
  const center=(lateral*.46+twist*.28+fold*.13)*depth*r+attack*entry*.38*roll
  const ink=load*(finite?stock.belly:1)
  const tipInk=finite?stock.tip:Math.exp(-travel/(3*size+35))
  const strands=[]
  for(const b of bundles){
   const u=b.u
   b.bend=mix(b.bend,split*(b.flex-.5)*(1+1.4*force),1-Math.exp(-ds/(2+r*b.flex)))
   const offset=center+width*(u+b.bend*.086)
   const behind=r*depth*.09*b.bend
   const half=width/N*(1-split*(.06+.63*b.lift))
   const core=Math.exp(-2.3*(u+.82*lateral-.51*twist)**2)
   const fraction=tip===body?0:clamp(tipInk*(.24+.97*core))
   // Bundle packing, normal load and bending change the local ink supply.
   const loadShare=(.76+.35*b.flex+.13*(1-b.lift))*(1+.38*twist*u)
   const dwell=mouse?.89+.21/(1+p.speed):1
   const packing=clamp((water-.13)*6)*clamp((.77-water)*4)*clamp(load*1.5)
   const support=packing*core*core*(.17+.33*clamp(p.speed/2)+.24*Math.abs(fold))
   const concentration=(.32+.64*core+support)*(.43+.69*force)*(1-.37*dry)*mix(loadShare,1,packing*core*.75)*dwell
   const gap=-.125+split*(.46+.55*b.lift+.15*Math.abs(u)-.17*force*b.flex)
   const a=body===5?0:ink*(1-fraction)*concentration
   const t=tip===5?0:load*fraction*concentration
   const h=(.012+water*.89)*(.43+.56*force)*(1-.49*u*u)*(1-.62*cohesion)
   const edge=s=>{
    const v=(offset+s-center)/width
    // Shared wet boundaries prevent axial slits between adjacent bundles.
    const crown=mouse && travel<.6*size ? .29*r*depth*v*v*(1-travel/(.6*size)) : 0
    const lag=behind-crown+drag*(1-.65*v*v)+r*depth*v*(.48*lateral+.45*twist+.62*roll*attack+(p.shear??0))
    const span=length*(mouse?.51:1)*Math.sqrt(Math.max(.22,1-.78*v*v))
    return [p.x-dx*lag-dy*(offset+s),p.y-dy*lag+dx*(offset+s),a,t,h,gap,dx*span,dy*span]
   }
   strands.push([edge(-half),edge(half)])
  }
  if(finite){
   const take=ds*(.32+.86*force)/Math.sqrt(size/48)
   stock.water*=Math.exp(-take/655)
   stock.belly*=Math.exp(-take/450)
   stock.tip*=Math.exp(-take/145)
  }
  travel+=ds
  return strands
 }
 function connect(next){
  if(previous){
   if(used+48*N>vertices.length){
    const v=new Float32Array(vertices.length*2);v.set(vertices);vertices=v
   }
   for(let i=0;i<N;i++){
    const [a,b]=previous[i],[c,d]=next[i]
    for(const v of [a,b,c,c,b,d]){vertices.set(v,used);used+=8}
   }
  }
  previous=next
 }
 function move(point){
  if(!last)throw Error('beginStroke first')
  const q=sample(point,last)
  if(mouse)mouse.push(q)
  else sweep(q)
 }
 function sweep(q){
  const vx=q.x-last.x,vy=q.y-last.y,d=Math.hypot(vx,vy)
  if(d<.001){if(q.force>0)last=q;return}
  const n=Math.ceil(d/Math.max(1.2,config.size*(travel<entry?.039:.11))),ds=d/n
  const aim=Math.atan2(vy,vx)
  if(!previous){
   angle=aim
   if(mouse)last={...last,shear:q.shear,force:q.force}
   connect(section(last,vx/d,vy/d,0))
  }
  for(let j=1;j<=n;j++){
   const delta=aim-angle
   const deflection=Math.atan2(Math.sin(delta),Math.cos(delta))
   turn=mix(turn,deflection,1-Math.exp(-ds/(1+config.size*.11)))
   angle+=deflection*(1-Math.exp(-ds/(1+config.size*.16)))
   const p={shear:mix(last.shear??0,q.shear??0,j/n)}
   for(const k of ['x','y','speed','force','tx','ty'])p[k]=mix(last[k],q[k],j/n)
   connect(section(p,Math.cos(angle),Math.sin(angle),ds))
  }
  last=q
 }
 function flush(preview=false){
  if(!used)return
  let l=1024,b=1024,r=0,t=0
  for(let i=0;i<used;i+=8){
   const sx=Math.abs(vertices[i+6]),sy=Math.abs(vertices[i+7])
   l=Math.min(l,vertices[i]-sx);b=Math.min(b,vertices[i+1]-sy)
   r=Math.max(r,vertices[i]+sx);t=Math.max(t,vertices[i+1]+sy)
  }
  const bounds=[Math.max(0,Math.floor(l)),Math.max(0,Math.floor(b)),Math.min(1024,Math.ceil(r)),Math.min(1024,Math.ceil(t))]
  const rect=[bounds[0],bounds[1],bounds[2]-bounds[0],bounds[3]-bounds[1]]
  if(rect[2]<=0||rect[3]<=0){used=0;return}
  gl.bindFramebuffer(gl.FRAMEBUFFER,target.f)
  gl.viewport(0,0,1024,1024)
  gl.enable(gl.SCISSOR_TEST);gl.scissor(...rect);gl.clear(gl.COLOR_BUFFER_BIT)
  gl.useProgram(pass.p)
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,grid.tex[0]);gl.uniform1i(pass.loc.paper,0)
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,used),gl.STREAM_DRAW)
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)
  gl.drawArraysInstanced(gl.TRIANGLES,0,used/8,7)
  gl.disable(gl.BLEND);gl.bindVertexArray(null);gl.disable(gl.SCISSOR_TEST)
  if(preview){
   used=0
   return {texture:target.tex[0],bounds,channels:[config.body,config.tip]}
  }
  if(audit){
   const data=new Float32Array(rect[2]*rect[3]*4)
   gl.readPixels(...rect,gl.RGBA,gl.FLOAT,data)
   audit(data,config.body,config.tip)
  }
  ink.paint(bounds,target.tex[0],config,first)
  used=0;first=false
 }
 function contact(){
  mouse?.finish()
  if(!previous){
   // A stationary touch compresses the tuft in place. Sweep cross
   // sections of the contact patch, without moving the input point.
   entry=0
   const r=config.size*.23
   for(let i=0;i<=12;i++){
    const u=i/12
    const p={...last,x:last.x+(u-.5)*1.23*r,y:last.y-(u-.5)*1.59*r,
     force:Math.sin(Math.PI*u)**.7*(.15+.51*u),speed:0,shear:.31-u*.44}
    connect(section(p,.61,-.79,i?r/6:0))
   }
  }
 }
 // Display the current contact using the same geometry and transfer as
 // release. Snapshot only the CPU tuft state. Preview never adds mass.
 function preview(){
  if(!mouse)return null
  const saved={last,previous,angle,drag,travel,entry,turn,stock:{...stock}}
  const bends=bundles.map(b=>b.bend)
  contact()
  const live=flush(true)
  ;({last,previous,angle,drag,travel,entry,turn,stock}=saved)
  bundles.forEach((b,i)=>b.bend=bends[i])
  return live
 }
 function end(){
  if(!last)return
  contact()
  // Never extend a stroke with a synthetic shaft path at pointer-up.
  flush();last=previous=mouse=null
 }
 return {begin,move,end,flush,preview,dip,get stock(){return {...stock}},cancel(){used=0;last=previous=mouse=null},
  dispose(){gl.deleteBuffer(buffer);gl.deleteVertexArray(vao)}}
}
