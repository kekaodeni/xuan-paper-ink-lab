import {browserTest} from '../tools/browser.mjs'
import {writeFile,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const traces=JSON.parse(await readFile('tests/slow-traces.json','utf8'))
import {mouseNib} from '../engine/mouse-nib.mjs'

// Endpoints of the two turns have opposite intent. Preserve the long
// upward leg, but let the short recoil lift near the extremum.
for(const [index,[frame,...xy]] of traces.entries()){
 const points=Array.from({length:xy.length/2},(_,j)=>({
  x:xy[2*j]*1024/992,y:1024-xy[2*j+1]*1024/992,time:(frame+j)*1000/60,tx:0,ty:0
 }))
 const emitted=[]
 const pen=mouseNib(points[0],48,p=>emitted.push(p))
 points.slice(1).forEach(pen.push)
 pen.finish()
 const tip=emitted.at(-1)
 assert.equal(tip.force,0)
 const target=index===5?points.reduce((a,b)=>a.y<b.y?a:b):points.at(-1)
 assert(Math.hypot(tip.x-target.x,tip.y-target.y)<(index===5?7:.01))
}
const dir='test-results/'
await browserTest(async page=>{
 const {image,metrics}=await page.evaluate(async traces=>{
  const sheet=document.createElement('canvas')
  sheet.width=840;sheet.height=1190
  const c=sheet.getContext('2d')
  c.fillStyle='#182925';c.fillRect(0,0,840,1190)
  c.fillStyle='#efe6d0';c.font='28px SimSun'
  const metrics=[]
  const labels=['洒金宣    /    慢横','熟宣    /    慢横','减速停笔    /    二','减速停笔    /    三','整数抖动    /    短停']
  const paths=traces.map(([f,...a])=>Array.from({length:a.length/2},(_,i)=>[a[2*i],a[2*i+1],i*1000/60]))
  // Alternate 1 px stair steps, duplicate reports, reversals, bursts and 40–96 ms stalls.
  let x=180,t=0
  paths.splice(4,0,Array.from({length:400},(_,i)=>{
   t+=i%37===0?96:i%19===0?40:8
   x+=[1,2,1,-1,2,1,0,3,1,4][i%10]
   return [x,500+[0,1,0,0,0,-1,-1,0,1,1][i%10],t]
  }))
  const scale=1024/992
  {
   const left=24
   c.fillText('墨理    /    慢速行笔',left,47)
   const e=await create(canvas,{paper:'gold-flecked',pigment:'oil-soot'})
   for(const [i,path] of paths.entries()){
    if(i===1||i===5)await e.setPaper(i===1?'sized-alum':'gold-flecked')
    e.clear()
    const points=path.map(([x,y,time])=>({x:x*scale,y:1024-y*scale,time}))
    e.beginStroke(points[0],{size:48,water:.46})
    for(let j=1;j<points.length;j++){
     const p=points[j],a=points[j-1]
     if(p.x!==a.x||p.y!==a.y)e.moveStroke(p)
     e.step((p.time-a.time)/1000)
    }
    e.endStroke();e.step(.3);e.render()
    if(i>=5){
     const hook=i===5
     const l=left+(hook?0:406)
     c.fillText(hook?'成    /    斜钩':'今    /    撇',l,829)
     c.drawImage(canvas,hook?485:155,hook?400:76,390,330,l,845,390,330)
     continue
    }
    const start=Math.round(points[0].x),end=Math.round(points.at(-1).x)
    const mid=Math.round((points[0].y+points.at(-1).y)/2)
    const fields=[e.read(0,'film'),e.read(0,'mass'),e.read(2,'mass')]
    const widths=[],coverage=[]
    for(let x=start;x<=end;x++){
     let w=0,lo=Infinity,hi=-Infinity
     for(let y=mid-60;y<mid+60;y++){
      const j=(y*1024+x)*4+1
      if(fields[0][j]+fields[1][j]+fields[2][j]>.012){w++;lo=Math.min(lo,y);hi=y}
     }
     coverage.push(w);widths.push(Math.max(0,hi-lo+1))
    }
    const mean=a=>a.reduce((s,x)=>s+x,0)/a.length
    const body=widths.slice(85,-65),avg=mean(body)
    const variation=a=>{
     const mu=mean(a)
     return Math.sqrt(mean(a.map(v=>(v-mu)**2)))/mu
    }
    const cv=variation(body)
    const ink=coverage.slice(85,-65)
    const coverageCV=variation(ink)
    const bulb=Math.max(...widths.slice(-42))/mean(widths.slice(-92,-42))
    metrics.push({i,avg,cv,coverageCV,bulb})
    const top=95+i*147
    c.fillText(labels[i],left,top)
    c.fillText(i===2||i===3?'末段宽比    '+bulb.toFixed(2):'笔宽 CV    '+(cv*100).toFixed(1)+'%',left+490,top)
    c.drawImage(canvas,start-42,1024-mid-47,790,94,left,top+12,790,94)
   }
   e.dispose()
  }
  return {image:sheet.toDataURL(),metrics}
 },traces)
 await writeFile(dir+'slow-mouse.png',Buffer.from(image.split(',')[1],'base64'))
 await writeFile(dir+'slow-mouse.json',JSON.stringify(metrics,null,2))
 console.table(metrics)
 for(const [i,m] of metrics.entries()){
  assert(m.avg>10)
  if(i===4)assert(m.avg>38)
  if(i===0)assert(m.coverageCV<.08)
  if([0,1,4].includes(i))assert(m.cv<.08)
  else assert(m.bulb<1.14)
 }
})
