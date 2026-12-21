import {browserTest} from '../tools/browser.mjs'
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const load=async name=>JSON.parse(await readFile('tests/'+name+'.json','utf8'))
await browserTest(async page=>{
 const data=await page.evaluate(async({groups,traces})=>{
  const e=await create(canvas,{paper:'raw-xuan'})
  const gl=canvas.getContext('webgl2')
  const points=([f,...xy])=>Array.from({length:xy.length/2},(_,i)=>({x:xy[2*i],y:1024-xy[2*i+1],time:(f+i)*1000/60}))
   function draw(pts,belly='oil-soot',release=true){
    e.beginStroke(pts[0],{belly,size:48,load:1,water:.38})
    for(let i=1;i<pts.length;i++){
     e.moveStroke(pts[i])
     e.step((pts[i].time-pts[i-1].time)/1000)
    }
    if(release)e.endStroke()
   }
   const output={horizontal:[],corners:[]}
   function width(x,y,range=44){
    const p=new Uint8Array(4*range*2)
    gl.readPixels(Math.round(x),Math.floor(y-range),1,range*2,gl.RGBA,gl.UNSIGNED_BYTE,p)
    let count=0
    for(let i=1;i<p.length;i+=4)if(p[i]<152)count++
    return count
   }
   for(const i of [0,1,2,6])for(const s of groups[i].slice(0,2)){
    e.clear()
    const pts=points(s)
    draw(pts,i?'oil-soot':'cinnabar')
    e.render()
    const first=pts[0],last=pts.at(-1)
    const w=t=>width(first.x+t*(last.x-first.x),first.y+t*(last.y-first.y))
    const body=w(.32),late=w(.81),end=w(1-10/(last.x-first.x))
    output.horizontal.push({frame:s[0],body,late,end,ratio:late/body})
   }
   for(const [s,dx,dy] of [[groups[3][3],868,296],[groups[5][0],528,698]]){
    e.clear();draw(points(s));e.render()
    output.corners.push({frame:s[0],before:width(dx-38,1024-dy),middle:width(dx-118,1024-dy)})
   }

   const live=points(groups[0][1]).slice(0,14)
   e.clear();draw(live,'oil-soot',false);e.render()
   output.preview=width(live.at(-1).x-12,live.at(-1).y)
   e.endStroke()
   output.speeds=[]
   for(const ms of [420,260,200,175,150]){
    const n=Math.round(ms/5)
    const path=Array.from({length:n+1},(_,h)=>{
     const t=h/n
     return {x:655-322*t**1.65,y:668-149*t,time:t*ms}
    })
    e.clear();draw(path);e.render()
    const body=width(503,574),tip=width(345,525)
    output.speeds.push({ms,body,tip})
   }
   output.wrist=[]
   for(const ms of [200,175,150]){
    const n=Math.round(ms/5)
    const pts=Array.from({length:n+1},(_,i)=>{
     const t=i/n
     return {x:610-161*t,y:650-98*t,time:t*ms}
    })
    e.clear();draw(pts);e.render()
    output.wrist.push({ms,body:width(546,611),tip:width(461,559)})
   }

   e.clear()
   const metrics=[]
   let time=0
   function stroke(belly,xy,speed){
    const pts=[]
    for(let i=1;i<xy.length;i++){
     const [x,y]=xy[i-1],dx=xy[i][0]-x,dy=xy[i][1]-y
     const n=Math.ceil(Math.hypot(dx,dy)/(speed*12))
     for(let j=0;j<n;j++)pts.push([x+j*dx/n,y+j*dy/n])
    }
    pts.push(xy.at(-1))
    for(const [j,[x,y]] of pts.entries()){
     const p={x,y:1024-y,time:time+=12}
     if(j)e.moveStroke(p)
     else e.beginStroke(p,{size:48,water:.38,load:1,belly})
     e.step(.012)
    }
    e.endStroke()
   }
   const red='cinnabar',ink='oil-soot'
   for(const [j,v] of [.55,1.5,2.4].entries()){
    const y=200+90*j
    stroke(red,[[180,y],[470,y]],v)
    stroke(ink,[[560,y],[850,y]],v)
   }
   const stages=[]
   function sample(stage){
    e.render()
    const gl=canvas.getContext('webgl2'),line=new Uint8Array(132*62*4)
    gl.readPixels(265,1024-380-31,132,62,gl.RGBA,gl.UNSIGNED_BYTE,line)
    const mean=Array.from({length:62},(_,i)=>{
     let s=0
     for(let j=0;j<132;j++)s+=line[4*(i*132+j)+1]
     return s/132
    })
    stages.push({stage,center:(mean[30]+mean[31])/2,shoulders:(mean[26]+mean[35])/2})
   }
   sample('wet')
   e.step(.9);sample('settling')
   for(const [j,p] of [red,ink].entries()){
    const d=j*350
    const draw=(a,v=1.2)=>stroke(p,a.map(([x,y])=>[x+d,y]),v)
    draw([[218,502],[184,522],[184,668],[258,632]])
    draw([[187,576],[257,558]])
    draw([[290,510],[430,510],[417,650],[385,625]])
    draw([[302,525],[302,740]])
    draw([[267,717],[199,717],[191,785],[269,785]],1.55)
    draw(Array.from({length:23},(_,i)=>[408+48*Math.cos(1+i*.195),743+50*Math.sin(1+i*.195)]),1.55)
   }
   e.step(4);sample('dry')
   const pixels=new Uint8Array(1024*1024*4)
   gl.readPixels(0,0,1024,1024,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   for(const [col,name] of [red,ink].entries()){
    const a=e.read(col?2:3,'mass')
    for(const [i,speed] of [.55,1.5,2.4].entries()){
     const y=1024-200-90*i
     const line=(arr,channel)=>Array.from({length:61},(_,j)=>{
      let sum=0
      for(let u=260+380*col;u<396+380*col;u++)sum+=arr[4*(u+(y+j-30)*1024)+channel]
      return sum/136
     })
     const profile=line(a,col),green=line(pixels,1)
     const core=profile.slice(28,32).reduce((s,v)=>s+v)/4
     const peak=(Math.max(...profile.slice(0,27))+Math.max(...profile.slice(33)))/2
     const light=Math.max(...green.slice(29,31))
     const hollow=light-(Math.min(...green.slice(0,27))+Math.min(...green.slice(33)))/2
     metrics.push({name,speed,core,peak,ratio:core/peak,light,hollow,stages:i===2&&!col?stages:undefined})
    }
   }
   e.clear()
   let last=traces[0][0]
   for(const [f,...xy] of traces){
    for(let i=0;i<xy.length;i+=2){
     const frame=f+i/2
     e.step((frame-last)/60);last=frame
     const p={x:xy[i],y:1024-xy[i+1],time:frame*1000/60}
     if(i)e.moveStroke(p)
     else e.beginStroke(p,{size:48,water:.38,load:1,belly:red})
    }
    e.endStroke()
   }
   e.step(.35);e.render()
   const paint=e.read(3,'mass')
   // Same fixed windows just inside four recorded bends, in sheet coordinates.
   const bends=[[690,685],[690,787],[846,251],[582,151]]
   const inside=bends.map(([x,y])=>{
    let sum=0
    for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++)sum+=paint[4*((1023-y+j)*1024+x+i)]
    return sum/81
   })

   e.dispose()
   return {...output,metrics,inside}
 },{groups:await load('gestures'),traces:await load('turns')})
 await writeFile('test-results/gestures.json',JSON.stringify(data,null,2))
 assert(data.horizontal.length===8&&data.horizontal.every(s=>s.ratio>.68&&s.end>12))
 assert(data.preview>16&&data.corners.every(s=>s.before>=s.middle*.75))
 assert(data.wrist.every(s=>s.tip>0&&s.tip<s.body*.48))
 assert(data.speeds.slice(2).every(s=>s.tip>0&&s.tip<s.body*.4))
 assert(data.inside.every(x=>x>.65))
 assert(data.metrics.length===6&&data.metrics.every(m=>m.hollow<3&&m.ratio>.95))
 console.log('Gestures PASS')
})
