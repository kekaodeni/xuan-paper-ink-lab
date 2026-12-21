import {browserTest} from '../tools/browser.mjs'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
await browserTest(async page=>{
 const result=await page.evaluate(async()=>{
  const {device}=await import('/engine/gpu.mjs')
  const {paperGenerator}=await import('/engine/paper-gen.mjs')
  const g=device(canvas),{gl}=g
  const p=await paperGenerator(g,1701)
  p.set('raw-xuan')
  function read(t,i){
   const data=new Float32Array(4*t.n*t.n)
   gl.bindFramebuffer(gl.FRAMEBUFFER,t.f)
   gl.readBuffer(gl.COLOR_ATTACHMENT0+i)
   gl.readPixels(0,0,t.n,t.n,gl.RGBA,gl.FLOAT,data)
   if(gl.getError())throw Error('paper readback')
   return data
  }
  function verify(i,n){
   const src=read(p.map,i),dst=read(p.grid,i)
   const error=Array(n).fill(0)
   let changed=0
   for(let y=0;y<1024;y++)for(let x=0;x<1024;x++){
    const a=8*(y*2048+x),b=4*(y*1024+x)
    for(let c=0;c<n;c++){
     const j=a+c
     const mean=(src[j]+src[j+4]+src[j+8192]+src[j+8196])/4
     error[c]=Math.max(error[c],Math.abs(dst[b+c]-mean))
     if(dst[b+c]!==src[j+8196])changed++
    }
   }
   return {error,changed}
  }
  const report={material:verify(0,4),axis:verify(1,2)}
  g.dispose()
  return report
 })
 console.log(result)
 for(const check of Object.values(result)){
  assert(Math.max(...check.error)<=1/1024)
  assert(check.changed>0)
 }
 await writeFile('test-results/grid-regression.json',JSON.stringify(result,null,2))
})
