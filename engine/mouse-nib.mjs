// A short, uncommitted part of the measured path lets the brush lift
// inside the user's motion. No extrapolation beyond the last contact.
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const mix=(a,b,t)=>a+t*(b-a)
export function mouseNib(start,size,emit){
 const spacing=Math.max(.35,Math.min(.7,size*.064),Math.min(3,size*.043))
 const radius=Math.max(1.25,size*.24)
 let entryLead
 const queue=[],history=[{...start,arc:0,ds:0}],window=[start]
 let anchor=start,dist=0,speed=0,force=.42,hold=0,peak=0,belowPeak=0
 // A chord over elapsed time ignores the extra path of pixel stairs.
 // Neither idle time nor a new report by itself can reload the brush.
 function push(point){
  if(![point.x,point.y,point.time,point.tx,point.ty].every(Number.isFinite))throw RangeError('pointer')
  const d=Math.hypot(point.x-anchor.x,point.y-anchor.y)
  if(d<Math.min(.35,size*.027))return
  const dt=Math.max(1,point.time-anchor.time)
  if(!dist)hold=ease((dt-22)/115)
  window.push(point)
  while(window.length>2&&window[1].time<=point.time-64)window.shift()
  const a=window[0]
  const v=Math.min(5,Math.hypot(point.x-a.x,point.y-a.y)/Math.max(1,point.time-a.time))
  const next=mix(speed,v,1-Math.exp(-Math.min(55,dt)/(v<.85?43:24)))
  const count=Math.ceil(d/spacing),ds=d/count
  for(let i=1;i<=count;i++){
   const t=i/count,s=dist+d*t,rate=mix(speed,next,t)
   // A falling speed first unloads the tuft. Sustained travel is
   // required before a slower gait can press down again.
   belowPeak=rate>=peak?0:belowPeak+ds
   peak=Math.max(rate,peak*Math.exp(-ds*ease((belowPeak/size-.8)/.65)/(size*.84)))
   // A mouse reports tangential speed, not normal pressure. The belly
   // stays loaded through ordinary speed changes, even on a fast crossbar.
   const load=.318+.46/(1+(Math.max(0,peak-.28)/1.48)**1.36)
   force=mix(force,load,1-Math.exp(-ds/(size*(load>force?.64:.42))))
   const reach=clamp(s/(size*(.61-.22*hold)))
   const entry=mix(ease(reach),Math.sqrt(reach),.32)
   const initial=.275+.26*hold
   queue.push({x:mix(anchor.x,point.x,t),y:mix(anchor.y,point.y,t),time:mix(anchor.time,point.time,t),
    tx:point.tx,ty:point.ty,speed:rate,force:mix(initial,force,entry),arc:s,ds,entry})
  }
  dist+=d;speed=next;anchor=point
  // Retain enough of a moving stroke to roll the tuft off gradually.
  const keep=Math.max(radius,size*(1.12+1.15*ease((peak-.42)/.76)))
  while(queue.length&&queue[0].arc<dist-keep){
   entryLead??=queue.find(p=>p.arc>=size*.46)
   emit(contact(0,queue.length))
   history.push(queue.shift())
   while(history.length>1&&history[0].arc<queue[0].arc-radius)history.shift()
  }
 }
 // Symmetric spatial filter inside the live preview. Integrate by
 // arc length, never by number of mouse events. Pin both endpoints.
 function contact(i,n){
  const q=queue[i],end=queue[n-1].arc
  const r=Math.min(radius,q.arc,end-q.arc)
  let x=0,y=0,w=0
  for(let j=i;j>=-history.length;j--){
   const p=j<0?history[history.length+j]:queue[j]
   if(q.arc-p.arc>=r)break
   add(p)
  }
  for(let j=i+1;j<n&&queue[j].arc-q.arc<r;j++)add(queue[j])
  function add(p){
   const k=(1-Math.abs(p.arc-q.arc)/r)*p.ds
   x+=k*p.x;y+=k*p.y;w+=k
  }
  x=w?x/w:q.x;y=w?y/w:q.y
  let shear=0,force=q.force
  if(q.entry<1){
   // Roll onto the first sustained direction, even when the first
   // pixel was sideways or backwards. Keep the down point anchored.
   const reach=Math.min(size*.46,end)
   const lead=entryLead??queue.find(p=>p.arc>=reach)
   const dx=lead.x-start.x,dy=lead.y-start.y
   const blend=1-ease(q.arc/reach)
   x=mix(x,start.x+dx*q.arc/lead.arc,blend)
   y=mix(y,start.y+dy*q.arc/lead.arc,blend)
   const phi=Math.atan2(dy,dx)
   shear=(1-q.entry)*(.16*Math.cos(2*phi)-.49*hold+.37*q.ty+.2*ease((q.speed-1)/1.3))
   // The far edge rolls onto the page after the leading edge. This is
   // internal shaft inclination, never a synthetic change to the track.
   const speedIn=lead.arc/Math.max(1,lead.time-start.time)
   const held=ease((lead.time-start.time-19)/72)
   const transverse=(dx*(q.y-start.y)-dy*(q.x-start.x))/Math.max(1,lead.arc*lead.arc)
   const seat=clamp(.59*held+.21*hold)
   const drift=Math.max(-1,Math.min(1,transverse*4))
   const lean=(.26*seat+.056+.18*drift)*(1-q.entry)
   const load=ease((q.arc/size)/.44)
   force*=1+(.3*seat-.17*ease((speedIn-.55)/.98))*(1-load)
   shear+=(.19-.70*seat+.34*drift)*(1-load)
   if(!q.ty&&!q.tx)return {...q,x,y,force,shear,ty:lean*Math.cos(phi),tx:-lean*Math.sin(phi)}
  }
  return {...q,x,y,force,shear}
 }
 function finish(){
  if(!queue.length)return
  let n=queue.length
  // During a fast lift, a short reversal inside the tuft is recoil.
  // A sustained hook traverses the footprint and stays in the path.
  if(peak>1.1&&dist>2*size){
   const tip=queue[n-1]
   for(let i=n-2;i>0;i--){
    const b=queue[i]
    if(dist-b.arc>size*.93||tip.time-b.time>72)break
    let j=i-1
    while(j>0&&b.arc-queue[j].arc<size*.48)j--
    const a=queue[j],dx=b.x-a.x,dy=b.y-a.y
    if((tip.x-b.x)*dx+(tip.y-b.y)*dy<-.51*Math.hypot(dx,dy)*Math.hypot(tip.x-b.x,tip.y-b.y)){
     n=i+1
     break
    }
   }
  }
  const end=queue[n-1].arc
  const dot=1-ease((end/size-.82)/1.12)
  // Estimate exit intent from recent *motion*, never the peak retained
  // for the body. Brake before a fold and the unload disappears.
  const tip=queue[n-1]
  let j=n-1
  while(j>0&&tip.time-queue[j].time<36)j--
  const base=queue[j]
  const dx=tip.x-base.x,dy=tip.y-base.y
  const chord=Math.hypot(dx,dy)
  const exit=chord/Math.max(1,tip.time-base.time)
  const straight=ease((chord/Math.max(1,end-base.arc)-.78)/.2)
  // Resolve a whole-arm sweep separately from a local burst. A turn
  // shortens the chord, so speed on the approach cannot unload the bend.
  const x=(tip.x-start.x)/end,down=(start.y-tip.y)/end
  const coherent=ease((Math.hypot(x,down)-.68)/.24)
  const fall=ease((down-.085)/.15)
  const reach=ease((end/size-1.35)/1.8)
  const pace=end/Math.max(1,tip.time-start.time)
  const swing=ease((pace-.49)/.84)*ease((peak-.8)/.85)
  // Short wrist strokes cover less paper than an arm sweep at the
  // same cadence. Require travel across the tuft before easing off.
  const wrist=(1-ease((tip.time-start.time-195)/95))*ease((pace-.43)/.47)
  const roll=fall*coherent*reach*Math.max(swing,wrist)
  // A vertical ending can settle into a rounded stop. A diagonal
  // unloads over a longer distance even when the last few pixels brake.
  const diagonal=ease(Math.abs(x)/.48)
  const needle=ease((exit-.6)/1.1)
  const impulse=ease((exit-5.85)/1.35)*straight*reach
  // Detect a real rising exit measured over the last tuft width. A hook
  // has an approaching leg, a turn and enough travel back out of the bend.
  // A lone reversed mouse packet or a gently rising crossbar cannot qualify.
  let k=n-1
  while(k>0&&end-queue[k].arc<size*.88)k--
  const heel=queue[k],run=Math.max(1,end-heel.arc)
  const rise=(tip.y-heel.y)/run
  const rising=ease((rise-.24)/.39)*ease((run/size-.43)/.4)
  const launch=ease((run/Math.max(tip.time-heel.time,1)-.34)/.89)
  // A long turn can cancel the displacement of the complete stroke.
  // Measure the last coherent leg separately. Require an exit wider
  // than the loaded tuft and a sustained transverse motion.
  let l=k
  while(l>0&&end-queue[l].arc<size*1.62)l--
  const ankle=queue[l],leg=Math.max(1,end-ankle.arc)
  const ux=(tip.x-ankle.x)/leg,uy=(tip.y-ankle.y)/leg
  const clean=ease((Math.hypot(ux,uy)-.78)/.19)*ease((leg/size-.94)/.55)
  const deflection=Math.abs(x*uy+down*ux)
  const redirect=Math.max(1-coherent,ease((deflection-.19)/.55))
  const retreat=ease((Math.abs(ux)-.3)/.45)*ease((Math.abs(uy)-.10)/.20)
  const build=ease((leg/Math.max(1,tip.time-ankle.time)-.39)/.66)
  const active=redirect*retreat*clean*reach*build*ease(end/size-1.94)
  const unwind=active*ease((Math.abs(rise)-.06)/.18)
  const liftOut=Math.max(rising*(.38+.62*launch)*reach,unwind)
  const flick=Math.max(impulse,roll*(.61+.39*Math.max(diagonal,needle)),liftOut)*(1-dot)
  const span=1.26+.31*ease(-x*2)+.52*ease((pace-1.24)/1.24)
  const tail=Math.min(end*(.84-.56*dot),size*(.44+span*flick),.99*(end-queue[0].arc)+spacing,
   liftOut>roll&&liftOut>impulse?Math.max(1.31*run,1.09*leg*unwind):Infinity)
  let ceiling=1
  for(let i=0;i<n;i++){
   const q=contact(i,n)
   const u=q.arc/end
   const press=(.08+(.73+.12*hold)*ease(u/.79))*(.55+.45*clamp(end/(size*.58)))
   const remaining=clamp((end-q.arc)/Math.max(.001,tail))
   const lift=mix(Math.sqrt(remaining*(2-remaining)),mix(ease(remaining)**.82,remaining**1.46,.33),flick)
   if(end-q.arc<tail)ceiling=Math.min(ceiling,q.force)
   // Progressive release on a left sweep, a brief press before rolling
   // out on the right. Shape the actual contact before ink transfer.
   const engage=ease((q.arc-queue[0].arc)/(.76*size))
   const bias=roll*engage*mix(-.22*ease(u/.78),.14*Math.sin(Math.PI*u)**2,ease((x+.22)/.44))
   q.force=mix(Math.min(q.force,ceiling)*(1+bias),press,dot)*lift
   // Pressure vanishes inside the measured path. The retreating contact
   // rolls across the tuft; its centre never extends beyond the input.
   const rollOff=ease(1-remaining)
   if(!q.tx&&!q.ty){
    // Release along the last leg, with less load on the outside of the bend.
    const across=roll*.22+liftOut*.17
    q.ty=rollOff*(mix(x,ux,unwind)*.21-.34*down)*(.5+flick*.5)+across*ux*4*rollOff*(1-rollOff)
    q.tx=-rollOff*down*.18-across*uy*4*rollOff*(1-rollOff)
   }
   q.shear+=dot*(.43-.72*u)+(1-dot)*(1-flick)*(.32*x-.21*down)*(1-remaining)**.63
   emit(q)
  }
 }
 return {push,finish,get arc(){return dist},get tip(){return anchor}}
}
