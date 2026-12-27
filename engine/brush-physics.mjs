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
function sample(p,prev,width){
 const t=p.time??(prev?prev.time+16:0)
 const a=[p.x,p.y,t,p.tiltX??0,p.tiltY??0,p.pressure??0]
 if(!a.every(Number.isFinite))throw RangeError('stroke sample')
 const x=clamp(p.x,0,width),y=clamp(p.y,0,1024)
 const dt=prev?clamp(t-prev.time,1,150):16
 const v=prev?Math.hypot(x-prev.x,y-prev.y)/dt:0
 const speed=prev?mix(prev.speed,v,1-Math.exp(-dt/32)):0
 return {x,y,time:t,speed,force:clamp(p.pressure??.035),tx:Math.tan(clamp(a[3],-75,75)*Math.PI/180),
  ty:-Math.tan(clamp(a[4],-75,75)*Math.PI/180)}
}
export async function brush(g,grid,ink,audit,bed){
 const {gl}=g
 const pass=g.program(await shader('brush-deposit'),await shader('brush-vertex'))
 const target=g.plane([gl.RGBA16F])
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
 let mouse,stock,elastic,torsion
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
  last=sample(p,null,g.width)
  previous=null;elastic=torsion=drag=travel=turn=0;first=true
  mouse=p.pressure==null?mouseNib(last,size,sweep):null
  entry=mouse?0:last.force*size*.78
  for(const b of bundles)b.pull=b.bend=0
 }
 // The shaft axis is (tx, ty, 1). A cone section at the compressed
 // height widens laterally and its tip trails under paper friction.
 function section(p,dx,dy,ds){
  const {size,load,supply,body,tip}=config
  const {wick,crown}=bed.stock
  const finite=supply==='finite',r=size*.5,at=travel+ds
  const z=1/Math.hypot(1,p.tx,p.ty)
  const lateral=(-dy*p.tx+dx*p.ty)*z,fore=(dx*p.tx+dy*p.ty)*z
  const friction=bed.drag(p.x,p.y,dx,dy)
  const water=config.water*(finite?stock.water:1)
  const t=entry>0?clamp(at/entry):1
  const attack=1-t*t*(3-2*t)
  // The loaded root follows the hand. The bent belly catches up over a
  // short distance. A lifting tip limits the reach of the trailing hairs.
  const drive=p.force*(.006+.994*(1-attack))
  const contact=clamp(drive*5)
  const pace=Math.min(4,p.speed)
  const relax=1-Math.exp(-ds/(.7+r*(.12+.17*friction)))
  elastic=mix(elastic,drive,relax)
  const force=clamp(drive*.73+Math.min(elastic,drive*1.2)*.27)
  const touching=clamp(force/.032)
  const compression=3*r*Math.pow(force,.77)*(.73+.27*z)
  const depth=Math.min(1.08,compression/(3*r*Math.max(.67,z)))
  const loadTurn=clamp(turn,-1,1)*contact
  torsion=mix(torsion,loadTurn*friction,1-Math.exp(-ds/(1+r*.52)))
  const twist=(.48*loadTurn+.52*torsion)*(mouse?.37:.76)
  const fold=loadTurn*(mouse?.97:.65)
  const width=.32+r*depth*(1+.58*Math.abs(lateral)+.133*force+.115*Math.abs(fold))
  const dry=clamp(.925-2.33*water+.121*pace+.32*(.45-force))
  const cohesion=clamp((35-size)/28)*clamp(water*12)
  const split=dry*clamp((.53-water)*4.5)*(1-.91*cohesion)*
   (mouse?1-.57*clamp(water*2):1)*clamp(.43+.82*friction,.64,1.28)
  // Integrating a static cone patch is not a lateral stroke. Its
  // quadrature strips already cover most of the length of the imprint.
  const length=r*depth*(1-.69*split)*(p.seated?.075:.49+.38*Math.abs(fore))
  drag=mix(drag,r*depth*(.15+friction*(.14+.12*pace)-.24*fore),1-Math.exp(-ds/(1+r*.39)))
  drag=p.seated?0:Math.min(drag,r*depth*(mouse?.29:.51))
  const roll=mouse?0:clamp(.18-.59*lateral+.16*fore,-.76,.76)
  const center=(lateral*.4+twist*.19+fold*.105)*depth*r+attack*entry*.35*roll
  const ink=load*(finite?stock.belly:1)
  const tipInk=finite?stock.tip:Math.exp(-at/(size*(3.6+1.26*water)+26))
  // A wet bundle shares its contact boundary with both neighbours. On
  // a dry ridge one group can stick while its neighbour slips forwards.
  const strands=[]
  // Once a continuous meniscus spans the tuft, contact time limits the
  // water release more than the carbon transfer. Do not starve a wet refill.
  const dwell=mix((.95+.13/(1+pace))*(1+wick*(.32/(1+pace*pace*3)-.096)),1,clamp((water-.45)*3))
  // Only mobile water leaves a tuft under a short contact. Menisci
  // bridge the bundles at high saturation; pressing slowly also lets
  // a porous sheet draw the retained water out. Dilute washes and a
  // clean water brush have little binder to hold the solvent back.
  const bridge=clamp((water-.455)/.315)
  const dwellRelease=(.42+.58*force)/(1+(pace/.33)**4)
  const binder=body===5?0:clamp((ink-.085)/.44)
  const retained=clamp((wick-.1)*2.4)*binder*(1-bridge*bridge*(3-2*bridge))
  // Heavy pressure squeezes solvent from the belly through the tuft.
  // The outer hairs need a little more time to equilibrate at speed.
  const squeeze=clamp((force-.62)/.2)
  const expelled=squeeze*squeeze*(3-2*squeeze)
  const hold=retained*(1-dwellRelease)
  const heldWater=(.74-.145*wick)*hold
  // A partially filled bundle carries solids up to the last hairs in
  // contact. Their outer tips only touch high spots of the actual grid.
  const firm=hold*clamp((water-.19)*8)*clamp((size-12)/19)*(1-.75*clamp(Math.abs(lateral)))
  // At a quick sweep the tuft has already unloaded and split. Avoid
  // applying the margin lift a second time on the receding strands.
  const margin=.648*(1-.84*clamp((pace-1.12)*.94))
  const hair=clamp(.79*split+.57*Math.abs(lateral)*clamp(1.5-1.6*water))
  const side=clamp(.28+Math.abs(lateral)*1.13)
  const thirst=clamp((.42-water)*4.2)
  // The capillary bridge fails sooner on lightly loaded edge hairs. The
  // neighbouring bundles still share their contact edge under a full wash.
  const thin=clamp((.462-water)*5.3)*clamp((water-.11)*8)
  const fan=thin*(.48+.52*clamp(pace*.6))*(1-.76*cohesion)
  const grain=fan*(mouse?.68:1)*clamp(.45+friction*.7)
  const packing=clamp((water-.13)*6)*clamp((.77-water)*4)*clamp(load*1.5)
  for(let i=0;i<N;i++){
   const b=bundles[i],u=b.u
   const offset=center+width*u
   const x=p.x-dx*drag-dy*offset,y=p.y-dy*drag+dx*offset
   const ridge=bed.lookup(x,y)-crown
   const catchUp=1-Math.exp(-ds/(1.6+r*(.23+.62*b.flex)))
   const across=bed.lookup(x-dy*3,y+dx*3)-bed.lookup(x+dy*3,y-dx*3)
   b.bend=mix(b.bend,clamp(.46*(b.flex-.5)+1.85*across+twist*.36-.48*ridge,-1,1),catchUp)
   b.pull=mix(b.pull,clamp(1.96*ridge+.63*across+.31*(b.lift-.5),-1,1),catchUp*.87)
  }
  function joint(i){
   const l=bundles[Math.max(0,i-1)],h=bundles[Math.min(N-1,i)]
   const v=2*i/N-1,edge=Math.abs(v)**4
   const straggle=clamp(.54+.94*lateral*v)
   return v+(l.bend+h.bend)*(.014+.084*hair+.065*edge*straggle)*contact
  }
  let left=joint(0)
  // Drier outer hairs lose contact before the axis of the tuft. Only
  // estimate this missing wrist lift for indirect inputs without force.
  const comb=clamp((.52-water)*7)*clamp(water*6)*clamp((pace-.25)*.8+.27)*clamp(1.05-force)
  const edgeLift=clamp((.52-force)*3.2+.68*Math.abs(lateral))
  const release=mouse&&!p.seated?comb*(.53+.4*friction)*(1-.86*cohesion)*(.25+.75*edgeLift):0
  for(let i=0;i<N;i++){
   const b=bundles[i],u=b.u
   const right=Math.max(left+.29/N,joint(i+1))
   const flank=clamp(.5+1.05*lateral*u+.19*twist*u)
   const edgeLoad=Math.abs(u)**3
   const shortfall=1-expelled*(1-clamp(pace-.58)*u*u)
   const fringe=firm*shortfall*edgeLoad
   const trail=hair*(.24+.76*flank)
   const open=clamp(split*(.065+.32*b.lift+.58*b.pull+.27*Math.abs(b.bend))+.13*trail*edgeLoad+
    grain*(.14+.49*flank)*edgeLoad*clamp(.65+.7*b.lift+.51*b.pull),0,.79)
   const shoulder=clamp((1-u*u)*2.7)
   const q=.085*b.bend+u+.77*lateral-.37*twist
   const core=Math.exp(-2.12*q*q)
   const fraction=tip===body?0:clamp(tipInk*(.063+1.22*core+.19*b.pull+.097*(b.flex-.5)))
   const exchange=(.81+.26*b.flex+.12*(1-b.lift))*(1+.23*twist*u+.27*b.pull*hair)
   const support=packing*core*core*(.18+.31*clamp(p.speed/2)+.2*Math.abs(fold))
   const edgeSupply=clamp(1-.32*edgeLoad*release-(1-shoulder)*(.24+.49*flank+.12*dry))
   const shade=clamp(1-grain*(.29*b.lift+.18+.32*b.pull)*(1-.7*core)*(.6+flank),.32,1)
   const concentration=touching*(.34+.68*core+fringe*(.6+.38*flank)+support)*(.48+.65*force)*(1-.31*dry)*
    mix(exchange,1,packing*core*.75)*dwell*edgeSupply*shade
   const irregular=flank*side*(.355+.22*b.lift)
   const gap=-.13+fringe*edgeLoad*margin+release*(.09+.47*flank+.19*b.pull+.13*b.lift)*edgeLoad
       +split*(.39+.33*b.lift+.12*Math.abs(u)-.19*force*b.flex+.25*b.pull)
       +edgeLoad*(.076+irregular)*(1-.61*water)+thirst*(crown-.39)*1.12
       +grain*(.08+.18*b.lift+.17*b.pull+flank*.21)*(1.2-.76*force-.3*core)
   const a=body===5?0:ink*(1-fraction)*concentration
   const t=tip===5?0:load*fraction*concentration
   const freeWater=1-heldWater*shortfall
   const h=touching*(.012+water*.89*freeWater)*(.46+.55*force)*(1-.5*u*u)*(1-.62*cohesion)*
    (1+wick*(.61/(1+pace*pace*3.5)-.135))*(.67+.33*edgeSupply)
   const edge=v=>{
    const toe=mouse?clamp(1-at/(.68*size)):attack
    const wedge=toe*r*depth*(mouse?(.16+.15*pace/(pace+1))*v*v+.225*v*(v*v-.46)
     :.24*v*v+.15*v*(v*v-.46))
    const spread=width*v+center
    const shear=.47*lateral+.37*twist+.57*roll*attack+(p.shear??0)
    const lag=drag*(1-.49*v*v)-wedge+r*depth*(v*shear+.13*b.pull*hair+.049*b.bend*grain)
    const span=length*(mouse?.54:1)*Math.sqrt(Math.max(.14,1-.83*v*v))
    return [p.x-dx*lag-dy*spread,p.y-dy*lag+dx*spread,a,t,h,gap,dx*span,dy*span]
   }
   strands.push([edge(mix(left,right,open*.5)),edge(mix(right,left,open*.5))])
   left=right
  }
  if(finite){
   const take=ds*(.35+.84*force)*(.89+.19*wick)/Math.sqrt(size/48)
   stock.water*=Math.exp(-take/670)
   stock.belly*=Math.exp(-take/463)
   stock.tip*=Math.exp(-take/163)
  }
  travel=at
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
  const q=sample(point,last,g.width)
  if(mouse)mouse.push(q)
  else sweep(q)
 }
 function sweep(q){
  const vx=q.x-last.x,vy=q.y-last.y,d=Math.hypot(vx,vy)
  if(d<.001){
   if(!mouse&&!previous)last={...q,force:Math.max(last.force,q.force)}
   else if(q.force>0)last=q
   return
  }
  const n=Math.ceil(d/Math.max(1.2,config.size*(travel<entry?.039:.11))),ds=d/n
  const aim=Math.atan2(vy,vx)
  if(!previous){
   // Compression can transfer ink before translation. A tablet reporting
   // an already loaded nib must keep its first impression when it moves.
   if(!mouse&&last.force>0){
    seat(last,last.force)
    // The tuft is already open. The moving belly must catch the impression
    // before leaving it; re-running the full entry ramp creates a second tip.
    entry=config.size*.205*last.force
    elastic=last.force*.84
   }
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
  let l=g.width,b=1024,r=0,t=0
  for(let i=0;i<used;i+=8){
   const sx=Math.abs(vertices[i+6]),sy=Math.abs(vertices[i+7])
   l=Math.min(l,vertices[i]-sx);b=Math.min(b,vertices[i+1]-sy)
   r=Math.max(r,vertices[i]+sx);t=Math.max(t,vertices[i+1]+sy)
  }
  const bounds=[Math.max(0,Math.floor(l)),Math.max(0,Math.floor(b)),Math.min(g.width,Math.ceil(r)),Math.min(1024,Math.ceil(t))]
  const rect=[bounds[0],bounds[1],bounds[2]-bounds[0],bounds[3]-bounds[1]]
  if(rect[2]<=0||rect[3]<=0){used=0;return}
  gl.bindFramebuffer(gl.FRAMEBUFFER,target.f)
  gl.viewport(0,0,g.width,1024)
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
 // A stationary load is a cross-section of the compressed wet cone.
 // These quadrature sections consume ink but add no tangential travel,
 // direction or angular momentum to a subsequent moving stroke.
 function seat(p,press){
  if(press<=0)return
  const held=entry
  entry=0
  const r=config.size*.343*Math.pow(press,.61)
  const a=Math.atan2(-.8+.62*p.ty,.57+.62*p.tx),dx=Math.cos(a),dy=Math.sin(a)
  for(let i=0;i<=14;i++){
   const u=i/14
   const q={...p,x:p.x+(u-.5)*2*dx*r,y:p.y+(u-.5)*2*dy*r,
    force:Math.sin(Math.PI*u)**.74*press*(.32+1.05*u),speed:0,shear:.23-.44*u,seated:true}
   connect(section(q,dx,dy,i?r/7:0))
  }
  entry=held
  previous=null;travel=elastic=torsion=drag=turn=0
  for(const b of bundles)b.bend=b.pull=0
 }
 function contact(){
  if(!previous){
   if(!mouse)seat(last,last.force)
   else{
    // For movements smaller than the tuft, progressively exchange the
    // compression patch for a swept stroke, including in the live preview.
    const u=clamp((mouse.arc/config.size-.22)/.29)
    const v=1-u*u*(3-2*u)
    if(v>0)seat({...last,x:mix(last.x,mouse.tip.x,.52),y:mix(last.y,mouse.tip.y,.52)},.48*v)
   }
  }
  mouse?.finish()
 }
 // Display the current contact using the same geometry and transfer as
 // release. Snapshot only the CPU tuft state. Preview never adds mass.
 function preview(){
  if(!last||(!mouse&&previous))return null
  const saved={last,previous,angle,drag,travel,entry,turn,elastic,torsion,stock:{...stock}}
  const bends=bundles.map(b=>[b.bend,b.pull])
  contact()
  const live=flush(true)
  ;({last,previous,angle,drag,travel,entry,turn,elastic,torsion,stock}=saved)
  bundles.forEach((b,i)=>([b.bend,b.pull]=bends[i]))
  return live
 }
 function end(){
  if(!last)return
  contact()
  // Never extend a stroke with a synthetic shaft path at pointer-up.
  flush();last=previous=mouse=null
 }
 return {begin,move,end,flush,preview,dip,get active(){return !!last},get stock(){return {...stock}},cancel(){used=0;last=previous=mouse=null},
  dispose(){gl.deleteBuffer(buffer);gl.deleteVertexArray(vao)}}
}
