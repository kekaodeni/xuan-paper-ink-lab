import {browserTest} from '../tools/browser.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Use the studio graph and a sample-clocked browser sink, never a microphone.
await browserTest(async page=>{
 const results=await page.evaluate(async()=>{
  const {friction}=await import('/studio/friction.mjs')
  const rate=48000
  const profiles={
   reference:[.8,.62,.45,'half-sized'],slow:[.14,.62,.45,'half-sized'],
   light:[.8,.14,.45,'half-sized'],wet:[.8,.62,.9,'half-sized'],
   rough:[.8,.62,.45,'hemp-bark'],dry:[.8,.62,.09,'half-sized'],
   raw:[.8,.62,.45,'raw-xuan'],alum:[.8,.62,.45,'sized-alum'],
   gold:[.8,.62,.45,'gold-flecked'],foil:[.8,.62,.45,'gold-flecked',1]
  }
  for(let i=0;i<=20;i++)profiles['water'+i]=[.8,.62,i/20,'half-sized']
  let ctx
  window.AudioContext=class extends OfflineAudioContext{
   constructor(){super(1,rate,rate);ctx=this}
   async resume(){ /* The test advances the offline clock below. */ }
  }
  const stats={}
  for(const [key,[speed,pressure,water,paper,foil]] of Object.entries(profiles)){
   const audio=friction()
   await audio.enable(true)
   const events=Array.from({length:42},(_,i)=>ctx.suspend(.04+.016*i))
   const rendering=ctx.startRendering()
   for(const [i,event] of events.entries()){
    await event
    if(i===41)audio.stop()
    else audio.move({time:16*i,x:speed*16*i,y:0,pressure},water,paper,foil)
    await OfflineAudioContext.prototype.resume.call(ctx)
   }
   const a=(await rendering).getChannelData(0)
   let peak=0,energy=0,tail=0,slope=0,maxJump=0
   for(let i=0;i<a.length;i++){
    peak=Math.max(peak,Math.abs(a[i]))
    if(i>0)maxJump=Math.max(maxJump,Math.abs(a[i]-a[i-1]))
    if(i>=.2*rate&&i<.6*rate){
     energy+=a[i]*a[i]
     slope+=(a[i]-a[i-1])**2
    }
    if(i>.96*rate)tail=Math.max(tail,Math.abs(a[i]))
   }
   stats[key]={peak,maxJump,brightness:Math.sqrt(slope/energy),rms:Math.sqrt(energy/(.4*rate)),tail}
  }
  return stats
 })
 console.table(results)
 for(const v of Object.values(results))assert(v.peak<.5&&v.rms>0&&v.tail<.0001)
 for(const k of ['slow','light','wet'])assert(results[k].rms<results.reference.rms)
 for(const k of ['rough','dry'])assert(results[k].rms>results.reference.rms)
 assert(results.foil.rms<results.gold.rms*.2)
 // A fully wet tuft should
 // keep the body audible without bringing the dry treble forward.
 const sequence=Array.from({length:21},(_,i)=>results['water'+i])
 const db=x=>20*Math.log10(x.rms)
 for(let i=1;i<sequence.length;i++){
  const change=db(sequence[i])-db(sequence[i-1])
  assert(change<.18&&change> -1.6,'Abrupt water response '+change)
 }
 assert(db(sequence[20])>-52&&db(sequence[20])<db(results.reference)-1)
 assert(sequence[20].brightness<results.reference.brightness&&results.reference.brightness<sequence[0].brightness)
 assert(results.wet.rms>results.reference.rms*.38)
 assert(results.raw.brightness<results.reference.brightness&&results.reference.brightness<results.alum.brightness)
 await writeFile('test-results/friction.json',JSON.stringify(results,null,2))
})
