import {browserTest} from '../tools/browser.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
await browserTest(async page=>{
 await page.setViewport({width:1440,height:960})
 await page.goto(new URL('/?paper=raw-xuan&view=0&demo=0',page.url()).href)
 await page.waitForFunction(()=>document.querySelector('#meter').textContent.includes('STEPS'))
 await page.click('#again')
 await page.mouse.move(1,1)
 const data=await page.evaluate(async()=>{
  const times=[]
  const read=()=>parseInt(document.querySelector('#meter').textContent)
  await new Promise(done=>{
   function frame(t){
    times.push(t)
    if(t-times[0]<3100)requestAnimationFrame(frame)
    else done()
   }
   requestAnimationFrame(frame)
  })
  const dt=times.at(-1)-times[0]
  return {elapsedMs:dt,callbacks:times.length-1,steps:read(),width:document.querySelector('canvas').width}
 })
 console.log(data)
 await writeFile('test-results/ink-playback.json',JSON.stringify(data,null,2))
 assert(data.steps>=530)
 await page.click('#pause')
 await page.keyboard.press('1')
 await page.waitForFunction(()=>document.querySelector('[data-view="0"]').classList.contains('active'))
 await page.screenshot({path:'test-results/ink-studio.png'})
 const box=await (await page.$('canvas')).boundingBox()
 await page.mouse.move(box.x+150,box.y+150)
 await page.mouse.wheel({deltaY:-1400})
 await page.waitForFunction(()=>document.querySelector('#z').textContent==='8.00×')
 await page.keyboard.press('3')
 await page.click('#split')
 await page.click('#paperButton')
 await page.click('[data-paper="sized-alum"]')
 assert(page.url().includes('sized-alum')&&page.url().includes('view=2'))
 await page.click('#clear')
 await page.mouse.click(box.x+160,box.y+190)
 await page.waitForFunction(()=>parseInt(document.querySelector('#meter').textContent)>0)
 await page.click('#paperButton')
 await page.click('[data-paper="gold-flecked"]')
 await page.click('[data-ink="cinnabar"]')
 await page.keyboard.press('5')
 await page.click('#again')
 assert(page.url().includes('gold-flecked')&&page.url().includes('cinnabar')&&page.url().includes('view=4'))
 await page.click('[data-ink="water"]')
 await page.mouse.click(box.x+310,box.y+310)
 console.log('Studio smoke PASS')
})
