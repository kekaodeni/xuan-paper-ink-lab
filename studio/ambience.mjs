// Sparse open-string and harmonic gestures. No samples or external clock.
export function ambience(context){
 let bus,timer,ctx,nextDuck=0
 const phrases=[
  [[0,196],[1.46,294],[2.14,392]],
  [[0,247.0],[.79,220],[2.62,147]],
  [[0,294],[1.56,440],[2.35,392]],
  [[0,220],[1.66,196]]
 ]
 let index=0
 function phrase(){
  const now=ctx.currentTime+.32
  const notes=phrases[index++%phrases.length]
  const drift=.93+.14*Math.random()
  for(const [delay,hz] of notes){
   const t=now+delay*drift
   const amp=.005*(delay?.74:1)
   // Slight string stiffness and a faster loss of upper partials.
   for(const [n,weight,decay] of [[1,1,4],[2,.46,2.1],[3,.25,1.34],[5,.09,.68],[7,.045,.35]]){
    const voice=ctx.createOscillator(),env=ctx.createGain()
    const freq=hz*n*Math.sqrt(1+.000076*n*n)
    voice.frequency.setValueAtTime(freq*1.004,t)
    voice.frequency.setTargetAtTime(freq,t,.045)
    env.gain.setValueAtTime(0,t)
    env.gain.linearRampToValueAtTime(amp*weight,t+.014)
    env.gain.exponentialRampToValueAtTime(.000001,t+decay)
    voice.connect(env).connect(bus)
    voice.onended=()=>{voice.disconnect();env.disconnect()}
    voice.start(t);voice.stop(t+decay+.01)
   }
  }
  timer=setTimeout(phrase,8400+4600*Math.random())
 }
 async function enable(on){
  if(!on){
   clearTimeout(timer)
   if(!bus)return
   const old=bus
   bus=null
   old.gain.cancelScheduledValues(ctx.currentTime)
   old.gain.setTargetAtTime(0,ctx.currentTime,.039)
   setTimeout(()=>old.disconnect(),420)
   return
  }
  ctx=context()
  await ctx.resume()
  bus=ctx.createGain()
  bus.connect(ctx.destination)
  nextDuck=0
  phrase()
 }
 function duck(){
  if(!bus||ctx.currentTime<nextDuck)return
  const t=ctx.currentTime
  nextDuck=t+.045
  bus.gain.cancelScheduledValues(t)
  bus.gain.setTargetAtTime(.17,t,.022)
  bus.gain.setTargetAtTime(1,t+.19,.53)
 }
 return {enable,duck}
}
