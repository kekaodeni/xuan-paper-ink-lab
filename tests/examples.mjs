import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {browserTest} from '../tools/browser.mjs'
const example=async file=>(await readFile(file,'utf8')).replaceAll('\r','').split('```html\n')[1].split('```')[0]
const home=await example('README.md')
assert.equal(home,await example('README.zh-CN.md'))
await browserTest(async page=>{
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 await page.setRequestInterception(true)
 await page.evaluateOnNewDocument(()=>{
  const raf=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(t=>{
   cb(t)
   const gl=document.querySelector('canvas')?.getContext('webgl2')
   if(!gl||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null)return
   const p=new Uint8Array(4)
   gl.readPixels(20,20,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p)
   if(p[0]>150)window.paperPixel=[...p,gl.getError()]
  })
 })
 let html
 page.on('request',req=>req.resourceType()==='document'
  ?req.respond({contentType:'text/html',body:html}):req.continue())
 for(const source of [home,await example('engine/README.md')]){
  html=source
  await page.goto(new URL('/example.html',page.url()).href)
  // The default framebuffer need not survive presentation. Read in the same frame.
  await page.waitForFunction(()=>window.paperPixel)
  const pixels=await page.evaluate(()=>window.paperPixel)
  assert.equal(pixels[4],0)
  console.log('Example rendered',pixels)
 }
 assert.deepEqual(errors,[])
})
