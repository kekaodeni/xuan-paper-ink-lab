import {browserTest} from '../tools/browser.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
await browserTest(async page=>{
 const mouse=process.argv.includes('--mouse')
 const result=await page.evaluate(async mouse=>{
  const {pigments}=await import('/engine/index.mjs')
  const {measure}=await import('/tests/ink-metrics.mjs')
  const names=Object.keys(pigments)
  const gl=canvas.getContext('webgl2'),pixel=new Uint8Array(4)
  async function paint(precision,timed){
   const incoming=[0,0,0,0,0],times=[],checks=[]
   const auditBrush=(data,body,tip)=>{
    for(let i=0;i<data.length;i+=4){
     incoming[body]+=data[i];incoming[tip]+=data[i+1]
    }
   }
   const e=await create(canvas,{precision,paper:mouse?'sized-alum':'raw-xuan',auditBrush:timed?null:auditBrush})
   function check(frame){
    const {total,errors,layers}=measure(e,1024)
    checks.push({frame,layers,errors,source:[...incoming],total,
     error:total.map((v,i)=>Math.abs(v-incoming[i])/Math.max(1,incoming[i]))})
   }
   function frame(f){
    const j=Math.floor(f/60),t=f%60/59
    const p={x:118+788*(j%2?1-t:t),y:130+j*83+61*Math.sin(7*t+j),
     pressure:mouse?undefined:.14+.74*Math.sin(t*Math.PI),time:f*1000/60,tiltY:38*Math.cos(7*t)}
    if(f%60===0)e.beginStroke(p,{belly:names[j%5],tip:names[(j+1)%5],water:.48,size:68})
    else e.moveStroke(p)
    if(f%60===59)e.endStroke()
    e.step();e.render()
    if(timed)gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
   }
   if(timed){for(let i=0;i<60;i++)frame(i);e.clear()}
   const start=e.frames
   for(let i=0;i<600;i++){
    const t=performance.now()
    frame(i)
    if(timed)times.push(performance.now()-t)
    else if([119,299,599].includes(i))check(i+1)
   }
   if(!timed){e.step(8);check(1080)}
   const info={renderer:e.caps.renderer,draws:e.frames-start,glError:gl.getError()}
   e.dispose()
   if(!timed)return {...info,checks}
   const a=[...times].sort((x,y)=>x-y)
   return {...info,avg:a.reduce((s,v)=>s+v,0)/600,median:a[299],p95:a[569],p99:a[593],
    max:a.at(-1),overBudget:a.filter(t=>t>1000/60).length,times}
  }
  const profile=await paint('fp16',true)
  const fp16=await paint('fp16',false),fp32=await paint('fp32',false)
  const e=await create(canvas,{paper:'half-sized'})
  function swatch(water,supply,pressure=.78){
   e.clear();e.dip()
   e.beginStroke({x:90,y:512,pressure,time:0},{size:86,water,supply})
   e.moveStroke({x:934,y:512,pressure,time:110})
   e.endStroke()
   const rect=[120,486,780,52]
   const a=e.read(0,'film',rect),paper=e.read(0,'paper',rect)
   let missing=0,holes=0,high=0,low=0,left=0,right=0
   for(let x=0;x<780;x++){
    let sum=0
    for(let y=0;y<52;y++){
     const i=4*(780*y+x),v=a[i]
     sum+=v
     if(v<.01){holes++;low+=paper[i]}else high+=paper[i]
    }
    if(sum<.01)missing++
    if(x<100)left+=sum
    if(x>=680)right+=sum
   }
   return {missing,white:holes/40560,coveredHeight:high/(40560-holes),exposedHeight:holes?low/holes:null,
    endToStart:right/left,stock:e.reservoir}
  }
  const wet=swatch(.74,'continuous'),dry=swatch(.095,'continuous'),finite=swatch(.56,'finite')
  e.dispose()
  return {profile,fp16,fp32,wet,dry,finite}
 },mouse)
 const {profile,fp16,fp32,wet,dry,finite}=result
 await writeFile(mouse?'test-results/mouse-physics.json':'test-results/brush.json',JSON.stringify(result,null,2))
 const {times,...stats}=profile
 console.log(stats,wet,dry,finite)
 for(const v of [fp16,fp32]){
  console.log(v.checks.map(m=>[m.errors,Math.max(...m.error),m.layers]))
  for(const c of v.checks){
   assert.equal(c.errors,0)
   assert(Math.max(...c.error)<.0001)
  }
 }
 for(const v of [profile,fp16,fp32]){
  assert.equal(v.glError,0);assert.equal(v.draws,600)
 }
 assert.equal(wet.missing,0)
 assert(dry.white>wet.white+.2&&dry.white<.96)
 assert(dry.coveredHeight>dry.exposedHeight)
 assert(finite.endToStart<.5&&wet.endToStart>.95)
 console.log('Brush PASS')
})
