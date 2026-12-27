// A damped tuft excites many short, overlapping fibre deflections.
// Frequency ranges are listening presets, not measured material constants.
const stock={
 // body Hz, edge Hz, edge mix, pressure scale, texture modulation
 'raw-xuan':[805,1790,.38,1,.20],
 'half-sized':[960,2050,.45,.86,.16],
 'sized-alum':[1140,2320,.53,.58,.09],
 'hemp-bark':[760,1890,.53,1.12,.45],
 'gold-flecked':[850,1930,.42,.95,.20]
}
const unit=x=>Math.max(0,Math.min(1,x))

// An individual fibre bends and relaxes. Each bipolar pulse has zero
// mean and zero displacement at either end. Wrap pulses across the seam.
function field(ctx,fine){
 const seconds=fine?5:7
 const buf=ctx.createBuffer(1,ctx.sampleRate*seconds,ctx.sampleRate)
 const a=buf.getChannelData(0)
 let seed=fine?97817:12451
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 // Small groups of hairs unload together. Quiet gaps between groups
 // break up a stationary broadband wash, especially on dry strokes.
 const density=fine?3850:3900
 let cloud=0
 for(let i=0;i<density*seconds;i++){
  if(i%(fine?4:3)===0)cloud=Math.floor(random()*a.length)
  const start=cloud+Math.floor(random()*ctx.sampleRate*(fine?.008:.005))
  const n=Math.round(ctx.sampleRate*(fine?.000245:.00056)*(1+2.3*random()))
  const level=(random()-.5)*(.3+.7*random())
  for(let j=0;j<n;j++){
   const u=2*j/n-1
   a[(start+j)%a.length]+=level*u*(1-u*u)**3
  }
 }
 return buf
}

export function friction(context=()=>new AudioContext()){
 let ctx,previous,velocity=0,travel=0,roughness=0
 let voices=[],buffers
 async function enable(on){
  if(!on){
   stop()
   for(const {source} of voices)source.stop(ctx.currentTime+.24)
   voices=[]
   return
  }
  ctx??=context()
  await ctx.resume()
  buffers??=[field(ctx,false),field(ctx,true)]
  voices=buffers.map((buffer,i)=>{
   const source=ctx.createBufferSource()
   source.buffer=buffer;source.loop=true
   const band=ctx.createBiquadFilter(),cut=ctx.createBiquadFilter(),gain=ctx.createGain()
   band.type='bandpass';band.Q.value=i?.72:.49
   cut.type='lowpass';cut.Q.value=.55
   gain.gain.value=0
   // Keep low-frequency pressure changes out of the audible band.
   const high=ctx.createBiquadFilter()
   high.type='highpass';high.frequency.value=i?810:640;high.Q.value=.57
   source.connect(high).connect(band).connect(cut).connect(gain).connect(ctx.destination)
   source.start()
   return {source,band,cut,gain:gain.gain}
  })
 }
 function stop(){
  previous=null;velocity=travel=roughness=0
  for(const {gain} of voices){
   const t=ctx.currentTime
   gain.cancelScheduledValues(t)
   gain.setTargetAtTime(0,t,.024)
  }
 }
 function move(p,wet,paper,foil=0,contactScale=1,resistance=null){
  if(!voices.length)return
  const last=previous;previous=p
  if(!last)return
  const dt=Math.max(1,p.time-last.time),dx=p.x-last.x,dy=p.y-last.y,d=Math.hypot(dx,dy)
  if(!d)return
  travel+=d
  const rate=Math.min(5,d/dt)
  velocity+=(rate-velocity)*(1-Math.exp(-dt/(rate>velocity?32:19)))
  const speed=velocity/(velocity+.85)
  const pressure=unit(p.pressure??(.82-.6*speed))
  const [body,edge,mix,scale,variation]=stock[paper]
  const dry=1-unit(wet),t=ctx.currentTime
  // Energy and brightness use the same rotating friction tensor as the
  // moving tuft. Average over travelled distance, not pointer report count.
  // A standalone sound graph without a sheet uses its neutral load.
  const grip=resistance?resistance(p.x,p.y,dx,dy):1
  const shift=Math.tanh(3.2*(grip-1))
  roughness+=(shift-roughness)*(1-Math.exp(-d/(3+8*wet)))
  const texture=roughness*(.55+.65*dry)
  const across=Math.max(0,texture)*variation*1.38
  const drag=1+variation*texture+.25*across
  // Friction work rises with actual travel. Ease in as the hairs bend,
  // then let braking between strokes interrupt the fine rustle.
  const contact=.47+.53*(1-Math.exp(-travel/23))
  const slip=.17+.83*Math.sqrt(velocity/(velocity+1.6))
  // Even with a full water bridge, the tuft bends against the paper.
  // Let the low band carry that slip. Higher bundles engage progressively
  // as the meniscus recedes. Both bands still vanish at rest or lift.
  const drive=.345+.245*dry+.418*dry*dry
  const load=pressure**(.32+.18*dry)
  const energy=scale*contact*slip*load*Math.sqrt(speed)*drive*drag*(1-.87*foil)
  const level=contactScale*1.04*energy/Math.sqrt(1+4*energy*energy)
  const bodyMix=.58+.32*wet*wet
  const edgeMix=mix*2.86*(.17+.83*dry)*(1+.36*across)
  for(const [i,{source,band,cut,gain}] of voices.entries()){
   const freq=(i?edge:body)*(.92+.23*speed+.12*dry+.079*texture)
   const slope=i?.019:.021
   source.playbackRate.setTargetAtTime(.93+.2*speed+.041*texture,t,.036)
   band.frequency.setTargetAtTime(freq,t,.028)
   cut.frequency.setTargetAtTime(freq*(1.28+.45*dry),t,.028)
   gain.cancelScheduledValues(t)
   gain.setTargetAtTime(level*(i?edgeMix:bodyMix),t,slope)
   // A missed pointer report must not leave a sustained hiss.
   gain.setTargetAtTime(0,t+.041,.032)
  }
 }
 // A seal contacts the sheet once, with no sliding edge.
 function press(){
  if(!voices.length)return
  const t=ctx.currentTime
  const {gain,band,cut}=voices[0]
  band.frequency.setTargetAtTime(810,t,.008)
  cut.frequency.setTargetAtTime(1220,t,.008)
  gain.cancelScheduledValues(t)
  gain.setTargetAtTime(.22,t,.005)
  gain.setTargetAtTime(0,t+.019,.021)
 }
 return {enable,move,stop,press}
}
