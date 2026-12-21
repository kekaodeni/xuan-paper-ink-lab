import {browserTest} from '../tools/browser.mjs'
import assert from 'node:assert/strict'
await browserTest(async page=>{
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.setViewport({width:1440,height:990})
 // Hold the first shader so the cleared WebGL buffer cannot pass as paper.
 let resume
 const shader=new Promise(resolve=>{resume=resolve})
 await page.setRequestInterception(true)
 page.on('request',async req=>{
  if(req.url().endsWith('/fiber.glsl'))await shader
  await req.continue()
 })
 await page.goto(new URL('/?demo=2',page.url()).href,{waitUntil:'domcontentloaded'})
 await page.waitForSelector('#frame[aria-busy="true"]')
 const loading=await page.evaluate(()=>[getComputedStyle(document.querySelector('canvas')).visibility,
  getComputedStyle(document.querySelector('#frame')).backgroundColor])
 resume()
 assert.deepEqual(loading,['hidden','rgb(247, 239, 219)'])
 await page.waitForSelector('#frame[aria-busy="false"] canvas',{visible:true})
 await page.waitForFunction(()=>parseInt(document.querySelector('#meter').textContent)>1740,{timeout:60000})
 await page.click('#pause')
 await page.screenshot({path:'test-results/brush-studio.png'})
 for(const i of [1,3,2,4]){
  await page.click('#demos button:nth-of-type('+i+')')
  await page.waitForFunction(()=>parseInt(document.querySelector('#meter').textContent)>30)
  if(i===4){
   assert(page.url().includes('demo=4')&&page.url().includes('half-sized'))
   await page.waitForFunction(()=>parseInt(document.querySelector('#meter').textContent)>650)
  }
  if(i===3)await page.waitForFunction(()=>document.querySelector('#z').textContent==='8.00×')
  const b=await (await page.$('canvas')).boundingBox()
  await page.mouse.move(b.x+100,b.y+250)
  await page.mouse.down()
  await page.mouse.move(b.x+450,b.y+270,{steps:6})
  await page.mouse.up()
  assert(page.url().includes('demo=0'))
  assert.equal(await page.$('#demos .active'),null)
 }
 await page.click('#clear')
 await page.click('#brushButton')
 await page.select('#supply','finite')
 await page.select('#tip','oil-soot')
 const cdp=await page.createCDPSession()
 const b=await (await page.$('canvas')).boundingBox()
 for(let i=0;i<=18;i++){
  await cdp.send('Input.dispatchMouseEvent',{type:i===0?'mousePressed':i===18?'mouseReleased':'mouseMoved',
   x:b.x+80+28*i,y:b.y+300+35*Math.sin(i*.3),pointerType:'pen',force:Math.sin(i/18*Math.PI),
   tiltX:30,tiltY:i*5-45,button:'left',buttons:i===18?0:1,clickCount:1})
 }
 await page.waitForFunction(()=>/墨 [0-9]{1,2}%/.test(document.querySelector('#meter').textContent))
 await page.click('#dip')
 await page.waitForFunction(()=>document.querySelector('#meter').textContent.includes('墨 100%'))
 await page.click('#water')
 await page.keyboard.down('Shift')
 await page.mouse.move(b.x+80,b.y+90)
 await page.mouse.down()
 await page.mouse.move(b.x+b.width+60,b.y+170,{steps:12})
 await page.mouse.up()
 await page.keyboard.up('Shift')
 assert.equal(await page.evaluate(()=>window.getSelection().toString()),'')
 assert.deepEqual(errors,[])
 console.log('Demo takeover, mouse and synthetic pen PASS')
})
