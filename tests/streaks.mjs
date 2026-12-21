import {browserTest} from '../tools/browser.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
await browserTest(async page=>{
 const data=await page.evaluate(async()=>{
  const {pigments}=await import('/engine/index.mjs')
  const gl=canvas.getContext('webgl2')
  const factor=pigments.ochre.climb
  async function run(belly,climb){
   pigments.ochre.climb=climb
   const e=await create(canvas)
   for(let i=0;i<=60;i++){
    const p={x:362+i*5,y:662-i*5,time:i*13,pressure:.85}
    if(i)e.moveStroke(p)
    else e.beginStroke(p,{belly,size:97,water:.47})
    e.step()
   }
   e.endStroke();e.step(4);e.render()
   const pixels=new Uint8Array(1024*1024*4)
   gl.readPixels(0,0,1024,1024,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   const values=[],rows=new Map(),cols=new Map()
   function add(map,key,v){
    if(!map.has(key))map.set(key,[])
    map.get(key).push(v)
   }
   for(let x=406;x<618;x++)for(let y=406;y<618;y++){
    if(Math.abs(x+y-1023)>32)continue
    const i=(y*1024+x)*4
    const l=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2]
    values.push(l);add(rows,y,l);add(cols,x,l)
   }
   function mean(a){return a.reduce((s,v)=>s+v,0)/a.length}
   function std(a){const m=mean(a);return Math.sqrt(mean(a.map(v=>(v-m)**2)))}
   const spread=m=>std([...m.values()].filter(a=>a.length===65).map(mean))
   e.dispose()
   return {mean:mean(values),std:std(values),bright:values.filter(v=>v>155).length/values.length,
    rowSD:spread(rows),columnSD:spread(cols),p99:values.sort((a,b)=>a-b)[Math.floor(values.length*.99)]}
  }
  return {black:await run('oil-soot',factor),previous:await run('ochre',1),ochre:await run('ochre',factor)}
 })
 console.log(data)
 await writeFile('test-results/streaks.json',JSON.stringify(data,null,2))
 assert(data.ochre.std<data.previous.std)
 assert(Math.max(data.black.rowSD,data.black.columnSD)<3)
})
