import {browserTest} from '../tools/browser.mjs'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'

await browserTest(async page=>{
 const report=await page.evaluate(async()=>{
  const gl=canvas.getContext('webgl2'),rows=[]
  let emitted=0
  const e=await create(canvas,{pigment:'oil-soot',auditBrush(data){
   for(let i=0;i<data.length;i+=4)emitted+=data[i]+data[i+1]
  }})
  function capture(){
   e.render()
   const a=new Uint8Array(1024*1024*4)
   gl.readPixels(0,0,1024,1024,gl.RGBA,gl.UNSIGNED_BYTE,a)
   return a
  }
  const cases={
   hold:[[130,610,0],[570,610,380],[630,610,470],[635,610,590]],
   flick:[[190,615,0],[463,615,295],[601,615,346],[760,615,378]],
   corner:[[175,740,0],[470,740,310],[471,638,413],[471,291,665]],
   hook:[[480,810,0],[480,300,430],[468,270,452],[367,339,480]],
   fall:[[492,820,0],[488,470,330],[426,332,415],[341,230,450]],
   dot:[[520,584,0],[529,576,50],[557,541,121]],
   tap:[[520,520,0]]}
  for(const paper of ['sized-alum','half-sized']){
   e.setPaper(paper)
   for(const [kind,pts] of Object.entries(cases)){
    e.clear();e.dip();emitted=0
    for(const [i,[x,y,time]] of pts.entries()){
     if(i)e.moveStroke({x,y,time})
     else e.beginStroke({x,y,time},{size:48,water:.46,supply:'finite'})
    }
    const first=capture()
    const before=emitted,stock=JSON.stringify(e.reservoir)
    const repeat=capture()
    if(emitted!==before||stock!==JSON.stringify(e.reservoir))throw Error('preview consumed reservoir')
    e.endStroke()
    const after=capture()
    e.endStroke()
    const again=capture()
    let changed=0,extra=0,missing=0,area=0
    for(let i=0;i<first.length;i+=4){
     if(first[i]!==repeat[i]||after[i]!==again[i])changed++
     if(first[i]>180&&after[i]<140)extra++
     if(first[i]<140&&after[i]>180)missing++
     if(after[i]<140)area++
    }
    rows.push({paper,kind,area,changed,extra,missing})
   }
  }
  e.dispose()
  return rows
 })
 await writeFile('test-results/contact-release.json',JSON.stringify(report,null,2))
 console.log(report.map(r=>[r.kind,r.area,r.changed,r.extra,r.missing]))
 for(const r of report)assert(r.area>40&&!r.changed&&!r.extra&&!r.missing)
})
