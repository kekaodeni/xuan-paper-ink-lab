import {browserTest} from '../tools/browser.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
await browserTest(async page=>{
 const report=await page.evaluate(async()=>{
  const {measure}=await import('/tests/ink-metrics.mjs')
  const names=['pine-soot','oil-soot','indigo','ochre','cinnabar']
  const result={}
  async function run(key,options={},all=false){
   const e=await create(canvas,options)
   result.renderer=e.caps.renderer
   if(all)for(const name of names){e.setPigment(name);e.dropInk(512,512,30,.2,.2)}
   else e.dropInk()
   const snapshots={}
   const gl=canvas.getContext('webgl2')
   let prev=0
   for(const step of all?[0,180,600,1440]:[180,540,1440]){
    e.advance(step-prev);prev=step
    const m=measure(e,all?1024:224)
    if(!all){
     e.render({zoom:6})
     const pixels=new Uint8Array(80*80*4)
     gl.readPixels(472,472,80,80,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
     m.centerRGB=[0,1,2].map(k=>pixels.reduce((s,c,i)=>s+(i%4===k?c:0),0)/6400)
    }
    snapshots[step]=m
    if(step===1440)console.log(key,m.cv,m.rx,m.frontFixed/m.innerFixed,m.foilRatio,m.water)
   }
   if(all){
    const before=[e.read(2,'mass'),e.read(3,'mass')]
    e.dropWater(526,512,22);e.advance(360)
    const after=[e.read(2,'mass'),e.read(3,'mass')]
    let delta=0
    for(let k=0;k<2;k++)for(let i=0;i<before[k].length;i++)delta=Math.max(delta,Math.abs(before[k][i]-after[k][i]))
    snapshots.fixtureDelta=delta
   }
   result[key]=snapshots
   e.dispose()
  }
  await run('raw')
  await run('noEdge',{edgeEvaporation:false})
  await run('noFilter',{filtering:false})
  await run('uniform',{uniformSheet:true})
  await run('gold',{paper:'gold-flecked'})
  await run('hemp',{paper:'hemp-bark'})
  await run('rotated',{paper:'hemp-bark',fiberAngle:Math.PI/2})
  await run('half',{paper:'half-sized'})
  await run('sized',{paper:'sized-alum'})
  for(const pigment of names.slice(1))await run(pigment,{pigment})
  await run('fp16',{},true)
  await run('fp32',{precision:'fp32'},true)
  return result
 })
 await writeFile('test-results/ink.json',JSON.stringify(report,null,2))
 for(const mode of ['fp16','fp32']){
  const s=report[mode]
  for(const t of [180,600,1440]){
   assert.equal(s[t].errors,0)
   s[t].total.forEach((v,k)=>assert(Math.abs(v/s[0].total[k]-1)<(mode==='fp16'?.01:.001)))
  }
  assert.equal(s.fixtureDelta,0)
 }
 const {raw,uniform,noEdge,noFilter,gold,hemp}=report
 for(const t of [180,540,1440])assert.equal(gold[t].leak,0)
 assert(gold[1440].foilRatio>1.1)
 assert(raw[1440].cv>uniform[1440].cv*1.5)
 const gap=m=>m.wetRadius-m.pigmentRadius
 assert(gap(raw[540])>gap(noFilter[540])+2)
 const edge=m=>m.frontFixed/m.innerFixed
 assert(edge(raw[1440])>1.1&&edge(raw[1440])>1.1*edge(noEdge[1440]))
 assert(hemp[1440].rx>1.3)
 assert(report.rotated[1440].rx<1/1.3)
 assert(raw[1440].cv>.04&&raw[1440].pigmentRadius>43)
 assert(raw[1440].pigmentRadius>report.half[1440].pigmentRadius+6)
 assert(report.half[1440].pigmentRadius>report.sized[1440].pigmentRadius+3)
 assert(raw[180].film>raw[540].film&&raw[540].film>0&&raw[1440].film===0)
 assert(report.ochre[1440].heightCorrelation<0&&report.cinnabar[1440].heightCorrelation<0)
 assert(Math.max(...report['oil-soot'][1440].centerRGB)<20)
 for(const sheet of [raw,report.half,report.sized,hemp,gold]){
  assert.equal(sheet[1440].film,0)
  assert.equal(sheet[1440].layers[1],0)
 }
 for(const v of Object.values(report))if(v[1440])assert.equal(v[1440].errors,0)
 console.log('Ink PASS')
})
